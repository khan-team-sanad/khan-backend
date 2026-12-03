# Khan backend: missing scenarios implemented

Reference: `نهائي - منصة Khan.pdf` (requirements C1–C102, dated 2 Dec 2026).

This document lists everything added or changed to bring the backend in line with the spec.
Every item cites the spec decision it implements.

Verification done:
- `tsc --noEmit` passes with no errors (before the change it failed in the technician module).
- `nest build` passes.
- `oxlint` on the changed folders reports nothing new.
- A Nest dependency-injection check (`Test.createTestingModule({ imports: [AppModule] }).compile()`) passes for the whole app.
- The money helpers were checked against the spec's examples: 27 → 25 and 252 → 250. A late return of 15 minutes costs 0, 16 minutes is charged as 1 hour, and 2h30 is charged as 3 hours.

No end-to-end HTTP tests were run against a database.

---

## 1. What you need to do before running

1. **Apply the migration** `prisma/migrations/20261203130000_spec_alignment/migration.sql`:
   ```bash
   npx prisma migrate deploy   # or: npx prisma migrate dev
   ```
   It adds `TOOL_UNAVAILABLE` to the `CancelReason` enum and drops `Tool.availableUnits`.
   The Prisma client is already regenerated.
2. **Update your `.env`** (see `.env.example`):
   | Variable | Value | Spec |
   |---|---|---|
   | `CART_HOLD_MINUTES` | `5` (was 10) | C102 |
   | `TECHNICIAN_REQUEST_DELAY_MINUTES` | `30` | C100 |
   | `LATE_GRACE_MINUTES` | `15` | C31 |
   | `TECHNICAL_CONSULTATION_PHONE` | approved technician phone | C7 |
3. **Frontend changes**: see section 4 (Breaking changes).

---

## 2. Scenarios that were missing and are now implemented

### 2.1 Admin booking operations: handover, return, cancel (spec 4.1 steps 5–6)

Before: none of these endpoints were reachable. `BookingAdminController` was not registered in any module. `src/admin/bookings/` had two more services with no controller, and they disagreed with each other.

Now there is one implementation, `src/booking/booking-admin.service.ts` and `booking-admin.controller.ts`. It is registered in `BookingModule` and mounted at **`/admin/bookings`** (JWT + ADMIN role). The duplicate `src/admin/bookings/` folder was removed.

| Method | Route | What it does | Spec |
|---|---|---|---|
| GET | `/admin/bookings` | List with filters: `status`, `deliveryMethod`, `search`, `from`/`to`, **`overdue=true`**, **`endingWithinMinutes=N`**. Each row has `isOverdue` and `noShowCount` | C29, C42 |
| GET | `/admin/bookings/:id` | Details, including payments, inspections, copy owner, technician, `amountDueAtHandover` (rounded per movement), `isOverdue`, `noShowCount` | C84 |
| PATCH | `/admin/bookings/:id/driver` | Driver name and phone as plain text (booking must be CONFIRMED or ACTIVE and include delivery or collection) | C58 |
| PATCH | `/admin/bookings/:id/items/:itemId/unit` | Swap the planned copy before handover (same tool, free, company copy for package lines) | C101, C12 |
| POST | `/admin/bookings/:id/handover` | Multipart `items` (JSON) + `images` (one photo per line). Optional inline swap per line. Starts the clock, records the cash, creates owner earnings | C3, C69, C76, C99, C84 |
| POST | `/admin/bookings/:id/items/:itemId/return` | **Per-copy** return. Multipart `damageLevel`, `notes?`, `actualReturnTime?` (COLLECTION only) + `image` | C69, C83, C98, C30–C36, C53 |
| POST | `/admin/bookings/:id/items/:itemId/lost` | **New.** Marks a copy that will never come back (lost or stolen). `notes` required, photo optional | C25, C26, C63 |
| PATCH | `/admin/bookings/:id/no-show` | Cancels with reason `NO_SHOW` | C37, C40 |
| PATCH | `/admin/bookings/:id/cancel` | Admin cancel with `CUSTOMER_REQUEST`, `TOOL_UNAVAILABLE` or `DELIVERY_NOT_POSSIBLE` | C40, C41, C45, C100 |

Rules applied:

- **Handover**:
  - Only within business hours, and only for a `CONFIRMED` booking.
  - Every line must be listed once, with one photo per line.
  - Sets `startTime = now` and `endTime = start + duration` (a day is 24 hours).
  - Owner earnings are created after the swaps, so the earning goes to the copy actually handed over.
  - Payment rows recorded: `RENT`, `DEPOSIT`, `PROTECTION_FEE`, `DELIVERY_FEE`, `COLLECTION_FEE`, and `TECHNICIAN_FEE` (only if the technician request is OPEN or ACCEPTED).
- **Return (one copy at a time)**:
  - The return time must fall within business hours. For COLLECTION, this is the driver's reported pickup time (C53), not the moment the admin types it.
  - The late fee uses the env grace period. After the grace period, every started hour from `endTime` counts, at `dailyPrice / 24`. It is collected as its own `LATE_FEE` row and never taken from the deposit (C36).
  - The deposit is kept if damage is `MAJOR`, or `MINOR` without protection. Otherwise it is refunded in full (C13, C23).
  - Each refund is capped by the deposit still held, because every payment row is rounded on its own.
  - **The copy always goes back to `AVAILABLE` (C83, C98).** The removed duplicate moved `MAJOR` copies to `MAINTENANCE` automatically, which broke C83.
  - The booking becomes `RETURNED` when its last copy is closed.
- **Lost or stolen copy**:
  - The line is closed with `damageLevel = MAJOR` and no refund, because the deposit is the maximum liability (C25).
  - There is no late fee. The copy becomes `LOST`.
  - The inspection keeps the evidence (`returnNotes = "LOST: ..."` and an optional photo).
  - The booking can now be closed even if a copy never comes back.
- **Cancel or no-show**:
  - Only before handover.
  - Copies go back to `AVAILABLE` immediately.
  - The technician request is cancelled in the same transaction (C42).
  - `DELIVERY_NOT_POSSIBLE` is only accepted for delivery bookings.

### 2.2 Technician flow (spec 4.2, C1, C18, C42, C64, C68, C87, C89, C90, C100)

Before: the module was the Nest scaffold, wasn't imported in `AppModule`, and imported DTO files that don't exist (the project didn't type-check).

Now:

**Customer side (cart and confirm)**
- `GET /bookings/cart` → `summary.technician = { fee, available, unsupportedTools }`. This is shown before confirm (C87).
- `POST /bookings/confirm` accepts **`withTechnician: true`**:
  - The fee is the sum of `Tool.technicianFee`, **counted once per distinct tool** (a tool in a package and as a single line counts once).
  - If any tool has no technician fee, the request is rejected and the tools are listed.
  - A `TechnicianAssignment` is created (OPEN) with a snapshot of the fee and of `TECHNICIAN_COMMISSION_PERCENT`.
- Customer booking details now include `technicianAssignment` (status, fee, and the technician's name and phone once someone accepts).

**Technician side**: `/technician-requests` (JWT + TECHNICIAN role)

| Method | Route | What it does |
|---|---|---|
| GET | `/technician-requests/open` | Open requests only once `createdAt + 30 min ≤ now`, filtered in the query, with no scheduler (C100). Booking must be CONFIRMED or ACTIVE. No notifications; technicians refresh this list (C89) |
| PATCH | `/technician-requests/:id/accept` | **Atomic first-come accept** (one conditional `updateMany`). A second technician gets 409. A technician can't accept a request on his own booking (C1, C68) |
| PATCH | `/technician-requests/:id/complete` | ACCEPTED → COMPLETED (booking must be ACTIVE or RETURNED) |
| GET | `/technician-requests/my`, `/my/:id`, `/my/summary`, `/my/payouts` | His jobs, earnings owed and paid, and the cash he received |

There is deliberately **no cancel endpoint** for technicians (C18). Every response includes `technicianShare = fee × commission`.

**Admin side**: `/admin/technician-assignments`

| Method | Route | What it does |
|---|---|---|
| GET | `/admin/technician-assignments` | List, filtered by `status` or `technicianId` |
| GET | `/admin/technician-assignments/balances` | Completed, unpaid amounts per technician |
| GET | `/admin/technician-assignments/:id` | Details |
| POST | `/admin/technician-assignments/pay` | Pays a technician: sets `paidAt` and records one `TECHNICIAN_PAYOUT` row. The update is conditional, so the same jobs can't be paid twice |
| PATCH | `/admin/technician-assignments/:id/reopen` | A technician who accepted and never showed up (C90): after the admin bans him, the request goes back to OPEN for another technician |

### 2.3 Owner payouts (C59–C63)

- New `AdminOwnerEarningController` at `/admin/owner-earnings`:
  - `GET /` lists earnings
  - `GET /balances` shows who is owed what
  - `POST /pay` pays an owner (earnings → PAID plus one `OWNER_PAYOUT` row)
- `OwnerEarningModule` imports `PaymentModule` and exports its service, so the handover flow can create earnings.

### 2.4 Customer cancel now closes the technician request (C42)

`BookingService.cancelBooking` cancels the OPEN or ACCEPTED technician request in the same transaction. Booking details now also return `selfCancelDeadline` (confirmation time + 30 minutes).

### 2.5 Confirm re-checks the cart (C14, C82, C95)

`CartService.secureCart` (replaces `secureCartUnits`) runs inside the confirm transaction:
- **Deactivated tool** → the line is removed from the cart (C82).
- **Copy taken** (no longer `AVAILABLE`, or held by another active cart) → swapped for a free copy of the same tool. Package lines only take company copies.
- **A package that lost a tool or a company copy** → the package is **split into single tools at their normal prices** (C14). Former package lines may then use any copy.
- If the cart changed, the changes are saved, the hold is renewed, and the endpoint returns **409**: `{ message, removedTools, splitPackages, cart }`. The customer reviews the cart and confirms again. No booking is created until the cart is clean.

### 2.6 Manual copy status (C83, C98)

New `PATCH /admin/tool-units/:id/status` with `{ status: AVAILABLE | MAINTENANCE | LOST }`. It's refused while the copy is `RENTED`, because `RENTED` is only set and cleared by the booking flow. `GET /admin/tool-units?toolId=` now filters by tool.

### 2.7 Technical consultation phone (C7)

`GET /tools/:id` now returns `consultationPhone` from `TECHNICAL_CONSULTATION_PHONE`.

---

## 3. Rules corrected to match the spec

| Rule | Before | Now | Spec |
|---|---|---|---|
| Cash rounding | Nearest **10**, applied to line prices, protection, delivery fees and the cart summary | Nearest **5** (`roundCash`), applied **only to each `Payment` row on its own**. Booking lines keep exact values | C32, C33, C84 |
| Business hours | Confirming a booking was blocked outside 07:00–22:00, and the return had no check | Confirm is allowed at any time. Handover is checked at the current time; a return is checked at its actual return time | C81, C94 |
| Cart hold | Default 10 minutes | Default 5 minutes | C102 |
| Late grace period | Hard-coded 15 in code. `GRACE_PERIOD_MINUTES` setting existed but was unused | From env `LATE_GRACE_MINUTES` | C31 |
| Unused settings | `GRACE_PERIOD_MINUTES` and `MINOR_DAMAGE_PERCENT` seeded | Removed from `SettingKey`; the seed deletes them | C23, C31 |
| Settings validation | Only `value ≥ 0` | Percent settings must be 0–100. `PRICE_PER_KM` and `MINIMUM_DELIVERY_FEE` must be multiples of 5 | C47, C64, C66 |
| Quantity on Tool | `Tool.availableUnits` stored and drifted when copies changed status | Dropped. Counts always come from `ToolUnit` (create-tool DTO no longer has `availableUnits`) | C74 |
| Cancel reasons | No `TOOL_UNAVAILABLE`. Admin could only cancel with `DELIVERY_NOT_POSSIBLE` | `TOOL_UNAVAILABLE` added. Admin can cancel with `CUSTOMER_REQUEST`, `TOOL_UNAVAILABLE` or `DELIVERY_NOT_POSSIBLE` | C40, C41, C100 |
| Auth on `/payments` and `/owner-earnings` | `@Roles` without `JwtAuthGuard`. `RolesGuard` crashed on `user.role` (500 error) | Guards added. `RolesGuard` denies the request when there is no user | — |

---

## 4. Breaking changes for the frontend

1. Admin booking routes are now **`/admin/bookings/...`** (the unreachable `/bookings/admin/...` is gone).
2. Handover is **`POST /admin/bookings/:id/handover`**.
3. Return is **per copy**: `POST /admin/bookings/:id/items/:itemId/return`, with one `image` per call.
4. `POST /admin/tools` no longer accepts `availableUnits`. Send the `units` array only.
5. `POST /bookings/confirm` can return **409** with `{ removedTools, splitPackages, cart }` when the cart changed. It accepts the new `withTechnician` flag.
6. Cart summary amounts: `perHour` and `perDay` are exact rates. `depositTotal` and `deliveryTotal` are rounded to 5, the same way their payment rows will be.

---

## 5. Already satisfied, no change needed

- **C68, owner can't book his own tool**: only the `CUSTOMER` role can use the cart, so owners and technicians can't create bookings at all.
- C86 QR card, C82 tool activate/deactivate toggle, C102 cart hold without an `IN_CART` copy status, and the C95 availability calculation were already correct.
- Banning (C42, C90) uses the existing `PATCH /admin/users/:id/block`, which also revokes the user's sessions.

---

## 6. Still open in the spec (section 6), not implemented

- **`UNFULFILLED` technician request (C17, C97)**: the spec hasn't defined it yet. Today the admin handles it with `reopen` plus a ban.
- **Copy selection priority**: the code picks the lowest code first, which matches the spec's proposal.
- **5-minute timer**: it runs from the first item and isn't reset by later additions. It is renewed only when confirm changes the cart.
- **Pickup points (C44)**: a single store location from env, pending the client's decision.
- **Technician fee when nobody accepts**: it is collected at handover as long as the request is OPEN or ACCEPTED. Refunding it if no technician ever comes isn't specified.

---

## 7. Files

**Added**
- `prisma/migrations/20261203130000_spec_alignment/migration.sql`
- `src/booking/dto/request/admin/swap-unit.dto.ts`
- `src/owner-earning/admin-owner-earning.controller.ts`
- `src/technician-assignment/admin-technician-assignment.controller.ts`
- `src/technician-assignment/dto/filter-technician-requests.dto.ts`
- `src/technician-assignment/dto/pay-technician.dto.ts`

**Rewritten**
- `src/booking/booking-admin.service.ts`, `booking-admin.controller.ts`, `booking.pricing.ts`, `booking-config.service.ts`, `booking.module.ts`
- `src/booking/dto/request/admin/filter-bookings-admin.dto.ts`, `return-booking.dto.ts`, `admin-cancel-booking.dto.ts`
- `src/booking/dto/request/customer/confirm-booking.dto.ts`
- `src/technician-assignment/technician-assignment.service.ts`, `.controller.ts`, `.module.ts`
- `src/common/guards/guards.roles.ts`

**Modified**
- `prisma/schema.prisma`, `.env.example`, `src/app.module.ts`
- `src/booking/cart.service.ts`, `booking.service.ts`, `booking.select.ts`, `dto/response/customer/cart.response.ts`
- `src/payment/payment.service.ts`, `payment.controller.ts`, `payment.module.ts`
- `src/owner-earning/owner-earning.service.ts`, `owner-earning.controller.ts`, `owner-earning.module.ts`
- `src/admin/tool-units/admin-tool-units.service.ts`, `admin-tool-units.controller.ts`
- `src/admin/tools/admin-tools.service.ts`, `dto/create-tool.dto.ts`, `dto/update-tool.dto.ts`
- `src/admin/settings/admin-settings.service.ts`
- `src/tool/tool.service.ts`
- `src/seed/seed.service.ts`

**Removed**
- `src/admin/bookings/` (unregistered duplicate of the admin booking flow)
- `src/technician-assignment/dto/filter-open-requests.dto.ts`, `request-technician.dto.ts` (empty files)
