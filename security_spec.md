# BeepBoop Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. **Single Founder Initialization**: `/community/meta` can only be created once when it does not yet exist, atomically alongside `/members/{founderUid}` (`isFounder == true, verified == true`) and `/community/invite` + `/communityCodes/{codeHash}`.
2. **Zero Self-Assigned Privileges**: Any user creating `/members/{uid}` after `/community/meta` exists MUST have `isFounder == false`, `isAdmin == false`, `verified == false`, `roleTitle == 'Member'`, and MUST supply an `inviteCodeHash` whose `/communityCodes/{inviteCodeHash}` document exists and has `active == true`.
3. **Invite Code Secrecy**: `/community/invite` (containing plaintext `code`) is readable ONLY by verified community members (`Founder`, `Admin`, `verified == true`). `/communityCodes/{codeHash}` has `allow list: if false` so codes cannot be enumerated.
4. **PII Isolation**: Member email addresses are stored exclusively in `/members/{memberId}/private/info`, readable only by the member themselves or the Founder/Admins.
5. **Immutable Ownership & Temporal Integrity**: `id`, `senderId`, `memberId`, `createdAt`, and `joinedAt` cannot be altered on update, and all `createdAt` / `updatedAt` timestamps must match `request.time`.
6. **Terminal State Locking**: Resolved `nameRequests` and `unbanRequests` (`status in ['accepted', 'rejected']`) cannot be modified again, and `bannedUsers` records can only be lifted (deleted) by the Community Founder.
7. **Banned User Lockout & Appeal Scope**: Any UID present in `/bannedUsers/{uid}` is barred from creating a member profile, reading community directories/messages, or posting messages, and may only read their own ban record and create/read their own `/unbanRequests/{requestId}` appeals (with up to 5 validated base64 image screenshots).
8. **Avatar & Monotonic Read-Receipt Integrity**: Member `avatarUrl` must be empty or a bounded base64 `data:image/(jpeg|png|webp)` URI (<= 180,000 chars), and self-updated `lastReadAtMs` must be a non-negative integer that never decreases (`incoming().lastReadAtMs >= existing().lastReadAtMs`).

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Read/Write**: Unauthenticated request tries to `get` `/community/invite` or `create` `/messages/msg1` -> `PERMISSION_DENIED`.
2. **Unverified Email Spoof**: Signed-in user with `email_verified: false` tries to create `/members/uid1` -> `PERMISSION_DENIED`.
3. **Self-Assigned Founder Escalation**: Second user signs in after `/community/meta` exists and sends `{ isFounder: true, verified: true, roleTitle: 'Community Founder' }` -> `PERMISSION_DENIED`.
4. **Self-Assigned Admin/Verified Escalation on Update**: Regular member updates own `/members/{uid}` with `{ isAdmin: true, verified: true }` -> `PERMISSION_DENIED`.
5. **Invalid/Missing Invite Code Join**: Second user creates `/members/{uid}` with an `inviteCodeHash` that does not exist in `/communityCodes` or has `active: false` -> `PERMISSION_DENIED`.
6. **Shadow Ghost Field Injection**: User creates `/members/{uid}` or updates `/messages/{id}` with an extra undeclared field `shadowRole: "superadmin"` -> `PERMISSION_DENIED`.
7. **Invite Code Snooping by Unverified Member**: Unverified member tries `get` on `/community/invite` or `list` on `/communityCodes` -> `PERMISSION_DENIED`.
8. **Cross-User PII Leak**: Member A tries `get` on `/members/memberB/private/info` -> `PERMISSION_DENIED`.
9. **Spoofed Message Sender / Verified Badge**: Unverified Member A tries to create `/messages/m1` with `senderId: "otherUid"` or `senderVerified: true` -> `PERMISSION_DENIED`.
10. **Muted Member Chat Bypass**: Muted member (`isMuted: true`) tries to create or update a message in `/messages` -> `PERMISSION_DENIED`.
11. **Unauthorized Name Change Bypass**: Member without `nameChangeApproved == true` tries to change `fullName` on `/members/{uid}` -> `PERMISSION_DENIED`.
12. **Terminal Name/Unban Request Tampering & Timestamp Forgery**: Member tries to update their own `nameRequests/{id}` or `unbanRequests/{id}` to `status: 'accepted'`, or banned user tries to delete their own `/bannedUsers/{uid}` doc or forge `screenshots` -> `PERMISSION_DENIED`.
13. **Arbitrary/Oversized Avatar URL or Monotonic Read Receipt Regression**: Member tries to inject an external `http://` tracking URL into `avatarUrl` or lower their `lastReadAtMs` / alter another member's `lastReadAtMs` -> `PERMISSION_DENIED`.
