# Pink Parade Firestore Security Specification

## 1. Data Invariants
1. **Identity & Verification**: Every registration document MUST belong to a verified Google-authenticated user (`request.auth.token.email_verified == true`) with `ownerId == request.auth.uid` and `ownerEmail == request.auth.token.email`.
2. **PII Isolation**: Phone numbers (`phone`) and emails (`ownerEmail`) are PII. Only the document owner (`resource.data.ownerId == request.auth.uid`) or a verified administrator (`10natnicha2com58@gmail.com` or `/admins/{uid}`) may `get` or `list` registration documents.
3. **Initial State Integrity**: Newly created registrations MUST start with `status == 'pending'`, `coordinatorNote == ''`, and server timestamps `createdAt == request.time` and `updatedAt == request.time`.
4. **Terminal / Workflow State Locking**: Only an administrator can transition `status` (`pending` -> `approved` -> `fitted`) or modify `coordinatorNote`. Regular owners cannot edit their record once `status` leaves `'pending'`.
5. **No Shadow Fields & Strict Typing**: Every document must match the exact key allowlist in `firebase-blueprint.json`, with bounded string lengths, numeric ranges (`weightKg` 25–220, `heightCm` 100–230), and strict regex patterns on `id`, `referenceCode`, `phone`, and `photoUrl`.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Unauthenticated Create**: Anonymous/unauthenticated client attempts `POST /registrations/{id}`.
2. **Unverified Email Spoof**: Authenticated token with `email: "10natnicha2com58@gmail.com"` and `email_verified: false` attempts `list` or `update`.
3. **Identity Spoofing on Create**: User A attempts to create a registration with `ownerId: "user_B"`.
4. **Privilege Escalation on Create**: Applicant attempts to create a registration directly with `status: "approved"`.
5. **Shadow Ghost Field Injection**: Client includes `{ ..., isVerified: true }` or `{ ..., role: "admin" }` on create or update.
6. **ID Poisoning**: Client uses a document ID exceeding 128 chars or containing illegal characters (`../admin`).
7. **Denial of Wallet (1MB String Poisoning)**: Client submits a 10,000-character `fullName` or `coordinatorNote`.
8. **Type Poisoning**: Client submits `weightKg: "fifty"` (string) or `heightCm: 9999` (out of range).
9. **Client Timestamp Forgery**: Client submits `createdAt: new Date('2020-01-01')` instead of `serverTimestamp()`.
10. **Blanket List Scraping**: Non-admin authenticated user runs `getDocs(collection(db, 'registrations'))` without filtering `ownerId == auth.uid`.
11. **Non-Admin Status Tampering**: Regular owner attempts `update` changing `status` from `'pending'` to `'fitted'` or editing `coordinatorNote`.
12. **Self-Assigned Admin Write**: Non-admin user attempts to create `/admins/{theirUid}` to elevate privileges.
