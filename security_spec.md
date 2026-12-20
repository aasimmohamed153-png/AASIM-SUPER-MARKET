# Security Specification — AASIM SUPER MARKET

## 1. Data Invariants
1. **Default Deny**: No collection is accessible unless explicitly matched.
2. **RBAC Isolation**: Admin privilege requires either `/admins/{uid}` existence or verified email `aasim.mohamed153@gmail.com` (`email_verified == true`). Client profile documents cannot grant admin rights.
3. **PII Isolation**: `/users/{userId}`, `/users/{userId}/addresses/{addressId}`, `/orders/{orderId}`, and `/newsletter/{subId}` restrict reads strictly to the document owner or verified admin.
4. **Master Gate on Subcollections**: `/orders/{orderId}/items/{itemId}` checks the parent `/orders/{orderId}` ownership before permitting reads or creates.
5. **Terminal State Locking**: Once an order reaches `delivered` or `cancelled`, non-admin users cannot alter it.
6. **Temporal Integrity**: `createdAt` and `updatedAt` fields must strictly equal `request.time`.
7. **ID Poisoning & Shadow Fields**: Every single-doc path variable is validated with `isValidId()` (`^[a-zA-Z0-9_\-]+$`, max 128 chars), and every write uses `isValid[Entity]()` with `keys().hasAll(...) && keys().hasOnly(...)`.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Shadow Admin Claim**: User creates `/users/u1` with extra key `isAdmin: true`.
2. **Unverified Admin Email Spoof**: Token has `email: "aasim.mohamed153@gmail.com"`, `email_verified: false` reading `/orders`.
3. **Cross-User Order Read**: Authenticated user `u2` reads `/orders/order_of_u1`.
4. **Cross-User Order List**: Authenticated user `u2` queries `/orders` without `where('userId', '==', 'u2')`.
5. **Fake Paid Status**: Customer creates `/orders/o1` with `paymentStatus: "paid"` on COD or bypassing verification.
6. **Orphan Order Item**: User `u2` creates `/orders/order_of_u1/items/i1`.
7. **Timestamp Forgery**: User creates `/orders/o1` with client-backdated `createdAt`.
8. **ID Poisoning**: Write to `/products/` with 1KB junk document ID.
9. **Catalog Tampering**: Non-admin writes price `0` to `/products/p1`.
10. **PII Scraping**: Signed-in non-admin lists `/users` or `/newsletter`.
11. **Review Impersonation**: User `u1` creates `/reviews/r1` with `authorId: "u2"`.
12. **Terminal State Mutation**: Non-admin updates an order whose status is `delivered`.
