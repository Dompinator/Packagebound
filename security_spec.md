# Security Specification — Packagebound

## 1. Data Invariants
1. **Global Weather Override (`/globalState/weather`)**:
   - Only the singleton document ID `weather` may be read or written under `/globalState` for weather state.
   - `list` operations on `/globalState` are strictly forbidden.
   - Only the verified admin (`request.auth.token.email == 'codompic@gmail.com' && request.auth.token.email_verified == true`) can create, update, or delete `/globalState/weather`.
   - Weather writes are valid only when `durationMs` is `0` (until cleared) or an integer between `30000` (30 sec) and `1800000` (30 min), `currentWeather` is one of `['rainy', 'sunny', 'snowy', 'night', 'thunder', 'galactic', 'eclipsed']`, `startedAt == request.time`, `updatedBy == request.auth.uid`, and `cycleId` starts at `1` or increments by `1`.
2. **Global Shop Inventory (`/globalState/shop`)**:
   - Verified players may atomically decrement one item per purchase or rotate the global restock once `startedAt + durationMs <= request.time`.
3. **Player Save Ownership (`/players/{userId}`)**:
   - Only the authenticated, email-verified owner (`request.auth.uid == userId && request.auth.token.email_verified == true`) can read or write their own save document.
   - `list` operations on `/players` are forbidden to prevent scraping other players' saves.
   - `ownerId` is immutable and must equal `request.auth.uid`.
   - `cargo` is strictly bounded (`<= 24` items) with element-type checking (allowing `'default'`, `'rare'`, `'golden'`, `'void'`, `'eclipsed'`).
   - `updatedAt` must equal `request.time`.

## 2. The "Dirty Dozen" Payloads (Adversarial Rejection Matrix)
1. Unauthenticated read/write to `/globalState/weather` -> `PERMISSION_DENIED`
2. Unverified email write to `/globalState/weather` (`email_verified: false` even with admin email) -> `PERMISSION_DENIED`
3. Non-admin verified user attempt to write `/globalState/weather` -> `PERMISSION_DENIED`
4. Invalid `docId` under `/globalState/fakeDoc` -> `PERMISSION_DENIED`
5. Collection `list` on `/globalState` or `/players` -> `PERMISSION_DENIED`
6. Weather duration out of bounds (`durationMs: 1000` or `durationMs: 999999`) -> `PERMISSION_DENIED`
7. Invalid `currentWeather` value (e.g. `'tornado'`) -> `PERMISSION_DENIED`
8. Spoofed `startedAt` timestamp not equal to `request.time` -> `PERMISSION_DENIED`
9. Shadow field injection on `/globalState/weather` (e.g. `isAdmin: true`) -> `PERMISSION_DENIED`
10. Cross-user read or write on `/players/otherUid` -> `PERMISSION_DENIED`
11. Identity spoofing (`ownerId: 'otherUid'` inside `/players/{myUid}`) -> `PERMISSION_DENIED`
12. Resource poisoning (`cargo` array with > 24 items or negative cash) -> `PERMISSION_DENIED`
