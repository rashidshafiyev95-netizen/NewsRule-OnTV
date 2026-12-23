# NewsRule TV Firestore Security Specification

## 1. Data Invariants
1. **Equal-Access Accounts**: There are zero privilege tiers, roles, subscriptions, or `isAdmin` fields. Every account (and guest) receives identical NewsRule TV capabilities.
2. **Strict Ownership & PII Isolation**: A user's `/users/{userId}` document (which contains `email`) and `/users/{userId}/preferences/{prefId}` sub-documents can only be read, created, updated, or deleted by the authenticated, email-verified user whose `request.auth.uid == userId`.
3. **No Collection Enumeration**: `allow list` is explicitly denied on `/users` and `/users/{userId}/preferences` so no user can scrape accounts.
4. **Master Gate on Preferences**: Creating or updating `/users/{userId}/preferences/settings` requires an existing parent `/users/{userId}` document and `prefId == 'settings'`.
5. **Immutable Identity & Server Timestamps**: `uid`, `ownerId`, and `createdAt` cannot be modified after creation. `createdAt` and `updatedAt` must equal `request.time`.
6. **Strict Schema & Bounds**: Unknown shadow fields (e.g., `role`, `isAdmin`, `tier`, `plan`) are rejected via `hasOnly`. Every string is strictly length-bounded and numeric ranges (`cursorSpeed`, `voiceRate`, `screensaverTimeoutSec`, coordinates) are validated.

## 2. The "Dirty Dozen" Attack Payloads (All Must Fail with PERMISSION_DENIED)
1. **Identity Spoofing on Profile Create**: User A writes `/users/userB` with `uid: "userB"`.
2. **UID Mismatch on Profile Create**: User A writes `/users/userA` with `uid: "userB"`.
3. **Shadow Role Escalation**: User A writes `/users/userA` including ghost field `isAdmin: true` or `tier: "vip"`.
4. **Unverified Email Spoof**: Request with matching `uid` and `email` but `email_verified: false`.
5. **Client Timestamp Forgery**: User A writes `/users/userA` with `createdAt: "1999-01-01T00:00:00Z"` instead of `request.time`.
6. **PII Cross-Read**: User B calls `get` on `/users/userA`.
7. **Users List Scraping**: Any signed-in user runs `list` on `/users`.
8. **Immutable Field Tamper**: User A updates `/users/userA` attempting to change `uid` or `createdAt`.
9. **Orphaned Preferences Write**: User A writes `/users/userA/preferences/settings` when `/users/userA` does not exist.
10. **Invalid Preference Doc ID**: User A writes `/users/userA/preferences/random_junk_id`.
11. **Value Poisoning on Preferences**: User A sets `cursorSpeed: 99999` or `theme: "neon-hack"` or `language: "<10KB string>"`.
12. **Path Variable Poisoning**: Request targeting `/users/bad$id;with=chars` exceeding regex `^[a-zA-Z0-9_\-]+$`.
