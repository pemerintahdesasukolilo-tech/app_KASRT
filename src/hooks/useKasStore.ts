import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  ArisanSchedule,
  DueCategory,
  DueRecord,
  DueStatus,
  Household,
  PaymentMethod,
  RtSettings,
  Transaction,
  TransactionCategory,
  TransactionType,
} from '../types/kas';
import { createDemoData, DEMO_OWNER_ID } from '../data/demoData';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
  signOutAccount,
} from '../lib/firebase';
import { getCurrentPeriod, getTodayIso } from '../utils/finance';

function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export interface KasStore {
  authReady: boolean;
  user: User | null;
  isCloudMode: boolean;
  loadingData: boolean;
  authError: string | null;
  settings: RtSettings;
  households: Household[];
  dues: DueRecord[];
  transactions: Transaction[];
  schedules: ArisanSchedule[];
  cloudIsEmpty: boolean;
  login: () => Promise<void>;
  logout: () => Promise<void>;
  seedStarterCloudData: () => Promise<void>;
  addTransaction: (input: {
    type: TransactionType;
    category: TransactionCategory;
    title: string;
    amount: number;
    date: string;
    method: PaymentMethod;
    note: string;
    reference?: string;
  }) => Promise<void>;
  deleteTransaction: (id: string) => Promise<void>;
  addHousehold: (input: {
    name: string;
    houseCode: string;
    isArisanMember: boolean;
    monthlyKas: number;
    monthlyArisan: number;
    phone?: string;
    notes?: string;
  }) => Promise<void>;
  recordDuePayment: (input: {
    household: Household;
    period: string;
    category: DueCategory;
    amount: number;
    status: DueStatus;
    method: PaymentMethod;
    paidAt: string;
    note: string;
    alsoRecordTransaction: boolean;
  }) => Promise<void>;
  addArisanSchedule: (input: {
    roundNumber: number;
    period: string;
    drawDate: string;
    time: string;
    hostHouseholdId: string;
    hostName: string;
    location: string;
    potAmount: number;
    note: string;
  }) => Promise<void>;
  completeArisanDraw: (input: {
    schedule: ArisanSchedule;
    winner: Household;
    alsoRecordPayout: boolean;
    method: PaymentMethod;
    note?: string;
  }) => Promise<void>;
  updateSettings: (input: Partial<Pick<RtSettings, 'rtName' | 'rwName' | 'treasurerName' | 'monthlyKasAmount' | 'monthlyArisanAmount' | 'bankName' | 'bankAccountMasked'>>) => Promise<void>;
  resetDemoData: () => void;
}

export function useKasStore(): KasStore {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [loadingData, setLoadingData] = useState(false);

  // Local preview state initialized once with deterministic demo RT 05/RW 02 data
  const [demoState, setDemoState] = useState(() => createDemoData());

  // Cloud Firestore state
  const [cloudSettings, setCloudSettings] = useState<RtSettings | null>(null);
  const [cloudHouseholds, setCloudHouseholds] = useState<Household[]>([]);
  const [cloudDues, setCloudDues] = useState<DueRecord[]>([]);
  const [cloudTransactions, setCloudTransactions] = useState<Transaction[]>([]);
  const [cloudSchedules, setCloudSchedules] = useState<ArisanSchedule[]>([]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      setAuthError(null);
    });
    return unsub;
  }, []);

  const uid = user?.uid ?? null;
  const isCloudMode = Boolean(uid);

  // Subscribe to Firestore collections only when authenticated
  useEffect(() => {
    if (!authReady || !uid) {
      setLoadingData(false);
      return;
    }

    setLoadingData(true);
    let loadedCount = 0;
    const markLoaded = () => {
      loadedCount += 1;
      if (loadedCount >= 4) setLoadingData(false);
    };

    const settingsRef = doc(db, 'settings', uid);
    const unsubSettings = onSnapshot(
      settingsRef,
      (snap) => {
        if (snap.exists()) {
          const d = snap.data();
          setCloudSettings({
            ownerId: d.ownerId,
            rtName: d.rtName,
            rwName: d.rwName,
            treasurerName: d.treasurerName,
            monthlyKasAmount: d.monthlyKasAmount,
            monthlyArisanAmount: d.monthlyArisanAmount,
            bankName: d.bankName,
            bankAccountMasked: d.bankAccountMasked,
            seeded: d.seeded,
          });
        } else {
          setCloudSettings(null);
        }
      },
      (err) => {
        console.error('Settings listener error:', err);
        handleFirestoreError(err, OperationType.GET, `settings/${uid}`);
      },
    );

    const hhQuery = query(collection(db, 'households'), where('ownerId', '==', uid), limit(100));
    const unsubHouseholds = onSnapshot(
      hhQuery,
      (snap) => {
        const rows: Household[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            ownerId: d.ownerId,
            name: d.name,
            houseCode: d.houseCode,
            isArisanMember: Boolean(d.isArisanMember),
            hasWonArisan: Boolean(d.hasWonArisan),
            monthlyKas: Number(d.monthlyKas ?? 0),
            monthlyArisan: Number(d.monthlyArisan ?? 0),
          };
        });
        rows.sort((a, b) => a.houseCode.localeCompare(b.houseCode));
        setCloudHouseholds(rows);
        markLoaded();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'households'),
    );

    const duesQuery = query(collection(db, 'dues'), where('ownerId', '==', uid), limit(250));
    const unsubDues = onSnapshot(
      duesQuery,
      (snap) => {
        const rows: DueRecord[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            ownerId: d.ownerId,
            householdId: d.householdId,
            householdName: d.householdName,
            houseCode: d.houseCode,
            period: d.period,
            category: d.category,
            amount: Number(d.amount ?? 0),
            status: d.status,
            method: d.method,
            paidAt: d.paidAt ?? '',
            note: d.note ?? '',
          };
        });
        setCloudDues(rows);
        markLoaded();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'dues'),
    );

    const txQuery = query(collection(db, 'transactions'), where('ownerId', '==', uid), limit(200));
    const unsubTx = onSnapshot(
      txQuery,
      (snap) => {
        const rows: Transaction[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            ownerId: d.ownerId,
            type: d.type,
            category: d.category,
            title: d.title,
            amount: Number(d.amount ?? 0),
            date: d.date,
            method: d.method,
            note: d.note ?? '',
            reference: d.reference ?? '',
          };
        });
        rows.sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
        setCloudTransactions(rows);
        markLoaded();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'transactions'),
    );

    const schQuery = query(collection(db, 'arisanSchedules'), where('ownerId', '==', uid), limit(60));
    const unsubSch = onSnapshot(
      schQuery,
      (snap) => {
        const rows: ArisanSchedule[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            ownerId: d.ownerId,
            roundNumber: Number(d.roundNumber ?? 1),
            period: d.period,
            drawDate: d.drawDate,
            time: d.time,
            hostHouseholdId: d.hostHouseholdId ?? '',
            hostName: d.hostName,
            location: d.location,
            potAmount: Number(d.potAmount ?? 0),
            winnerHouseholdId: d.winnerHouseholdId ?? '',
            winnerName: d.winnerName ?? '',
            status: d.status,
            note: d.note ?? '',
          };
        });
        rows.sort((a, b) => a.roundNumber - b.roundNumber);
        setCloudSchedules(rows);
        markLoaded();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'arisanSchedules'),
    );

    return () => {
      unsubSettings();
      unsubHouseholds();
      unsubDues();
      unsubTx();
      unsubSch();
    };
  }, [authReady, uid]);

  const login = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Gagal masuk dengan Google.';
      setAuthError(msg.includes('popup-closed') ? 'Login dibatalkan.' : 'Gagal masuk. Coba beberapa saat lagi.');
    }
  }, []);

  const logout = useCallback(async () => {
    setAuthError(null);
    try {
      await signOutAccount();
    } catch {
      setAuthError('Gagal keluar dari akun.');
    }
  }, []);

  const defaultCloudSettings: RtSettings = {
    ownerId: uid ?? DEMO_OWNER_ID,
    rtName: 'RT 05',
    rwName: 'RW 02',
    treasurerName: user?.displayName?.slice(0, 80) || 'Bendahara RT',
    monthlyKasAmount: 50000,
    monthlyArisanAmount: 100000,
    bankName: '',
    bankAccountMasked: '',
    seeded: false,
  };

  // Explicit one-time cloud starter seeding (<= 10 docs via single batch)
  const seedStarterCloudData = useCallback(async () => {
    if (!uid) return;
    const settingsRef = doc(db, 'settings', uid);
    try {
      const existingSnap = await getDoc(settingsRef);
      if (existingSnap.exists() && existingSnap.data().seeded) {
        return;
      }

      const curPeriod = getCurrentPeriod();
      const today = getTodayIso();
      const nextDate = new Date();
      nextDate.setDate(nextDate.getDate() + 7);
      const nextIso = `${nextDate.getFullYear()}-${String(nextDate.getMonth() + 1).padStart(2, '0')}-${String(nextDate.getDate()).padStart(2, '0')}`;

      const batch = writeBatch(db);
      batch.set(settingsRef, {
        ownerId: uid,
        rtName: 'RT 05',
        rwName: 'RW 02',
        treasurerName: (user?.displayName || 'Bendahara RT').slice(0, 80),
        monthlyKasAmount: 10000,
        monthlyArisanAmount: 100000,
        bankName: 'BCA',
        bankAccountMasked: '8420-•••-3918',
        seeded: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const starterWarga = [
        { id: `hh-${uid.slice(0, 6)}-a01`, name: 'BAGUS', code: 'No. 1', arisan: true },
        { id: `hh-${uid.slice(0, 6)}-a02`, name: 'ARMAN', code: 'No. 2', arisan: true },
        { id: `hh-${uid.slice(0, 6)}-a03`, name: 'NARSI', code: 'No. 3', arisan: true },
        { id: `hh-${uid.slice(0, 6)}-a04`, name: 'PANUT', code: 'No. 4', arisan: true },
        { id: `hh-${uid.slice(0, 6)}-a05`, name: 'YAHDI', code: 'No. 5', arisan: true },
      ];

      for (const w of starterWarga) {
        batch.set(doc(db, 'households', w.id), {
          ownerId: uid,
          name: w.name,
          houseCode: w.code,
          isArisanMember: w.arisan,
          hasWonArisan: false,
          monthlyKas: 10000,
          monthlyArisan: w.arisan ? 100000 : 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      batch.set(doc(db, 'transactions', `tx-${uid.slice(0, 6)}-init1`), {
        ownerId: uid,
        type: 'pemasukan',
        category: 'iuran_kas',
        title: 'Saldo Awal Kas RT',
        amount: 500000,
        date: today,
        method: 'tunai',
        note: 'Data awal contoh RT',
        reference: 'INIT-01',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.set(doc(db, 'transactions', `tx-${uid.slice(0, 6)}-init2`), {
        ownerId: uid,
        type: 'pengeluaran',
        category: 'kebersihan',
        title: 'Retribusi Kebersihan',
        amount: 150000,
        date: today,
        method: 'tunai',
        note: 'Angkut sampah bulanan',
        reference: 'INIT-02',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.set(doc(db, 'arisanSchedules', `ars-${uid.slice(0, 6)}-r1`), {
        ownerId: uid,
        roundNumber: 1,
        period: curPeriod,
        drawDate: nextIso,
        time: '19:30',
        hostHouseholdId: starterWarga[0].id,
        hostName: starterWarga[0].name,
        location: starterWarga[0].code,
        potAmount: 500000,
        winnerHouseholdId: '',
        winnerName: '',
        status: 'terjadwal',
        note: 'Silakan sesuaikan jadwal & daftar peserta sesuai kebutuhan RT Anda.',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'batch-seed');
    }
  }, [uid, user?.displayName]);

  const addTransaction: KasStore['addTransaction'] = useCallback(
    async (input) => {
      const id = makeSafeId('tx');
      const payload = {
        type: input.type,
        category: input.category,
        title: input.title.trim().slice(0, 100),
        amount: Math.round(input.amount),
        date: input.date,
        method: input.method,
        note: input.note.trim().slice(0, 240),
        reference: (input.reference ?? '').trim().slice(0, 64),
      };

      if (!uid) {
        setDemoState((prev) => ({
          ...prev,
          transactions: [
            { id, ownerId: DEMO_OWNER_ID, ...payload },
            ...prev.transactions,
          ].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id)),
        }));
        return;
      }

      try {
        await setDoc(doc(db, 'transactions', id), {
          ownerId: uid,
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `transactions/${id}`);
      }
    },
    [uid],
  );

  const deleteTransaction: KasStore['deleteTransaction'] = useCallback(
    async (id) => {
      if (!uid) {
        setDemoState((prev) => ({
          ...prev,
          transactions: prev.transactions.filter((t) => t.id !== id),
        }));
        return;
      }
      try {
        await deleteDoc(doc(db, 'transactions', id));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `transactions/${id}`);
      }
    },
    [uid],
  );

  const addHousehold: KasStore['addHousehold'] = useCallback(
    async (input) => {
      const id = makeSafeId('hh');
      const payload = {
        name: input.name.trim().slice(0, 80),
        houseCode: input.houseCode.trim().slice(0, 24),
        isArisanMember: input.isArisanMember,
        hasWonArisan: false,
        monthlyKas: Math.round(input.monthlyKas),
        monthlyArisan: input.isArisanMember ? Math.round(input.monthlyArisan) : 0,
      };

      if (!uid) {
        setDemoState((prev) => ({
          ...prev,
          households: [...prev.households, { id, ownerId: DEMO_OWNER_ID, ...payload }].sort((a, b) =>
            a.houseCode.localeCompare(b.houseCode),
          ),
        }));
        return;
      }

      try {
        const batch = writeBatch(db);
        batch.set(doc(db, 'households', id), {
          ownerId: uid,
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        if (input.phone?.trim() || input.notes?.trim()) {
          batch.set(doc(db, 'households', id, 'private', 'contact'), {
            ownerId: uid,
            phone: (input.phone ?? '').trim().slice(0, 24),
            notes: (input.notes ?? '').trim().slice(0, 200),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        await batch.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `households/${id}`);
      }
    },
    [uid],
  );

  const recordDuePayment: KasStore['recordDuePayment'] = useCallback(
    async (input) => {
      const dueId = `due-${input.period}-${input.category}-${input.household.id}`.replace(/[^a-zA-Z0-9_-]/g, '');
      const cleanNote = input.note.trim().slice(0, 180);
      const cleanPaidAt = input.status === 'lunas' ? input.paidAt || getTodayIso() : '';
      const txId = `tx-${dueId}`.slice(0, 120);

      if (!uid) {
        setDemoState((prev) => {
          const existingIdx = prev.dues.findIndex(
            (d) =>
              d.householdId === input.household.id &&
              d.period === input.period &&
              d.category === input.category,
          );
          const nextDue: DueRecord = {
            id: existingIdx >= 0 ? prev.dues[existingIdx].id : dueId,
            ownerId: DEMO_OWNER_ID,
            householdId: input.household.id,
            householdName: input.household.name,
            houseCode: input.household.houseCode,
            period: input.period,
            category: input.category,
            amount: Math.round(input.amount),
            status: input.status,
            method: input.method,
            paidAt: cleanPaidAt,
            note: cleanNote,
          };
          const nextDues =
            existingIdx >= 0
              ? prev.dues.map((d, i) => (i === existingIdx ? nextDue : d))
              : [...prev.dues, nextDue];

          const wasPaid = existingIdx >= 0 && prev.dues[existingIdx].status === 'lunas';
          let nextTx = prev.transactions;
          if (input.status === 'belum' && wasPaid) {
            nextTx = prev.transactions.filter((t) => t.id !== txId);
          } else if (input.alsoRecordTransaction && input.status === 'lunas' && !wasPaid) {
            const cat: TransactionCategory =
              input.category === 'kas_pju'
                ? 'iuran_pju'
                : input.category === 'arisan'
                  ? 'iuran_arisan'
                  : input.category === 'sosial'
                    ? 'dana_sosial'
                    : 'iuran_kas';
            const label =
              input.category === 'kas_pju'
                ? 'KAS PJU'
                : input.category === 'arisan'
                  ? 'Iuran Arisan'
                  : input.category === 'sosial'
                    ? 'Dana Sosial'
                    : 'Iuran Kas RT';
            nextTx = [
              {
                id: txId,
                ownerId: DEMO_OWNER_ID,
                type: 'pemasukan' as const,
                category: cat,
                title: `${label} — ${input.household.name}`,
                amount: Math.round(input.amount),
                date: cleanPaidAt,
                method: input.method,
                note: cleanNote || `${input.household.houseCode} (${input.period})`,
                reference: dueId.slice(0, 32),
              },
              ...prev.transactions.filter((t) => t.id !== txId),
            ].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
          }

          return { ...prev, dues: nextDues, transactions: nextTx };
        });
        return;
      }

      try {
        const dueRef = doc(db, 'dues', dueId);
        const existingSnap = await getDoc(dueRef);
        const wasPaid = existingSnap.exists() && existingSnap.data().status === 'lunas';
        const batch = writeBatch(db);

        if (existingSnap.exists()) {
          batch.update(dueRef, {
            status: input.status,
            method: input.method,
            paidAt: cleanPaidAt,
            note: cleanNote,
            amount: Math.round(input.amount),
            updatedAt: serverTimestamp(),
          });
        } else {
          batch.set(dueRef, {
            ownerId: uid,
            householdId: input.household.id,
            householdName: input.household.name.slice(0, 80),
            houseCode: input.household.houseCode.slice(0, 24),
            period: input.period,
            category: input.category,
            amount: Math.round(input.amount),
            status: input.status,
            method: input.method,
            paidAt: cleanPaidAt,
            note: cleanNote,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }

        if (input.status === 'belum' && wasPaid) {
          batch.delete(doc(db, 'transactions', txId));
        } else if (input.alsoRecordTransaction && input.status === 'lunas' && !wasPaid) {
          const cat: TransactionCategory =
            input.category === 'kas_pju'
              ? 'iuran_pju'
              : input.category === 'arisan'
                ? 'iuran_arisan'
                : input.category === 'sosial'
                  ? 'dana_sosial'
                  : 'iuran_kas';
          const label =
            input.category === 'kas_pju'
              ? 'KAS PJU'
              : input.category === 'arisan'
                ? 'Iuran Arisan'
                : input.category === 'sosial'
                  ? 'Dana Sosial'
                  : 'Iuran Kas RT';
          batch.set(doc(db, 'transactions', txId), {
            ownerId: uid,
            type: 'pemasukan',
            category: cat,
            title: `${label} — ${input.household.name}`.slice(0, 100),
            amount: Math.round(input.amount),
            date: cleanPaidAt,
            method: input.method,
            note: (cleanNote || `${input.household.houseCode} (${input.period})`).slice(0, 240),
            reference: dueId.slice(0, 64),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }

        await batch.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `dues/${dueId}`);
      }
    },
    [uid],
  );

  const addArisanSchedule: KasStore['addArisanSchedule'] = useCallback(
    async (input) => {
      const id = makeSafeId('ars');
      const payload = {
        roundNumber: Math.max(1, Math.min(500, Math.round(input.roundNumber))),
        period: input.period,
        drawDate: input.drawDate,
        time: input.time,
        hostHouseholdId: input.hostHouseholdId.slice(0, 128),
        hostName: input.hostName.trim().slice(0, 80),
        location: input.location.trim().slice(0, 120),
        potAmount: Math.round(input.potAmount),
        winnerHouseholdId: '',
        winnerName: '',
        status: 'terjadwal' as const,
        note: input.note.trim().slice(0, 200),
      };

      if (!uid) {
        setDemoState((prev) => ({
          ...prev,
          schedules: [...prev.schedules, { id, ownerId: DEMO_OWNER_ID, ...payload }].sort(
            (a, b) => a.roundNumber - b.roundNumber,
          ),
        }));
        return;
      }

      try {
        await setDoc(doc(db, 'arisanSchedules', id), {
          ownerId: uid,
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `arisanSchedules/${id}`);
      }
    },
    [uid],
  );

  const completeArisanDraw: KasStore['completeArisanDraw'] = useCallback(
    async ({ schedule, winner, alsoRecordPayout, method, note }) => {
      const finalNote = (note ?? `Pemenang Putaran #${schedule.roundNumber}: ${winner.name}`).slice(0, 200);
      const txId = makeSafeId('tx-ars');
      const today = getTodayIso();

      if (!uid) {
        setDemoState((prev) => ({
          ...prev,
          schedules: prev.schedules.map((s) =>
            s.id === schedule.id
              ? {
                  ...s,
                  status: 'selesai',
                  winnerHouseholdId: winner.id,
                  winnerName: winner.name,
                  note: finalNote,
                }
              : s,
          ),
          households: prev.households.map((h) =>
            h.id === winner.id ? { ...h, hasWonArisan: true } : h,
          ),
          transactions: alsoRecordPayout && schedule.potAmount > 0
            ? [
                {
                  id: txId,
                  ownerId: DEMO_OWNER_ID,
                  type: 'pengeluaran' as const,
                  category: 'pencairan_arisan' as const,
                  title: `Pencairan Arisan Putaran #${schedule.roundNumber}`,
                  amount: schedule.potAmount,
                  date: today,
                  method,
                  note: `Pemenang: ${winner.name} (${winner.houseCode})`,
                  reference: schedule.id.slice(0, 32),
                },
                ...prev.transactions,
              ].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id))
            : prev.transactions,
        }));
        return;
      }

      try {
        const batch = writeBatch(db);
        batch.update(doc(db, 'arisanSchedules', schedule.id), {
          status: 'selesai',
          winnerHouseholdId: winner.id,
          winnerName: winner.name.slice(0, 80),
          note: finalNote,
          updatedAt: serverTimestamp(),
        });
        batch.update(doc(db, 'households', winner.id), {
          hasWonArisan: true,
          updatedAt: serverTimestamp(),
        });
        if (alsoRecordPayout && schedule.potAmount > 0) {
          batch.set(doc(db, 'transactions', txId), {
            ownerId: uid,
            type: 'pengeluaran',
            category: 'pencairan_arisan',
            title: `Pencairan Arisan Putaran #${schedule.roundNumber}`.slice(0, 100),
            amount: schedule.potAmount,
            date: today,
            method,
            note: `Pemenang: ${winner.name} (${winner.houseCode})`.slice(0, 240),
            reference: schedule.id.slice(0, 64),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        await batch.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `arisanSchedules/${schedule.id}`);
      }
    },
    [uid],
  );

  const updateSettings: KasStore['updateSettings'] = useCallback(
    async (input) => {
      if (!uid) {
        setDemoState((prev) => ({
          ...prev,
          settings: { ...prev.settings, ...input },
        }));
        return;
      }
      const ref = doc(db, 'settings', uid);
      try {
        const snap = await getDoc(ref);
        if (snap.exists()) {
          await updateDoc(ref, {
            ...input,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(ref, {
            ...defaultCloudSettings,
            ...input,
            ownerId: uid,
            seeded: true,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `settings/${uid}`);
      }
    },
    [uid, defaultCloudSettings],
  );

  const resetDemoData = useCallback(() => {
    setDemoState(createDemoData());
  }, []);

  const activeSettings = isCloudMode ? cloudSettings ?? defaultCloudSettings : demoState.settings;
  const activeHouseholds = isCloudMode ? cloudHouseholds : demoState.households;
  const activeDues = isCloudMode ? cloudDues : demoState.dues;
  const activeTransactions = isCloudMode ? cloudTransactions : demoState.transactions;
  const activeSchedules = isCloudMode ? cloudSchedules : demoState.schedules;
  const cloudIsEmpty =
    isCloudMode &&
    !loadingData &&
    cloudHouseholds.length === 0 &&
    cloudTransactions.length === 0 &&
    cloudSchedules.length === 0;

  return {
    authReady,
    user,
    isCloudMode,
    loadingData,
    authError,
    settings: activeSettings,
    households: activeHouseholds,
    dues: activeDues,
    transactions: activeTransactions,
    schedules: activeSchedules,
    cloudIsEmpty,
    login,
    logout,
    seedStarterCloudData,
    addTransaction,
    deleteTransaction,
    addHousehold,
    recordDuePayment,
    addArisanSchedule,
    completeArisanDraw,
    updateSettings,
    resetDemoData,
  };
}
