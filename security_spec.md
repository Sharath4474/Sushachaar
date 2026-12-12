# Sushachaar Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Identity Integrity**: Users can only create and manage `/users/{uid}` and `/users/{uid}/private/info` documents where `uid == request.auth.uid` and `request.auth.token.email_verified == true`. Users cannot self-assign `admin` role in `/users/{uid}` or `/admins/{uid}`.
2. **PII Isolation**: User emails, phone numbers, dietary/accessibility profiles, and student guide college emails/phones are isolated in owner+admin-only `/users/{uid}/private/info` and `/guideProfiles/{guideId}/private/contact` subcollections.
3. **Guide Verification Integrity**: A newly created `/guideProfiles/{guideId}` MUST start at `verificationLevel == 1`, `verificationBadge == 'basic'`, `completedTripsCount == 0`, `avgRating == 0`. Only `isAdmin()` can elevate verification tier or approve/reject `/verificationRequests/{requestId}`.
4. **Trip & Booking Ownership**: `/trips/{tripId}` is strictly owned by `travelerUid`. `/bookings/{bookingId}` can only be read by `travelerUid`, `guideOwnerUid`, or `isAdmin()`, and reaches terminal lock on `completed`, `cancelled`, or `declined`.
5. **Verified Review Integrity**: `/reviews/{reviewId}` can ONLY be created if the referenced `/bookings/{bookingId}` exists, has `status == 'completed'`, and the caller is a party (`travelerUid` or `guideOwnerUid`) to that booking.
6. **Temporal Integrity & Bounded Payloads**: All `createdAt`, `updatedAt`, and `submittedAt` timestamps must match `request.time`. All strings and arrays have strict `.size()` bounds.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Self-Admin Privilege Escalation (`/users/{uid}`)**: `{ uid, fullName: "Attacker", role: "admin", ... }` -> **PERMISSION_DENIED** (`role in ['traveler', 'guide']`).
2. **Shadow Field Injection on Guide Profile (`/guideProfiles/{guideId}`)**: `{ ..., isAdminVerified: true }` -> **PERMISSION_DENIED** (`keys().hasOnly(...)` blocks ghost fields).
3. **Self-Promotion to Trusted Tier (`/guideProfiles/{guideId}` update)**: `{ ..., verificationLevel: 3, verificationBadge: 'trusted' }` -> **PERMISSION_DENIED** (`affectedKeys().hasOnly(...)` + immutable check).
4. **Unverified Email Spoofing (Admin Email with `email_verified: false`)**: Read `/verificationRequests` -> **PERMISSION_DENIED** (`email_verified == true` required).
5. **PII Blanket Read on `/users/{otherUid}/private/info`**: Non-owner `get` -> **PERMISSION_DENIED**.
6. **ID Poisoning (2KB junk document ID on `/trips/{junkId}`)**: `create` -> **PERMISSION_DENIED** (`isValidId` rejects `size() > 128` and invalid chars).
7. **Timestamp Forgery (`/bookings/{id}` create)**: `{ ..., createdAt: "2020-01-01T00:00:00Z" }` -> **PERMISSION_DENIED** (`incoming().createdAt == request.time`).
8. **Orphan Review Without Completed Booking (`/reviews/{id}`)**: `{ bookingId: "non-existent", ... }` or `status == 'pending'` -> **PERMISSION_DENIED** (`exists` & `status == 'completed'` gate).
9. **Post-Terminal Booking Reopening (`/bookings/{id}` update)**: Changing `status: 'completed'` back to `'pending'` -> **PERMISSION_DENIED** (terminal lock).
10. **Non-Admin Approving Verification Request (`/verificationRequests/{id}` update)**: Guide updating own request to `status: 'approved'` -> **PERMISSION_DENIED** (`allow update: if isAdmin()`).
11. **Unscoped List Query on Private Bookings (`/bookings`)**: Unauthenticated or mismatched `list` without `travelerUid`/`guideOwnerUid` scope -> **PERMISSION_DENIED** (`allow list` inspects `resource.data`).
12. **Array Exhaustion Attack (`/trips/{id}`)**: Sending `days` array with 50 items or 10KB strings -> **PERMISSION_DENIED** (`days.size() <= 7` and string `.size()` checks).
