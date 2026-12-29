# Security Specification — KasRTku

## 1. Data Invariants
1. Every document in `households`, `dues`, `transactions`, `arisanSchedules`, and `settings` belongs strictly to one `ownerId` matching `request.auth.uid` on create and immutable on update.
2. Users cannot read or write another user's private profile (`users/{userId}`) or household PII (`households/{householdId}/private/contact`).
3. All write operations require `request.auth != null && request.auth.token.email_verified == true`.
4. Document IDs match `^[a-zA-Z0-9_\-]+$` and are bounded to 128 chars.
5. `dues` creation requires that the referenced `householdId` document exists and is owned by `request.auth.uid`.
6. Once an `arisanSchedules` document reaches `status: 'selesai'`, non-admin clients cannot mutate or revert it.
7. Client writes cannot introduce shadow fields (`keys().hasOnly(...)` on create, `affectedKeys().hasOnly(...)` on update).
8. `createdAt` and `updatedAt` must equal `request.time` on create; `createdAt` is immutable and `updatedAt == request.time` on update.

## 2. Dirty Dozen Malicious Payloads (All Must Return PERMISSION_DENIED)
1. **Identity Spoofing on Household Create**: `ownerId: "victim-uid"` while signed in as `attacker-uid`.
2. **Self-Assigned Privilege on User Profile**: `role: "admin"` or extra `isAdmin: true` in `users/{uid}`.
3. **Unverified Admin Email Spoof**: token email matches admin email, `email_verified: false`.
4. **Shadow Field Injection on Transaction**: valid transaction payload plus `approvedByAdmin: true`.
5. **Orphaned Due Creation**: `dues` create pointing to non-existent `householdId: "ghost-hh-999"`.
6. **Negative or Zero Amount**: `transactions` create with `amount: -50000`.
7. **ID Poisoning**: `households` create with 200-char ID or invalid characters `bad/id$!`.
8. **Value Poisoning on Update**: updating `title` to a 500-character string or a boolean.
9. **Terminal State Tampering**: modifying `winnerName` or reverting `status: "terjadwal"` on an already `"selesai"` arisan schedule as non-admin.
10. **PII Leak Attempt**: non-owner reading `households/{otherHouseholdId}/private/contact`.
11. **Timestamp Forgery**: creating a transaction with client-forged `createdAt` not equal to `request.time`.
12. **Blanket List Query**: unauthenticated or cross-owner `list` query on `transactions` or `households`.
