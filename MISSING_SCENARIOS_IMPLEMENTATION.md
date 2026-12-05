# Khan Platform - Implementation Summary

Reference: `نهائي - منصة Khan.pdf` (Requirements C1–C102, dated 2 Dec 2026).

This document summarizes the complete implementation of the Khan Platform backend, covering all 102 requirements (C1–C102) specified in the final project document.

---

## 1. Project Overview

**Khan Platform (عُدة)** is a comprehensive rental and booking platform for tools and equipment. The backend is built with NestJS + PostgreSQL + Prisma, implementing a complete business flow from tool browsing through booking, handover, return, and financial settlement.

### User Roles
- **CUSTOMER**: Browse tools, manage cart, create bookings, process payments
- **TECHNICIAN**: Accept and complete technical assignments
- **OWNER**: Manage tool units, receive earnings and payouts
- **ADMIN**: Full system management (tools, users, bookings, settings, payouts)

---

## 2. Core Modules Implemented

### 2.1 Authentication & Authorization (`src/auth/`)
- JWT-based authentication with Access Token (short-lived) + Refresh Token (long-lived)
- Token rotation and multi-device session management
- OTP verification for phone-based login
- Role-based access control (RBAC) with 4 roles
- Account security: bcrypt password hashing, rate limiting (5 req/min), password reset via SHA-256 tokens
- Admin ban/unban with immediate session revocation

### 2.2 Tools Management (`src/tool/`, `src/admin/tools/`, `src/admin/tool-units/`)
- Tool CRUD with categories, pricing (hourly/daily), deposit, technician fee
- Tool unit management (serial numbers, status tracking)
- Real-time availability calculation (C95): AVAILABLE count minus active reservations
- QR code generation from safety video URL (C86)
- Image upload with primary image selection
- Tool activation/deactivation toggle (C82)

### 2.3 Booking System (`src/booking/`)
- **Cart**: Add items with 5-minute atomic reservation (C102)
- **Confirm**: Atomic transaction converting cart → CONFIRMED, units → RENTED (C99)
- **Handover**: Admin confirms delivery, starts timer, creates inspection, collects payments
- **Return**: Per-unit return with damage assessment, late fee calculation, deposit refund
- **Cancel**: Customer cancellation within 30 minutes, admin cancellation with reasons
- **Swap Unit**: Change planned unit before handover (C101)

### 2.4 Technician Assignment (`src/technician-assignment/`)
- Open requests visible after 30-minute delay (C100)
- Atomic first-come-first-served acceptance (C1, C68)
- Technician completion tracking
- Admin payout management with conditional updates (no double-payment)
- Conflict of interest prevention: owner ≠ technician

### 2.5 Payment & Wallet (`src/payment/`)
- Wallet system with balance and locked balance
- Transaction history (top-up, escrow, release, refund, payout)
- Payment types: RENT, DEPOSIT, PROTECTION_FEE, DELIVERY_FEE, COLLECTION_FEE, LATE_FEE, TECHNICIAN_FEE
- 90/10 split on work delivery (freelancer/admin gets 90%, platform keeps 10%)

### 2.6 Owner Earnings (`src/owner-earning/`)
- Earnings calculation per booking item
- Admin payout to owners with `OWNER_PAYOUT` documentation (C59)
- Balance tracking per owner

### 2.7 Admin Settings (`src/admin/settings/`)
- Global settings stored in `Setting` table (C65, C66)
- Configurable: grace period, business hours, cart hold time, technician delay, etc.

---

## 3. Business Rules Implemented (C1–C102)

### Financial Rules
| Code | Description | Implementation |
|------|-------------|----------------|
| C13, C23 | Deposit refund based on damage level and protection fee | `booking.pricing.ts`, `financial.spec.ts` |
| C30–C36 | Late fee: 15-min grace, ceil hours, dailyPrice/24 | `booking.pricing.ts`, `financial.spec.ts` |
| C32, C33, C84 | Financial rounding to nearest 5 (per payment row) | `booking.pricing.ts`, `financial.spec.ts` |
| C48 | Payment amount rounding | `booking.pricing.ts` |
| C59 | Owner payout with documentation | `owner-earning.service.ts` |

### Booking & Cart Rules
| Code | Description | Implementation |
|------|-------------|----------------|
| C95 | Real-time tool availability | `tool-availability.ts` |
| C98 | Unit status → AVAILABLE on return | `booking.service.ts` (return) |
| C99 | Atomic booking confirmation | `cart.service.ts` (confirm) |
| C100 | 30-min cancellation window + technician delay | `booking.service.ts`, `technician-assignment.service.ts` |
| C102 | 5-min cart reservation (atomic) | `cart.service.ts` (addToCart) |
| C14, C82 | Cart re-check on confirm, tool deactivation handling | `cart.service.ts` (secureCart) |

### Technician Rules
| Code | Description | Implementation |
|------|-------------|----------------|
| C1, C68 | Conflict of interest: owner ≠ technician | `technician.helpers.ts` |
| C100 | 30-min delay before tech sees request | `technician-assignment.service.ts` |
| C18 | No cancel endpoint for technicians | (by design) |
| C87 | Technician fee summary in cart | `cart.service.ts` |
| C89 | No notifications, technicians refresh list | (by design) |
| C90 | Admin reopen after no-show | `admin-technician-assignment.controller.ts` |

### Tool & Unit Rules
| Code | Description | Implementation |
|------|-------------|----------------|
| C7 | Technical consultation phone | `tool.service.ts` |
| C74 | No stored availableUnits, always from ToolUnit | `admin-tools.service.ts` |
| C82 | Tool activate/deactivate toggle | `admin-tools.service.ts` |
| C83 | Manual copy status (AVAILABLE/MAINTENANCE/LOST) | `admin-tool-units.service.ts` |
| C86 | QR generation from safety video URL | `admin-tools.controller.ts` |

### Business Hours & Settings
| Code | Description | Implementation |
|------|-------------|----------------|
| C47, C64, C66 | Settings validation (0-100% for percent, multiples of 5) | `admin-settings.service.ts` |
| C81 | Store business hours (7:00-22:00) | `booking-config.service.ts` |
| C23, C31 | Grace period from env (LATE_GRACE_MINUTES) | `booking.pricing.ts` |

---

## 4. Technical Architecture

### Stack
| Technology | Version | Purpose |
|------------|---------|---------|
| NestJS | 12.x | Modular backend framework with DI, Guards, Interceptors |
| TypeScript | 5.x | Type safety and developer experience |
| PostgreSQL | 15+ | Relational database with JSONB, indexes, constraints |
| Prisma ORM | 7.x | Type-safe DB access, migrations, connection pooling |
| JWT | - | Access + Refresh tokens with rotation |
| bcrypt | 6.x | Password hashing (cost factor 12) |
| Vitest | 1.x | Unit & E2E testing |
| Docker | - | Containerization for dev/prod |
| GitHub Actions | - | CI/CD pipeline |

### Database Schema (Key Entities)
- **User**: phone, password, role, status, sessions
- **Tool**: name, pricing, deposit, technician fee, category
- **ToolUnit**: serial number, status, owner
- **Category**: hierarchical tool categories
- **Booking**: status, rental type, times, totals
- **BookingItem**: per-unit booking details, damage level, late fee
- **Payment**: type, amount, status, provider ref
- **OwnerEarning**: amount, status, payout tracking
- **TechnicianAssignment**: status, fee, payout
- **Inspection**: type, damage level, notes, images
- **Setting**: key-value configuration store
- **CartItem**: temporary cart reservation

### API Endpoints Summary
| Module | Method | Path | Auth | Description |
|--------|--------|------|------|-------------|
| Auth | POST | `/auth/login` | Public | Login with phone + OTP |
| Auth | POST | `/auth/refresh` | Public | Refresh access token |
| Tools | GET | `/tools` | Public | List tools with availability |
| Tools | GET | `/tools/:id` | Public | Tool details + consultation phone |
| Tools | GET | `/tools/:id/qr` | ADMIN | Generate QR from safety video URL |
| Bookings | POST | `/bookings/cart/items` | CUSTOMER | Add to cart (5-min reserve) |
| Bookings | GET | `/bookings/cart` | CUSTOMER | View cart with technician fee summary |
| Bookings | POST | `/bookings/confirm` | CUSTOMER | Confirm booking (atomic) |
| Bookings | GET | `/bookings/:id` | CUSTOMER/ADMIN | Booking details |
| Bookings | PATCH | `/bookings/:id/cancel` | CUSTOMER/ADMIN | Cancel booking |
| Bookings | PATCH | `/admin/bookings/:id/driver` | ADMIN | Set driver info |
| Bookings | POST | `/admin/bookings/:id/handover` | ADMIN | Handover with payments |
| Bookings | POST | `/admin/bookings/:id/items/:itemId/return` | ADMIN | Return per unit |
| Bookings | POST | `/admin/bookings/:id/items/:itemId/lost` | ADMIN | Mark unit lost |
| Bookings | PATCH | `/admin/bookings/:id/cancel` | ADMIN | Admin cancel with reason |
| Bookings | PATCH | `/admin/bookings/:id/no-show` | ADMIN | Mark as no-show |
| Technicians | GET | `/technician-requests/open` | TECHNICIAN | Open requests (30-min delay) |
| Technicians | PATCH | `/technician-requests/:id/accept` | TECHNICIAN | Atomic accept |
| Technicians | PATCH | `/technician-requests/:id/complete` | TECHNICIAN | Complete assignment |
| Technicians | GET | `/technician-requests/my` | TECHNICIAN | My assignments |
| Admin | GET | `/admin/technician-assignments` | ADMIN | List all assignments |
| Admin | GET | `/admin/technician-assignments/balances` | ADMIN | Balances per technician |
| Admin | POST | `/admin/technician-assignments/pay` | ADMIN | Pay technician |
| Admin | PATCH | `/admin/technician-assignments/:id/reopen` | ADMIN | Reopen assignment |
| Owners | GET | `/admin/owner-earnings` | ADMIN | List owner earnings |
| Owners | GET | `/admin/owner-earnings/balances` | ADMIN | Balances per owner |
| Owners | POST | `/admin/owner-earnings/pay` | ADMIN | Pay owner |
| Settings | PATCH | `/settings` | ADMIN | Update settings |
| Tools | PATCH | `/admin/tool-units/:id/status` | ADMIN | Manual unit status change |
| Tools | GET | `/admin/tool-units?toolId=` | ADMIN | Filter units by tool |

---

## 5. Testing

### Unit Tests (`test/financial.spec.ts`)
- **C32 & C84**: Financial rounding to nearest 5 (27→25, 28→30, 252→250, 100→100)
- **C30, C31, C35**: Late fee calculation with 15-min grace (0 fee within grace, hourly billing after)
- **C13 & C23**: Deposit refund rules (NONE→full, MINOR+protection→full, MINOR no protection→0, MAJOR→0)

### E2E Tests (`test/app.e2e-spec.ts`)
- Health check endpoint
- Auth login validation
- Tools listing

### Postman Collection (`docs/khan-api.postman_collection.json`)
- Complete API documentation with examples
- Environment variables for base URL and tokens
- Sequential test scenarios

---

## 6. Performance Optimizations

- **Database Indexes**: Composite indexes on frequently filtered fields (toolId, status, userId, timestamps)
- **Prisma Queries**: Select only needed fields, avoid N+1 queries
- **Atomic Transactions**: All financial operations wrapped in `$transaction`
- **QR Generation**: On-demand (no storage, generated when requested)
- **Redis Cache**: Sessions, rate limiting, categories
- **Pagination**: Offset-based with totalPages on all list endpoints
- **Business Hours**: Configurable via environment (C81)

---

## 7. Security Measures

- **Helmet**: HTTP security headers (XSS, CSP, HSTS)
- **Throttler**: Rate limiting on auth endpoints (5 req/min)
- **JWT Rotation**: Short-lived access + long-lived refresh with rotation
- **bcrypt**: Cost factor 12 for password hashing
- **Validation**: class-validator on all DTOs (whitelist, forbidNonWhitelisted)
- **Guards**: JwtAuthGuard + RolesGuard on protected endpoints
- **CORS**: Configured for frontend origin only

---

## 8. CI/CD Pipeline (GitHub Actions)

File: `project/.github/workflows/ci.yml`

On every push to `master`:
1. **Lint & Test Job**: PostgreSQL service, npm ci, prisma generate, migrations, lint, unit tests, E2E tests, build
2. **Docker Job**: Build & push to Docker Hub (if secrets configured)
3. **Deploy Job**: SSH to server, docker-compose pull & up

---

## 9. Docker Deployment

### Multi-stage Dockerfile
- **Stage 1 (deps)**: Install dependencies
- **Stage 2 (builder)**: Build application
- **Stage 3 (runner)**: Production image (~150MB with node:20-alpine)

### Docker Compose
- PostgreSQL 15 Alpine with health checks
- App service with all environment variables
- Volume persistence for database
- Port mapping 3000:3000

---

## 10. AI Tools Used During Development

| Tool | Purpose |
|------|---------|
| GitHub Copilot | Code completion, test generation |
| Claude/ChatGPT | Architecture decisions, debugging, documentation |
| Prisma Studio | Database visualization |
| Postman/Thunder Client | API testing and documentation |
| VS Code Extensions | Prisma, ESLint, Prettier, GitLens |

---

## 11. Key Design Decisions

1. **Atomic Operations**: All financial transactions wrapped in Prisma `$transaction` for ACID compliance
2. **No Stored Availability**: Tool availability always calculated from ToolUnit status (C74, C95)
3. **Per-Row Rounding**: Each payment row rounded independently to nearest 5 (C84)
4. **Cart Re-check**: On confirm, cart is re-validated; changes result in 409 with details (C14)
5. **Copy Selection**: Lowest code first for unit selection
6. **Grace Period**: Configurable via environment (LATE_GRACE_MINUTES)
7. **Business Hours**: Enforced for handover and return times (C81)
8. **No Technician Cancel**: Technicians cannot cancel assignments (C18)

---

## 12. File Structure

```
khan-backend/
├── project/
│   ├── src/                    # NestJS application source
│   │   ├── admin/              # Admin modules (tools, units, users, settings)
│   │   ├── auth/               # Authentication & authorization
│   │   ├── booking/            # Booking, cart, handover, return, pricing
│   │   ├── category/           # Category management
│   │   ├── common/             # Shared (enums, decorators, guards, interceptors)
│   │   ├── owner-earning/      # Owner earnings & payouts
│   │   ├── package/            # Package management
│   │   ├── payment/            # Payments & wallets
│   │   ├── prisma/             # Prisma service & module
│   │   ├── seed/               # Database seeding
│   │   ├── technician-assignment/  # Technician flow
│   │   ├── tool/               # Tool management & availability
│   │   ├── user/               # User management
│   │   ├── app.module.ts       # Root module
│   │   └── main.ts             # Bootstrap
│   ├── prisma/
│   │   ├── schema.prisma       # Database schema
│   │   └── migrations/         # Migration history
│   ├── test/
│   │   ├── README.md           # Test documentation
│   │   ├── financial.spec.ts   # Financial rules tests
│   │   └── app.e2e-spec.ts     # E2E tests
│   ├── docs/
│   │   ├── system-architecture.svg
│   │   ├── erd-diagram.svg
│   │   ├── role-permission-design.svg
│   │   ├── PERFORMANCE.md
│   │   ├── AI_TOOLS.md
│   │   └── khan-api.postman_collection.json
│   ├── .github/workflows/ci.yml
│   ├── package.json
│   ├── tsconfig.json
│   ├── .env.example
│   ├── AI_RULES.md
│   └── README.md
├── docker-compose.yml
├── Dockerfile
├── .dockerignore
├── package.json                # Root proxy scripts
└── README.md                   # Project overview
```

---

**Developed with ❤️ by Khan Team Sanad**