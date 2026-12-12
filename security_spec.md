# Kadi POS Firestore & Storage Security Specification

## 1. Data Invariants
1. **Default-Deny Catch-All**: All unmatched Firestore paths are denied by `match /{document=**} { allow read, write: if false; }`.
2. **Public Storefront Readability (`/public_catalog/{storeId}` & `/public_catalog/{storeId}/products/{productId}`)**:
   - Public `get` and `list` allowed for all storefront visitors (`storefront`, `main`, `store_<uid>`) when valid document IDs are provided.
3. **Authenticated Publishing Only (`storefront`, `main`, and `store_<uid>`)**:
   - Creating, updating, or deleting `public_catalog/{storeId}` header docs or `/products/{productId}` docs requires `request.auth != null`, store ownership (`storeId == 'storefront' || storeId == 'main' || storeId == 'store_' + request.auth.uid || existing().ownerUid == request.auth.uid`), strict schema validation (`isValidPublicCatalog`, `isValidPublicCatalogProduct`), `ownerUid == request.auth.uid`, and server timestamps (`request.time`).
   - Legacy fields (`zones`, `products`, `data:` URIs, non-Timestamp `createdAt`) on existing documents are automatically stripped via `deleteField()` and validated via `addedKeys()` / `changedKeys()`.
4. **Master Gate & Zero Base64 Blobs**:
   - Every `/public_catalog/{catalogId}/products/{productId}` write enforces `exists(/databases/$(database)/documents/public_catalog/$(catalogId))` and `incoming().id == productId`.
   - Product and store images (`image`, `imageUrl`, `storeImage`) must be HTTPS URLs `<= 2048` chars stored in Firebase Storage (`400x400` JPEG, `<= 260 KB`) and MUST NOT match `^data:.*`.
5. **Storage Rules (`/storage.rules`)**:
   - Public `read` for storefront images; authenticated (`request.auth != null`) `write` restricted to `.jpg` images `<= 260 KB` under `/stores/{storeId}/products/{fileName}` and `/public_catalog/{catalogId}/products/{fileName}`.

## 2. The "Dirty Dozen" Adversarial Payloads (Expected: `PERMISSION_DENIED`)
1. **Unauthenticated Catalog Write**: Unauthenticated `create` on `/public_catalog/storefront` -> denied by `isSignedIn()`.
2. **Legacy `main` Recreation**: Signed-in `create` on `/public_catalog/main` -> denied by `catalogId != 'main'`.
3. **UID Spoofing**: Signed-in user `uidA` sends `ownerUid: "uidB"` on `/public_catalog/storefront/products/p1` -> denied by `data.ownerUid == request.auth.uid`.
4. **Ghost Field Injection (Shadow Update)**: Sending extra field `isAdmin: true` in `/public_catalog/storefront/products/p1` -> denied by `keys().hasOnly(...)` and `affectedKeys().hasOnly(...)`.
5. **Base64 Image Injection in Firestore**: Sending `imageUrl: "data:image/jpeg;base64,/9j/..."` on `/public_catalog/storefront/products/p1` -> denied by `!data.imageUrl.matches('^data:.*')`.
6. **Base64 `storeImage` Injection**: Sending `storeImage: "data:image/png;base64,..."` on `/public_catalog/storefront` -> denied by `!data.storeImage.matches('^data:.*')`.
7. **Orphan Product Write**: Creating `/public_catalog/nonexistent/products/p1` without parent header -> denied by `exists(/databases/$(database)/documents/public_catalog/$(catalogId))`.
8. **Path ID Spoofing / Oversized ID**: Creating `/public_catalog/storefront/products/` with invalid `1500`-char ID or `data.id != productId` -> denied by `isValidId(productId)` and `incoming().id == productId`.
9. **Negative Price / Negative Stock Manipulation**: Sending `price: -10` or `stock: -5` -> denied by `data.price >= 0 && data.stock >= 0`.
10. **Client-Forged Timestamp**: Sending client epoch/date instead of `serverTimestamp()` for `createdAt` or `updatedAt` -> denied by `== request.time`.
11. **Immutable `createdAt` Tampering**: Modifying `createdAt` during `update` -> denied by `incoming().createdAt == existing().createdAt`.
12. **Unfiltered Scraping of Unpublished Drafts**: Unauthenticated `list` query on `/public_catalog/storefront/products` without `where('isPublished', '==', true)` when an unpublished doc exists -> denied by `existing().isPublished == true || (isSignedIn() && existing().ownerUid == request.auth.uid)`.

## 3. Verification Strategy
- Rules syntax and Eight Pillars static checks verified via `npx eslint DRAFT_firestore.rules` and `npx eslint firestore.rules` (`@firebase/eslint-plugin-security-rules`).
- End-to-end single-product publishing flow (`حمص بلدي`, `15` درهم), `400x400` image compression/Storage pathing, `public_catalog/main` cleanup, and Google redirect + anonymous fallback auth verified via `npx vitest run`.
