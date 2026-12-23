# LARACELL Security Specification & TDD Test Matrix

## 1. Core Data Invariants
1. **Wallet Immutability**: No regular user may execute direct Firestore `write` or `update` operations against `/wallets/{userId}`. Balance changes strictly occur via authorized server functions or Admin ledger adjustments with corresponding immutable `/transactions` records.
2. **Identity Integrity**: Document IDs must conform to `^[a-zA-Z0-9_\\-]+$` up to 128 characters. Users cannot spoof `userId` or assign themselves the `admin` role upon creation or update.
3. **Transaction Immutability**: Transactions are append-only; `update` and `delete` operations are permanently disabled.
4. **Deposit State Gate**: New deposits can only be submitted with `status: 'pending'`. Only Admin or verified webhooks can transition state to `'completed'` or `'rejected'`.
5. **SMS Privacy**: Users can only query SMS messages that match their own authenticated `userId`.
6. **Order Cancellation Safety**: Users can only cancel an order if its status is still `'waiting_sms'`, preventing cancellation after verification code reception.

## 2. The Dirty Dozen Red Team Payloads (Blocked by Security Rules)
1. **Payload 1 (Self-Elevation Attack)**: `POST /users/attacker-uid` with `{ role: 'admin' }` -> Rejected by `incoming().role == 'user'` gate.
2. **Payload 2 (Balance Inflation)**: `PUT /wallets/attacker-uid` with `{ balance: 999999 }` -> Rejected by `allow write: if isAdmin()`.
3. **Payload 3 (Transaction Forgery)**: `POST /transactions/fake-tx` with `{ type: 'deposit', amount: 500, status: 'completed' }` -> Rejected by `allow create: if isAdmin()`.
4. **Payload 4 (Ghost Field Poisoning)**: `POST /users/uid` with ghost field `{ shadowField: 'exploit' }` -> Rejected by `keys().hasOnly(...)`.
5. **Payload 5 (Order State Hijack)**: `PATCH /orders/order-1` with `{ status: 'completed', smsCode: '99999' }` by user -> Rejected by `incoming().status == 'cancelled'`.
6. **Payload 6 (Unauthorized SMS Snoop)**: `GET /sms_messages/msg-victim` by other user -> Rejected by `isOwner(resource.data.userId)`.
7. **Payload 7 (Path Injection Attack)**: Accessing path with junk bytes like `/users/%00../admin` -> Blocked by `isValidId(userId)`.
8. **Payload 8 (Instant Deposit Self-Approval)**: `POST /deposits/dep-1` with `{ status: 'completed' }` -> Rejected by `incoming().status == 'pending'`.
9. **Payload 9 (Ticket Reply Impersonation)**: Regular user writing reply with `sender: 'admin'` -> Filtered by authorization schema.
10. **Payload 10 (Audit Log Tampering)**: `DELETE /audit_logs/log-123` -> Rejected by `allow delete: if false`.
11. **Payload 11 (Blanket User Scraping)**: `GET /users` (list query) by regular user -> Rejected by `allow list: if isAdmin()`.
12. **Payload 12 (Settings Tampering)**: `PUT /settings/global` with `{ defaultMarkupPercent: 0 }` by unauthenticated or non-admin -> Rejected by `allow write: if isAdmin()`.
