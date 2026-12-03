# Frontend breaking changes — Khan API

Date: 3 Dec 2026  
Audience: frontend / mobile clients  
Companion: `docs/khan-api.postman_collection.json` (import into Postman)

Success responses still wrap as:

```json
{ "success": true, "data": { ... } }
```

---

## 1. Must change (will break existing clients)

### 1.1 Admin booking base path moved

| Before (unreachable / old draft) | Now |
|---|---|
| `/bookings/admin/...` | **`/admin/bookings/...`** |

Update every admin booking call to the new prefix.

### 1.2 Handover method and shape

| Before | Now |
|---|---|
| `PATCH .../handover` (draft) | **`POST /admin/bookings/:id/handover`** |
| Often one bulk return | Multipart: `items` (JSON string) + `images` (files, **one per line, same order**) |

Example `items` field:

```json
[
  { "bookingItemId": 1, "notes": "سليم" },
  { "bookingItemId": 2, "toolUnitId": 5, "notes": "تبديل" }
]
```

`toolUnitId` is optional (inline swap at handover).

### 1.3 Return is per booking item (not whole booking)

| Before | Now |
|---|---|
| One call for the whole booking | **`POST /admin/bookings/:bookingId/items/:itemId/return`** once per copy |

Multipart fields:

- `damageLevel`: `NONE` \| `MINOR` \| `MAJOR` (required)
- `notes` (optional)
- `actualReturnTime` (optional ISO date — **only if return method is `COLLECTION`**)
- `image` (required photo)

The booking becomes `RETURNED` only when **every** item is closed (returned or marked lost).

### 1.4 Create tool: `availableUnits` removed

`POST /admin/tools` must **not** send `availableUnits`.

Send the `units` JSON array only. Copy count = length of that array.

### 1.5 Confirm booking can return **409**

`POST /bookings/confirm` may respond with **409 Conflict** when the cart was auto-changed (tool deactivated, copies taken, package split).

Body shape (inside Nest error / message object):

```json
{
  "message": "...",
  "removedTools": [{ "toolId": 1, "name": "...", "unavailableCount": 1 }],
  "splitPackages": [{ "packageId": 1, "name": "..." }],
  "cart": { /* current cart */ }
}
```

**UX required:** show the notice, refresh the cart, let the user confirm again. Do not treat this as a hard failure only.

### 1.6 Confirm body: new `withTechnician` flag

```json
{
  "rentalType": "DAILY",
  "duration": 1,
  "withProtection": true,
  "withTechnician": false
}
```

If `withTechnician: true` and a tool has `technicianFee <= 0`, confirm fails with `unsupportedTools`.

### 1.7 Cart summary money fields changed meaning

| Field | Before | Now |
|---|---|---|
| `summary.perHour` / `perDay` | Rounded to 10 | **Exact** sum of rates (no cash rounding) |
| `summary.depositTotal` | Rounded to 10 | Rounded to nearest **5** (like the DEPOSIT payment) |
| `summary.deliveryTotal` | Rounded to 10 | Each fee rounded to **5**, then summed |
| `summary.technician` | missing | **New** `{ fee, available, unsupportedTools }` |

Do not assume “everything is already rounded the same way.”

### 1.8 Admin cancel reasons expanded

`PATCH /admin/bookings/:id/cancel`:

```json
{ "cancelReason": "CUSTOMER_REQUEST" }
```

Allowed values:

- `CUSTOMER_REQUEST` (customer called after their 30‑minute window)
- `TOOL_UNAVAILABLE` (**new**)
- `DELIVERY_NOT_POSSIBLE` (delivery bookings only)

`NO_SHOW` stays on its own endpoint: `PATCH /admin/bookings/:id/no-show`.

---

## 2. New endpoints the UI should wire

### Customer

| Method | Path | Notes |
|---|---|---|
| GET | `/tools/:id` | Now includes `consultationPhone` |
| GET | `/bookings/:id` | Now includes `selfCancelDeadline`, `technicianAssignment` |

### Admin bookings

| Method | Path | Notes |
|---|---|---|
| GET | `/admin/bookings?overdue=true` | Overdue ACTIVE rentals |
| GET | `/admin/bookings?endingWithinMinutes=60` | Reminder list before end |
| PATCH | `/admin/bookings/:id/items/:itemId/unit` | Swap unit before handover |
| POST | `/admin/bookings/:id/items/:itemId/lost` | Lost/stolen copy (closes the line, unit → LOST) |
| PATCH | `/admin/tool-units/:id/status` | Manual `AVAILABLE` / `MAINTENANCE` / `LOST` |

### Technician (new module)

| Method | Path | Role |
|---|---|---|
| GET | `/technician-requests/open` | TECHNICIAN |
| PATCH | `/technician-requests/:id/accept` | TECHNICIAN |
| PATCH | `/technician-requests/:id/complete` | TECHNICIAN |
| GET | `/technician-requests/my` | TECHNICIAN |
| GET | `/technician-requests/my/:id` | TECHNICIAN |
| GET | `/technician-requests/my/summary` | TECHNICIAN |
| GET | `/technician-requests/my/payouts` | TECHNICIAN |
| GET | `/admin/technician-assignments` | ADMIN |
| GET | `/admin/technician-assignments/balances` | ADMIN |
| POST | `/admin/technician-assignments/pay` | ADMIN |
| PATCH | `/admin/technician-assignments/:id/reopen` | ADMIN |

### Owner payouts (admin)

| Method | Path |
|---|---|
| GET | `/admin/owner-earnings` |
| GET | `/admin/owner-earnings/balances` |
| POST | `/admin/owner-earnings/pay` |

---

## 3. Behaviour changes (same routes, different rules)

1. **Confirm outside business hours is allowed.** Handover / return still require store hours (07:00–22:00 store TZ).
2. **Cart hold default is 5 minutes** (was often 10 in older envs). Read `hold.expiresAt` / `hold.message` from the cart.
3. **On return, the unit always becomes `AVAILABLE`.** Do not expect auto-`MAINTENANCE` on major damage. Admin must call `PATCH /admin/tool-units/:id/status`.
4. **Customer cancel also cancels the technician request** if one exists.
5. **Cash amounts** shown from payment APIs are rounded to nearest **5** (27 → 25, 252 → 250). Line-level booking prices stay exact integers.
6. **Deposit keep rule (unchanged logic, ensure UI matches):** keep full deposit if `MAJOR`, or `MINOR` with `protectionFeeAtBooking === 0`; otherwise full refund. No partial “minor damage percent.”

---

## 4. Suggested migration checklist for FE

- [ ] Point admin booking screens to `/admin/bookings`
- [ ] Rebuild handover as multipart `POST` with N photos
- [ ] Rebuild return as a loop of per-item `POST .../items/:id/return`
- [ ] Add “mark lost” action for items that never come back
- [ ] Remove `availableUnits` from create-tool form
- [ ] Handle confirm **409** + cart refresh
- [ ] Add “طلب فني” toggle + show `summary.technician` in cart
- [ ] Show `consultationPhone` on tool details
- [ ] Show `selfCancelDeadline` on booking details
- [ ] Wire technician app screens to `/technician-requests/*`
- [ ] Wire admin payout screens for owners + technicians
- [ ] Manual unit status UI (`MAINTENANCE` / `LOST` / back to `AVAILABLE`)
- [ ] Stop rounding display money to 10; use 5 for cash, exact for rates

---

## 5. Import Postman

1. Open Postman → Import → `docs/khan-api.postman_collection.json`
2. Set collection variable `baseUrl` if needed (`http://localhost:3000`)
3. Run **Login** (or Login Admin) — test script fills `accessToken`
4. Fill `bookingId`, `toolId`, etc. as you walk the flows
