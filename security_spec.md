# DreamPlus Link Studio — Firestore Security Specification

## 1. Data Invariants
1. **Owner-Bound Account Isolation**: A `/users/{userId}` document can only be read, created, or updated by `request.auth.uid == userId` with verified email (`email_verified == true`). `list` queries on `/users` are strictly forbidden.
2. **Handle-Scoped Page Ownership**: A `/pages/{pageId}` document has `handle == pageId` matching `^[a-zA-Z0-9_-]{3,40}$`, immutable `ownerId == request.auth.uid`, and immutable `createdAt`. Unauthenticated visitors can `get` a single page only when `published == true`. Only the owner can `list` their own pages (`resource.data.ownerId == request.auth.uid`), `update` allowed mutable fields, or `delete` the page.
3. **Master Gate Parent Integrity**: Subcollections under `/pages/{pageId}` (`submissions`, `events`, `autoDmRules`, `autoDmLogs`) MUST reference an existing parent `/pages/{pageId}` document (`pageId == pageId`) and bind `pageOwnerId` to the parent page's `ownerId`.
4. **Submission Write-Only Visitor Dropbox & PII Isolation**: Visitors may `create` a `/pages/{pageId}/submissions/{submissionId}` record ONLY when the parent page exists and has `published == true`, with strict initial status enforcement (`결제완료`, `발송완료`, or `답변대기`), bounded strings, non-negative amount, and `createdAt == request.time`. Only the verified page owner may `get`, `list`, or `update` (status transitions only; terminal state `답변완료` is locked) submissions.
5. **Creator-Only Automation**: `/pages/{pageId}/autoDmRules` and `/pages/{pageId}/autoDmLogs` are strictly readable and writable only by the verified parent page owner.
6. **Temporal Integrity**: All `createdAt` and `updatedAt` timestamps must equal `request.time` at creation, `createdAt` is immutable on update, and `updatedAt == request.time` on update.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)

1. **Identity Spoofing on Page Create**: Authenticated user `attacker` attempts `create` on `/pages/victim-page` with `ownerId: "victim-uid"`.
2. **Unverified Email Write**: Authenticated user with `email_verified: false` attempts `create` on `/pages/test-page`.
3. **ID Poisoning / Oversized Doc ID**: Attacker attempts `create` on `/pages/bad..id$` or a 200-char document ID.
4. **Shadow Field Injection on Page Create**: Owner sends `create` on `/pages/my-page` with an extra ghost field `isOfficialVerified: true`.
5. **Handle / Owner Hijack on Update**: Owner sends `update` on `/pages/my-page` changing `ownerId` or `handle` or `createdAt`.
6. **Client-Forged Timestamp**: Owner sends `create` on `/pages/my-page` with `createdAt` set to a past client timestamp instead of `request.time`.
7. **Blanket User List Scraping**: Authenticated user attempts `list` on `/users` or `list` on `/pages` without scoping to `ownerId == request.auth.uid`.
8. **Cross-Tenant Submission PII Read**: Authenticated user `otherUser` attempts `get` or `list` on `/pages/victim-page/submissions`.
9. **Submission State Shortcutting / Tampering**: Visitor attempts `create` on `/pages/victim-page/submissions/s1` with `type: "inquiry-form"` and `status: "답변완료"` (skipping `답변대기`).
10. **Terminal State Mutation**: Page owner attempts `update` on a submission whose existing `status` is `'답변완료'`, or attempts to mutate `amount` / `customerName`.
11. **Orphaned Subcollection Write**: Visitor attempts `create` on `/pages/nonexistent-page/submissions/s1` or with forged `pageOwnerId`.
12. **Array / String Resource Exhaustion**: Attacker attempts `create` on `/pages/my-page` with `bio` > 500 chars or `blocks` array > 30 items.
