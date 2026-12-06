# Security Specification — Rust & Haul

## 1. Data Invariants
1. **Global Weather Singleton Integrity (`/globalState/weather`)**:
   - Only the singleton document ID `weather` may be read or written under `/globalState`.
   - `list` operations on `/globalState` are strictly forbidden.
   - Weather transitions are valid only when `durationMs` is an integer between `60000` (1 min) and `180000` (3 min), `currentWeather` is one of `['rainy', 'sunny', 'snowy']`, `startedAt == request.time`, and `cycleId` increments by exactly 1.
   - An existing weather cycle cannot be overwritten before `existing().startedAt.toMillis() + existing().durationMs <= request.time.toMillis()`.
2. **Player Save Ownership (`/players/{userId}`)**:
   - Only the authenticated, email-verified owner (`request.auth.uid == userId && request.auth.token.email_verified == true`) can read or write their own save document.
   - `list` operations on `/players` are forbidden to prevent scraping other players' saves.
   - `ownerId` is immutable and must equal `request.auth.uid`.
   - `cargo` is strictly bounded (`<= 8` items) with element-type checking.
   - `updatedAt` must equal `request.time`.

## 2. The "Dirty Dozen" Payloads (Adversarial Rejection Matrix)
1. Unauthenticated read/write to `/globalState/weather` -> `PERMISSION_DENIED`
2. Unverified email write to `/globalState/weather` (`email_verified: false`) -> `PERMISSION_DENIED`
3. Invalid `docId` under `/globalState/fakeDoc` -> `PERMISSION_DENIED`
4. Collection `list` on `/globalState` or `/players` -> `PERMISSION_DENIED`
5. Weather duration out of bounds (`durationMs: 1000` or `durationMs: 999999`) -> `PERMISSION_DENIED`
6. Premature weather rotation before `startedAt + durationMs` expires -> `PERMISSION_DENIED`
7. Spoofed `startedAt` timestamp not equal to `request.time` -> `PERMISSION_DENIED`
8. Shadow field injection on `/globalState/weather` (e.g. `isAdmin: true`) -> `PERMISSION_DENIED`
9. Cross-user read or write on `/players/otherUid` -> `PERMISSION_DENIED`
10. Identity spoofing (`ownerId: 'otherUid'` inside `/players/{myUid}`) -> `PERMISSION_DENIED`
11. Resource poisoning (`cargo` array with > 8 items or `vehicleId` string > 32 chars) -> `PERMISSION_DENIED`
12. Negative cash or tampered `ownerId` change on update -> `PERMISSION_DENIED`
