# Security Specification & Threat Model for Kadi POS Firestore Sync

## 1. Data Invariants
- `/kadi_pos/{docId}` accepts isolated merchant workspaces (`store_<uid>`) or the legacy shared workspace (`store`); arbitrary doc IDs in `/kadi_pos/{docId}` are rejected (`isValidStoreDocId(docId)`), and creating `store_<otherUid>` is denied (`docId == 'store' || docId == ('store_' + request.auth.uid)`).
- A store sync document MUST belong to a verified Google-authenticated `ownerUid` / `ownerEmail`, optionally authorizing bounded `allowedEmails` (max 20 entries).
- Client writes MUST match exact allowed keys (`hasAll` + `hasOnly`), enforce bounded list sizes (`products <= 2500`, `sales <= 600`, `customers <= 1000`, `creditTransactions <= 1000`, `categories <= 200`, `expenses <= 400`, `supplierInvoices <= 300`, `suppliers <= 200`, `allowedEmails <= 20`, `devices <= 50`), enforce `serverSyncedAt == request.time`, and keep `ownerUid`/`ownerEmail` immutable after creation.
- Optional ledger lists (`customers`, `creditTransactions`, `categories`, `expenses`, `supplierInvoices`, `suppliers`) must have `map` elements when non-empty and are strictly bounded to prevent 1MB document bloat or abuse.
- Unauthenticated users cannot read or write `/kadi_pos/{docId}`.

## 2. Dirty Dozen Payloads (All Must Return PERMISSION_DENIED)
1. Unauthenticated read or write on `/kadi_pos/store` or `/kadi_pos/store_<uid>`.
2. Unverified email account (`email_verified == false`) attempting create/update/read.
3. Non-owner UID not in `allowedEmails` attempting to read or update `/kadi_pos/{docId}`.
4. Spoofing `ownerUid` or creating `store_<victimUid>` by another user.
5. Modifying `ownerUid` or `ownerEmail` on update.
6. Shadow / ghost field injection (`{ ..., isAdmin: true }`) on create or update.
7. Invalid document ID injection (`/kadi_pos/evil_doc` or 1.5KB ID string).
8. Oversized string in `updatedBy` (`> 160` chars).
9. Wrong data type for `products`, `sales`, `cash`, or `lastUpdated` (e.g., string instead of list/number).
10. Client-forged `serverSyncedAt` not equal to `request.time`.
11. Non-owner in `allowedEmails` attempting to modify `allowedEmails` to add external attackers.
12. Exceeding `allowedEmails` cap (`> 20` emails) or non-string element at `allowedEmails[0]`.

## 3. Invoice Drive Archive (`/kadi_pos_invoice_files/{fileId}`) Invariants & Threat Checks
- Every record in `/kadi_pos_invoice_files/{fileId}` MUST belong to a verified Google user (`request.auth.token.email_verified == true`) with `ownerUid == request.auth.uid` and `ownerEmail == request.auth.token.email`.
- List queries MUST be scoped by `existing().ownerUid == request.auth.uid` (no blanket `isSignedIn()` reads).
- Document IDs MUST satisfy `isValidId(fileId)` (`^[a-zA-Z0-9_\-]+$`, max 128 chars).
- On `create`: required keys (`driveFileId`, `fileName`, `mimeType`, `invoiceNumber`, `vendorName`, `ownerUid`, `ownerEmail`, `createdAt`, `updatedAt`) and strict `hasOnly` allowlist are enforced; `createdAt == request.time && updatedAt == request.time`.
- On `update`: `ownerUid`, `ownerEmail`, `driveFileId`, `driveFolderId`, `fileName`, `mimeType`, `fileSize`, `webViewLink`, and `createdAt` are immutable; only metadata fields (`invoiceNumber`, `vendorName`, `vendorIce`, `invoiceDate`, `totalAmount`, `notes`, `updatedAt`) may change, with `updatedAt == request.time`.
- On `delete`: only the verified owner (`existing().ownerUid == request.auth.uid`) may delete their invoice file metadata record.
- Adversarial payloads rejected (`PERMISSION_DENIED`): unauthenticated read/write, unverified email, spoofing `ownerUid`, reading/updating/deleting another user's `fileId`, injecting ghost fields (`isAdmin: true`), oversized `vendorName` (`> 160` chars) or `notes` (`> 500` chars), mutating `driveFileId` or `createdAt` on update, or forging `createdAt`/`updatedAt` != `request.time`.

## 4. Invoice Scans (`/invoice_scans/{scanId}`) Invariants & Threat Checks
- Every document in `/invoice_scans/{scanId}` MUST belong to a verified Google-authenticated user (`request.auth.token.email_verified == true`) with `userId == request.auth.uid` and `userEmail == request.auth.token.email`.
- Document IDs MUST satisfy `isValidId(scanId)` (`^[a-zA-Z0-9_\-]+$`, 1–128 chars) on single-document operations (`get`, `create`, `update`, `delete`).
- `allow list` MUST explicitly enforce `existing().userId == request.auth.uid` with zero blanket reads or `get()` calls.
- On `create`: required fields (`driveFileId`, `fileName`, `mimeType`, `invoiceNumber`, `vendorName`, `date`, `userId`, `userEmail`, `createdAt`, `updatedAt`) and strict `hasOnly` allowlist are enforced; `createdAt == request.time && updatedAt == request.time`.
- On `update`: `userId`, `userEmail`, `driveFileId`, `driveFolderId`, `fileName`, `mimeType`, `fileSize`, `webViewLink`, and `createdAt` are immutable; only form metadata (`invoiceNumber`, `vendorName`, `date`, `vendorIce`, `totalAmount`, `notes`, `updatedAt`) may be updated, with `updatedAt == request.time`.
- On `delete`: only the verified owner (`existing().userId == request.auth.uid`) may delete their invoice scan record.
- Adversarial payloads rejected (`PERMISSION_DENIED`): unauthenticated read/write, unverified email, spoofing `userId` or `userEmail`, querying or reading another user's `scanId`, ghost field injection (`{ ..., role: 'admin' }`), oversized `date` (`> 32` chars) or `vendorName` (`> 160` chars), mutating `driveFileId` or `userId` on update, or forging timestamps != `request.time`.

## 5. Extended Store Sync Fields, Staff RBAC/PIN Hashes & Monthly Archives (`/kadi_pos/{docId}/archives/{archiveId}`)
- `kadi_pos/{docId}` supports bounded operational sync fields (`shopEarRequests <= 200`, `stockMovements <= 250`, `heldTickets <= 40`) plus owner-only configuration fields (`settings`, `staffUsers <= 30`, `securityConfig`, `allowedEmails <= 20`).
- Non-owner staff operators (`isStoreOperator`) can update operational collections (`products`, `sales`, `cash`, `customers`, `creditTransactions`, `categories`, `expenses`, `supplierInvoices`, `suppliers`, `remiseBox`, `shopEarRequests`, `stockMovements`, `heldTickets`, `devices`, `lastUpdated`, `updatedBy`, `serverSyncedAt`) but are strictly blocked from modifying `allowedEmails`, `settings`, `staffUsers`, or `securityConfig`.
- Staff PINs synced in `staffUsers` and `securityConfig` (`mahalPinHash`, `managerPinHash`) use salted SHA-256 / deterministic cryptographic digests rather than plaintext strings.
- `/kadi_pos/{docId}/archives/{archiveId}` stores monthly archive snapshots (`monthKey` matching `YYYY-MM`, `sales <= 1500`, `expenses <= 600`, `supplierInvoices <= 500`, `shifts <= 150`).
- Single-doc reads (`get`) on `/archives/{archiveId}` require the Master Gate (`isStoreOperator(storeParent(docId))`); `list` is strictly scoped by `existing().ownerUid == request.auth.uid`; writes (`create`, `update`, `delete`) require `isStoreOwner(storeParent(docId))` with immutable `ownerUid` and `archivedAt == request.time` / `updatedAt == request.time`.

## 6. Public Storefront Catalog (`/public_catalog/{catalogId}`) Invariants & Threat Checks
- `/public_catalog/{catalogId}` stores ONLY public storefront showcase fields (`storeName`, `storeAddress`, `storePhone`, `currency`, `categories <= 200`, `products <= 2500`, `isPublished`, `sourceDocId`, `sourceLastUpdated`, `ownerUid`, `createdAt`, `updatedAt`) with zero customer PII, sales, cash, cost prices, or staff credentials.
- Public visitors may read (`get` / `list`) ONLY documents where `isPublished == true`; unpublished drafts are readable exclusively by the verified owner (`existing().ownerUid == request.auth.uid`).
- All writes (`create`, `update`, `delete`) require a verified Google account (`request.auth.token.email_verified == true`), `isValidId(catalogId)`, strict `hasAll` + `hasOnly` validation (`isValidPublicCatalog`), immutable `ownerUid` and `createdAt`, and server timestamp verification (`request.time`).
- Adversarial payloads rejected (`PERMISSION_DENIED`): unauthenticated write, spoofing `ownerUid`, updating another merchant's catalog, ghost field injection (`isAdmin: true`), oversized product/category arrays, or querying unpublished catalogs as an unauthenticated visitor.

## 7. Primary Product Subcollection (`/kadi_pos/{docId}/products/{productId}`) Invariants & Threat Checks
- `/kadi_pos/{docId}/products/{productId}` serves as the authoritative cloud store for individual product cards (`id`, `name`, `nameEn`, `sku`, `barcode`, `categoryId`, `price`, `costPrice`, `stock`, `lowStockThreshold`, `unitType`, `image <= 260000`, `color`, `expiryDate`, `batches <= 100`, `variants <= 50`, `branchStocks <= 30`, `ownerUid`, `updatedAt`, `createdAt`, `updatedAtServer`).
- Every document MUST verify parent existence (`exists(/databases/$(database)/documents/kadi_pos/$(docId))`) and Master Gate operator membership (`isStoreOperator(storeParent(docId))`) for single-doc `get` and writes (`create`, `update`, `delete`).
- `allow list` verifies `isVerifiedUser()` and `existing().ownerUid == request.auth.uid` (or parent store operator status with verified email), never allowing blanket public or cross-tenant reads.
- `id == productId` and `ownerUid == storeParent(docId).ownerUid` are enforced on `create`; `id`, `ownerUid`, and `createdAt` are immutable on `update`; `updatedAtServer == request.time` is enforced on every write; strict `hasAll` + `hasOnly` and string `.size()` bounds reject ghost fields or oversized payloads.
- Adversarial payloads rejected (`PERMISSION_DENIED`): unauthenticated read/write, unverified email, invalid `productId`, writing under a non-existent or unauthorized store `docId`, mutating `id`/`ownerUid`/`createdAt`, injecting ghost fields (`isAdmin: true`), negative `price`/`costPrice`/`stock`, oversized `name` (> 200) or `image` (> 260KB), or forged `updatedAtServer != request.time`.

