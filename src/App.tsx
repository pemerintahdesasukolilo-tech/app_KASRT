import { useMemo, useState } from 'react';
import {
  BarChart3,
  CalendarClock,
  Cloud,
  Home,
  Settings,
  Users,
} from 'lucide-react';
import {
  AppTab,
  ArisanSchedule,
  DueCategory,
  DueRecord,
  Household,
  TransactionType,
} from './types/kas';
import { useKasStore } from './hooks/useKasStore';
import {
  buildAnnualDuesMatrix,
  buildArisanReminderText,
  computeDuesProgress,
  computeLedgerSummary,
  getCurrentPeriod,
  getNextArisanSchedule,
  getTodayIso,
} from './utils/finance';
import { ErrorBoundary } from './components/ErrorBoundary';
import { BerandaView } from './components/BerandaView';
import { IuranView } from './components/IuranView';
import { ArisanView } from './components/ArisanView';
import { LaporanView } from './components/LaporanView';
import {
  HouseholdModal,
  PaymentModal,
  ScheduleModal,
  SettingsModal,
  TransactionModal,
  WhatsappModal,
} from './components/ActionModals';

const NAV_ITEMS: { key: AppTab; label: string; icon: typeof Home }[] = [
  { key: 'beranda', label: 'Beranda', icon: Home },
  { key: 'iuran', label: 'Iuran', icon: Users },
  { key: 'arisan', label: 'Arisan', icon: CalendarClock },
  { key: 'laporan', label: 'Laporan', icon: BarChart3 },
];

function KasRtApp() {
  const store = useKasStore();
  const [tab, setTab] = useState<AppTab>('beranda');
  const [period] = useState<string>(getCurrentPeriod());
  const [duesYear, setDuesYear] = useState<number>(() => parseInt(getCurrentPeriod().slice(0, 4), 10));
  const [toast, setToast] = useState<string | null>(null);

  // Modal states
  const [txModal, setTxModal] = useState<{ open: boolean; type: TransactionType }>({
    open: false,
    type: 'pemasukan',
  });
  const [paymentModal, setPaymentModal] = useState<{
    open: boolean;
    household: Household | null;
    category: DueCategory;
    period: string;
    existingDue: DueRecord | null;
  }>({
    open: false,
    household: null,
    category: 'kas_pju',
    period: getCurrentPeriod(),
    existingDue: null,
  });
  const [householdOpen, setHouseholdOpen] = useState(false);
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [waModal, setWaModal] = useState<{ open: boolean; title: string; text: string }>({
    open: false,
    title: '',
    text: '',
  });
  const [seeding, setSeeding] = useState(false);

  const showToast = (message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 2600);
  };

  const summary = useMemo(
    () => computeLedgerSummary(store.transactions),
    [store.transactions],
  );
  const pjuRate = store.settings.monthlyKasAmount || 10000;
  const sosialRate = store.settings.monthlyKasAmount || 10000;

  const pjuMatrix = useMemo(
    () => buildAnnualDuesMatrix(store.households, store.dues, duesYear, 'kas_pju', pjuRate),
    [store.households, store.dues, duesYear, pjuRate],
  );
  const sosialMatrix = useMemo(
    () => buildAnnualDuesMatrix(store.households, store.dues, duesYear, 'sosial', sosialRate),
    [store.households, store.dues, duesYear, sosialRate],
  );
  const latestPjuMonth = useMemo(() => {
    const active = [...pjuMatrix.monthlyTotals].reverse().find((m) => m.paidCount > 0);
    return active ?? pjuMatrix.monthlyTotals[0];
  }, [pjuMatrix]);
  const latestSosialMonth = useMemo(() => {
    const active = [...sosialMatrix.monthlyTotals].reverse().find((m) => m.paidCount > 0);
    return active ?? sosialMatrix.monthlyTotals[0];
  }, [sosialMatrix]);
  const kasProgress = useMemo(
    () => computeDuesProgress(store.households, store.dues, latestPjuMonth.period, 'kas_pju'),
    [store.households, store.dues, latestPjuMonth.period],
  );
  const nextSchedule = useMemo(
    () => getNextArisanSchedule(store.schedules),
    [store.schedules],
  );
  const nextRoundNumber = useMemo(
    () =>
      store.schedules.length === 0
        ? 1
        : Math.max(...store.schedules.map((s) => s.roundNumber)) + 1,
    [store.schedules],
  );

  const openArisanReminder = (schedule: ArisanSchedule) => {
    const hasScheduleDues = store.dues.some(
      (d) => d.period === schedule.period && d.category === 'arisan',
    );
    const duesPeriod = hasScheduleDues ? schedule.period : period;
    const paidArisanIds = new Set(
      store.dues
        .filter((d) => d.period === duesPeriod && d.category === 'arisan' && d.status === 'lunas')
        .map((d) => d.householdId),
    );
    const unpaidNames = store.households
      .filter((h) => h.isArisanMember && !paidArisanIds.has(h.id))
      .map((h) => h.name);
    const text = buildArisanReminderText(schedule, store.settings, unpaidNames);
    setWaModal({
      open: true,
      title: `Pengingat Arisan Putaran #${schedule.roundNumber}`,
      text,
    });
  };

  const handleSeedCloud = async () => {
    setSeeding(true);
    try {
      await store.seedStarterCloudData();
      showToast('Data awal RT berhasil ditambahkan.');
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F7F5] text-[#132018] flex flex-col lg:flex-row">
      {/* Desktop Left Navigation Rail */}
      <aside className="no-print hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen bg-white border-r border-[#E4E8E4] p-5 justify-between">
        <div>
          <div className="px-2 pb-6">
            <a
              href="#beranda"
              onClick={(e) => {
                e.preventDefault();
                setTab('beranda');
              }}
              className="font-display text-xl font-extrabold tracking-tight text-[#132018] whitespace-nowrap"
            >
              KasRTku
            </a>
            <p className="text-xs text-[#5A655E] mt-1 truncate">
              {store.settings.rtName} · {store.settings.rwName}
            </p>
          </div>

          <nav aria-label="Navigasi utama" className="space-y-1">
            {NAV_ITEMS.map(({ key, label, icon: Icon }) => {
              const active = tab === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setTab(key)}
                  aria-current={active ? 'page' : undefined}
                  className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl flex items-center gap-3 text-sm font-semibold transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#ECF5F0] text-[#0F6B4B]'
                      : 'text-[#4D5A52] hover:bg-[#F4F6F4] hover:text-[#132018]'
                  }`}
                >
                  <Icon className="w-5 h-5 shrink-0" strokeWidth={active ? 2.2 : 1.8} />
                  {label}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-2.5 pt-4 border-t border-[#ECEFEA]">
          {store.isCloudMode ? (
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#F6F8F6] text-left flex items-center gap-2.5 hover:bg-[#EDF2EE] transition-colors"
            >
              <Cloud className="w-4 h-4 text-[#0F6B4B] shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-[#132018] truncate">Cloud Tersinkron</p>
                <p className="text-[11px] text-[#5A655E] truncate">{store.user?.email}</p>
              </div>
            </button>
          ) : (
            <button
              type="button"
              onClick={store.login}
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#0F6B4B] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-[#0B543A] transition-colors whitespace-nowrap"
            >
              <Cloud className="w-4 h-4 shrink-0" />
              Masuk Google
            </button>
          )}

          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="w-full min-h-[44px] px-3.5 py-2 rounded-xl text-sm font-medium text-[#4D5A52] hover:bg-[#F4F6F4] hover:text-[#132018] inline-flex items-center gap-3 transition-colors whitespace-nowrap"
          >
            <Settings className="w-4 h-4 shrink-0" />
            Pengaturan RT
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Mobile Compact Sticky Top App Bar (56px) */}
        <header className="no-print lg:hidden sticky top-0 z-30 h-14 px-4 bg-white/90 backdrop-blur-md border-b border-[#E4E8E4] flex items-center justify-between gap-4">
          <span className="font-display text-lg font-extrabold tracking-tight text-[#132018] whitespace-nowrap shrink-0">
            KasRTku
          </span>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label="Buka pengaturan RT dan akun"
              className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-[#132018] hover:bg-[#F2F5F2] transition-colors"
            >
              <Settings className="w-5 h-5" />
            </button>
          </div>
        </header>

        <main
          className={`flex-1 w-full max-w-6xl mx-auto ${
            tab === 'iuran'
              ? 'px-2 pt-2 pb-[72px] sm:px-6 sm:pt-5 sm:pb-24 lg:px-8 lg:py-8'
              : 'px-4 pt-5 pb-24 sm:px-6 lg:px-8 lg:py-8'
          }`}
        >
          {/* Quiet preview mode notice */}
          {!store.isCloudMode && (
            <div
              className={`no-print rounded-xl bg-white border border-[#E4E8E4] flex items-center justify-between gap-2 ${
                tab === 'iuran'
                  ? 'mb-2 px-2.5 py-1.5 sm:mb-4 sm:px-4 sm:py-2.5'
                  : 'mb-4 px-4 py-2.5'
              }`}
            >
              <p
                className={`text-[#4D5A52] ${
                  tab === 'iuran' ? 'text-[10.5px] leading-tight sm:text-xs truncate' : 'text-xs'
                }`}
              >
                {tab === 'iuran' ? (
                  <>
                    <span className="sm:hidden">Mode lokal · Masuk Google untuk simpan cloud.</span>
                    <span className="hidden sm:inline">
                      Mode pratinjau lokal · Data contoh {store.settings.rtName}. Masuk Google untuk menyimpan ke cloud.
                    </span>
                  </>
                ) : (
                  `Mode pratinjau lokal · Data contoh ${store.settings.rtName}. Masuk Google untuk menyimpan ke cloud.`
                )}
              </p>
              <button
                type="button"
                onClick={store.login}
                className={`rounded-lg bg-[#ECF5F0] text-[#0F6B4B] font-semibold hover:bg-[#DCECE3] transition-colors whitespace-nowrap shrink-0 ${
                  tab === 'iuran'
                    ? 'min-h-[28px] px-2.5 py-0.5 text-[11px] sm:min-h-[36px] sm:px-3 sm:py-1 sm:text-xs'
                    : 'min-h-[36px] px-3 py-1 text-xs'
                }`}
              >
                Masuk
              </button>
            </div>
          )}

          {store.authError && (
            <div role="alert" className="no-print mb-4 px-4 py-2.5 rounded-xl bg-[#FEF3F2] border border-[#FECDCA] text-xs font-medium text-[#B42318]">
              {store.authError}
            </div>
          )}

          {/* Authenticated empty cloud workspace CTA */}
          {store.cloudIsEmpty && (
            <section className="no-print mb-5 bg-white rounded-2xl border border-[#E4E8E4] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-base font-bold text-[#132018]">
                  Buku Kas Cloud Anda Masih Kosong
                </h2>
                <p className="text-sm text-[#5A655E] mt-0.5">
                  Tambahkan warga sendiri atau isi 5 warga contoh agar langsung siap digunakan.
                </p>
              </div>
              <button
                type="button"
                onClick={handleSeedCloud}
                disabled={seeding}
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#0F6B4B] text-white text-sm font-semibold hover:bg-[#0B543A] disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                {seeding ? 'Mengisi...' : 'Isi Data Contoh'}
              </button>
            </section>
          )}

          {store.loadingData ? (
            <div className="py-20 text-center text-sm text-[#5A655E]">
              Memuat data Kas RT dari cloud...
            </div>
          ) : (
            <>
              {tab === 'beranda' && (
                <BerandaView
                  settings={store.settings}
                  summary={summary}
                  year={duesYear}
                  pjuTotalYear={pjuMatrix.grandTotal}
                  sosialTotalYear={sosialMatrix.grandTotal}
                  pjuPaidLatest={{
                    paid: latestPjuMonth.paidCount,
                    total: store.households.length,
                    label: latestPjuMonth.label,
                  }}
                  sosialPaidLatest={{
                    paid: latestSosialMonth.paidCount,
                    total: store.households.length,
                    label: latestSosialMonth.label,
                  }}
                  nextSchedule={nextSchedule}
                  recentTransactions={store.transactions}
                  onNavigate={setTab}
                  onOpenIncome={() => setTxModal({ open: true, type: 'pemasukan' })}
                  onOpenExpense={() => setTxModal({ open: true, type: 'pengeluaran' })}
                  onOpenReminder={openArisanReminder}
                />
              )}
              {tab === 'iuran' && (
                <IuranView
                  year={duesYear}
                  onChangeYear={setDuesYear}
                  households={store.households}
                  dues={store.dues}
                  pjuRate={pjuRate}
                  sosialRate={sosialRate}
                  onToggleMonthCell={async (household, category, targetPeriod, currentlyPaid, amount) => {
                    const nextStatus = currentlyPaid ? 'belum' : 'lunas';
                    await store.recordDuePayment({
                      household,
                      period: targetPeriod,
                      category,
                      amount,
                      status: nextStatus,
                      method: 'tunai',
                      paidAt: nextStatus === 'lunas' ? getTodayIso() : '',
                      note: '',
                      alsoRecordTransaction: nextStatus === 'lunas',
                    });
                    const titleLabel = category === 'kas_pju' ? 'KAS PJU' : 'DANA SOSIAL';
                    showToast(
                      nextStatus === 'lunas'
                        ? `${titleLabel} ${household.name} ditandai √.`
                        : `Tanda √ ${titleLabel} ${household.name} dihapus.`,
                    );
                  }}
                  onOpenPayment={(household, category, targetPeriod, existingDue) =>
                    setPaymentModal({ open: true, household, category, period: targetPeriod, existingDue })
                  }
                  onOpenAddHousehold={() => setHouseholdOpen(true)}
                />
              )}
              {tab === 'arisan' && (
                <ArisanView
                  households={store.households}
                  schedules={store.schedules}
                  onOpenReminder={openArisanReminder}
                  onOpenAddSchedule={() => setScheduleOpen(true)}
                  onCompleteDraw={async (input) => {
                    await store.completeArisanDraw(input);
                    showToast(`Pemenang Putaran #${input.schedule.roundNumber} disimpan.`);
                  }}
                />
              )}
              {tab === 'laporan' && (
                <LaporanView
                  settings={store.settings}
                  households={store.households}
                  dues={store.dues}
                  transactions={store.transactions}
                  currentPeriod={period}
                  pjuRate={pjuRate}
                  sosialRate={sosialRate}
                  kasProgress={kasProgress}
                  onDeleteTransaction={async (id) => {
                    await store.deleteTransaction(id);
                    showToast('Transaksi dihapus dari buku kas.');
                  }}
                  onShareReportText={(title, text) =>
                    setWaModal({ open: true, title, text })
                  }
                />
              )}
            </>
          )}
        </main>

        {/* Mobile Fixed Bottom Tab Bar (64px — total sticky = 120px / 844px = 14.2% <= 15%) */}
        <nav
          aria-label="Navigasi bawah"
          className="no-print lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E4E8E4] pb-safe"
        >
          <div className="grid grid-cols-4 h-16 items-center">
            {NAV_ITEMS.map(({ key, label, icon: Icon }) => {
              const active = tab === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setTab(key)}
                  aria-current={active ? 'page' : undefined}
                  className={`min-h-[44px] h-full flex flex-col items-center justify-center gap-1 transition-colors ${
                    active ? 'text-[#0F6B4B]' : 'text-[#68756C]'
                  }`}
                >
                  <Icon className="w-[21px] h-[21px]" strokeWidth={active ? 2.3 : 1.8} />
                  <span className="text-[11px] font-semibold tracking-tight leading-none whitespace-nowrap">
                    {label}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      </div>

      {/* Feedback Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="no-print fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-[#132018] text-white text-sm font-medium shadow-lg whitespace-nowrap"
        >
          {toast}
        </div>
      )}

      {/* Modals / Bottom Sheets */}
      <TransactionModal
        open={txModal.open}
        initialType={txModal.type}
        onClose={() => setTxModal((prev) => ({ ...prev, open: false }))}
        onSubmit={async (input) => {
          await store.addTransaction(input);
          showToast(
            input.type === 'pemasukan'
              ? 'Pemasukan berhasil dicatat.'
              : 'Pengeluaran berhasil dicatat.',
          );
        }}
      />

      <PaymentModal
        open={paymentModal.open}
        household={paymentModal.household}
        category={paymentModal.category}
        period={paymentModal.period}
        existingDue={paymentModal.existingDue}
        onClose={() => setPaymentModal((prev) => ({ ...prev, open: false }))}
        onSubmit={async (input) => {
          await store.recordDuePayment(input);
          showToast(
            input.status === 'lunas'
              ? `Iuran ${input.household.name} tercatat lunas.`
              : `Status ${input.household.name} diperbarui.`,
          );
        }}
      />

      <HouseholdModal
        open={householdOpen}
        settings={store.settings}
        onClose={() => setHouseholdOpen(false)}
        onSubmit={async (input) => {
          await store.addHousehold(input);
          showToast(`${input.name} ditambahkan ke daftar warga.`);
        }}
      />

      <ScheduleModal
        open={scheduleOpen}
        nextRoundNumber={nextRoundNumber}
        households={store.households}
        onClose={() => setScheduleOpen(false)}
        onSubmit={async (input) => {
          await store.addArisanSchedule(input);
          showToast(`Jadwal arisan Putaran #${input.roundNumber} disimpan.`);
        }}
      />

      <WhatsappModal
        open={waModal.open}
        title={waModal.title}
        initialText={waModal.text}
        onClose={() => setWaModal((prev) => ({ ...prev, open: false }))}
      />

      <SettingsModal
        open={settingsOpen}
        settings={store.settings}
        isCloudMode={store.isCloudMode}
        userEmail={store.user?.email}
        onClose={() => setSettingsOpen(false)}
        onSave={async (input) => {
          await store.updateSettings(input);
          showToast('Pengaturan RT disimpan.');
        }}
        onLogin={store.login}
        onLogout={store.logout}
        onResetDemo={() => {
          store.resetDemoData();
          showToast('Data contoh dikembalikan.');
        }}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <KasRtApp />
    </ErrorBoundary>
  );
}
