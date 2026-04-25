# Lumina AI - Security Specification

## 1. Data Invariants
- A user can only read and write their own profile (except for credits, which are system-protected).
- A generation record must always have a `userId` matching the creator's UID.
- Public gallery items (if implemented) can be read by anyone, but only owned by the creator.
- Credits can only be deducted by the user (or system), never increased by the user.

## 2. Dirty Dozen Payloads (Target: DENY)
1. User A trying to read User B's profile.
2. User A trying to update the `credits` field in their own profile via the client SDK.
3. User A creating a `Generation` with `userId` set to User B.
4. User A trying to delete User B's `Generation` record.
5. User A trying to inject a 1MB string into the `prompt` field.
6. User A trying to update the `imageUrl` of an existing `Generation`.
7. User A trying to set their `subscriptionLevel` to "enterprise" manually.
8. Anonymous user attempting to create a `Generation`.
9. User A trying to batch-create 1000 `Generation` records in one second.
10. Spoofed auth token with `email_verified: false` accessing the dashboard.
11. User A trying to read the `private_billing_history` of User B.
12. User A trying to change the `createdAt` timestamp of a document.

## 3. Rules Strategy
- **Users**: Restricted to `auth.uid == userId`. Credits are immutable once created (only server can change them effectively by validation or admin logic).
- **Generations**: Creation allowed if `uid` matches; `list` limited to `uid` filter.
- **Validation**: Strict size and type checks on prompts and URLs.
