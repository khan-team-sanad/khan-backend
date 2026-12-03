# Khan Platform - Backend API (عُدة)

منصة حجز وتأجير المعدات والأدوات (Khan Platform) - نظام خلفي (Backend) مبني بـ NestJS.

---

## 📋 سيناريو المشروع (Project Scenario)

**Khan Platform (عُدة)** هي منصة إلكترونية تربط بين:
- **العملاء (Customers)**: يستعرضون الأدوات المتاحة، يحجزونها، يديرون السلة، يرجعون المعدات
- **الفنيون (Technicians)**: يستلمون طلبات الصيانة/التسليم بعد 30 دقيقة من تأكيد الحجز
- **الملاك (Owners)**: يديرون وحداتهم، يستلمون أرباحهم (Payouts)
- **المديرون (Admins)**: يديرون النظام بالكامل (أدوات، مستخدمين، حجوزات، إعدادات)

### العمليات الأساسية (Core Flows)
1. **استعراض الأدوات** - قائمة بالأدوات المفعلة مع توفر فعلي محسوب (C95)
2. **السلة والحجز** - إضافة عناصر للسلة مع حجز نسخة `AVAILABLE` ذرياً لمدة 5 دقائق (C102)
3. **تأكيد الحجز** - تحويل السلة لـ `CONFIRMED` والنسخ لـ `RENTED` (C99)
4. **التسليم** - تأكيد التسليم، بدء العداد، إنشاء فحص (Inspection)، تحصيل الدفعات
5. **الإرجاع** - إتمام الإرجاع، إعادة النسخة لـ `AVAILABLE` (C98)، حساب الغرامة والوديعة
6. **الفنيون** - عرض الطلبات المفتوحة بعد 30 دقيقة (C100)، قبول ذري مع منع تعارض المصالح (C1, C68)
7. **المالكين** - صرف الأرباح وتوثيق `OWNER_PAYOUT` (C59)

---

## 🛠 التقنيات المستخدمة (Tech Stack) - ولماذا؟

| التقنية | الإصدار | السبب |
|----------|---------|-------|
| **NestJS** | 10.x | إطار عمل Node.js منظم، يدعم TypeScript، Dependency Injection، Guards، Interceptors، Modules - مناسب للتطبيقات المؤسسية القابلة للتوسع |
| **TypeScript** | 5.x | أمان الأنواع، تحسين تجربة المطور، كشف الأخطاء مبكراً |
| **PostgreSQL** | 15+ | قاعدة بيانات علاقاتية قوية، تدعم JSONB، الفهارس المركبة، القيود (Constraints)، المعاملات (Transactions) |
| **Prisma ORM** | 5.x/7.x | Type-safe database access، مigrations آمنة، Prisma Client مولد تلقائياً، أداء ممتاز مع connection pooling |
| **JWT (Access + Refresh)** | - | توكنات وصول قصيرة العمر (15-30 دقيقة) + توكنات تجديد طويلة (7 أيام) مع Rotation وتخزين مشفر في DB |
| **bcrypt** | - | تجزئة كلمات المرور بـ cost factor عالي، حماية من هجمات rainbow table |
| **Helmet** | - | حماية HTTP headers (XSS, CSP, HSTS, etc.) |
| **Throttler (Rate Limiting)** | - | حماية endpoints الحساسة (auth) من brute-force |
| **class-validator / class-transformer** | - | Validation declarative على DTOs مع transform تلقائي |
| **Vitest** | 1.x | اختبارات وحدوية و E2E سريعة، متوافقة مع Vite/ESM، تدعم TypeScript أصلياً |
| **Postman** | - | توثيق واختبار API يدوي وآلي عبر Collection |
| **Docker / Docker Compose** | - | بيئة تطوير وإنتاج موحدة، عزل الخدمات (PostgreSQL, App) |
| **GitHub Actions** | - | CI/CD تلقائي: lint، test، build، docker push |

---

## 🗂 هيكل المشروع (Project Structure)

```
khan-backend/
├── project/                          # الكود المصدري الرئيسي
│   ├── src/
│   │   ├── admin/                    # وحدة الإدارة (أدوات، وحدات، مستخدمين، إعدادات)
│   │   ├── auth/                     # المصادقة (Login, OTP, JWT, Refresh, Guards)
│   │   ├── booking/                  # الحجوزات (Cart, Confirm, Deliver, Return, Pricing)
│   │   ├── category/                 # التصنيفات (CRUD, Cache)
│   │   ├── common/                   # مشترك (Enums, Decorators, Guards, Interceptors)
│   │   ├── owner-earning/            # أرباح الملاك (Payouts, Filtering)
│   │   ├── package/                  # الباقات
│   │   ├── payment/                  # المدفوعات والمحافظ
│   │   ├── prisma/                   # Prisma Service & Module
│   │   ├── seed/                     # بيانات أولية (Seed)
│   │   ├── technician-assignment/    # تكليف الفنيين (Accept, Complete, Payout)
│   │   ├── tool/                     # الأدوات (Availability C95, CRUD, Images)
│   │   ├── user/                     # المستخدمون (Profile, Status, Roles)
│   │   ├── app.module.ts
│   │   └── main.ts                   # Bootstrap, Global Pipes/Interceptors
│   ├── prisma/
│   │   ├── schema.prisma             # مخطط قاعدة البيانات الكامل
│   │   └── migrations/               # ملفات الهجرة (تاريخ كامل)
│   ├── test/
│   │   ├── README.md                 # توثيق الاختبارات
│   │   ├── financial.spec.ts         # اختبارات القواعد المالية (C13, C23, C30-36, C48, C84)
│   │   └── app.e2e-spec.ts           # اختبارات E2E للمسارات الرئيسية
│   ├── docs/
│   │   ├── system-architecture.svg   # مخطط المعمارية (Client ↔ API ↔ DB ↔ External)
│   │   ├── erd-diagram.svg           # مخطط ERD (User, Tool, Booking, Unit, Payment, etc.)
│   │   ├── role-permission-design.svg # مصفوفة الصلاحيات (4 أدوار × 10 وحدات)
│   │   ├── PERFORMANCE.md            # دليل تحسين الأداء
│   │   ├── AI_TOOLS.md               # أدوات الذكاء الاصطناعي المستخدمة
│   │   └── khan-api.postman_collection.json # Postman Collection كاملة
│   ├── .github/workflows/ci.yml      # GitHub Actions CI/CD
│   ├── package.json
│   ├── tsconfig.json
│   ├── vitest.config.ts
│   ├── .env.example
│   ├── AI_RULES.md                   # قواعد التطوير بالذكاء الاصطناعي
│   └── README.md                     # هذا الملف
├── docker-compose.yml                # PostgreSQL + App (تطوير/إنتاج)
├── Dockerfile                        # Multi-stage build للإنتاج
├── .dockerignore
├── README.md                         # نظرة عامة للجذر
└── MISSING_SCENARIOS_IMPLEMENTATION.md
```

---

## ⚙️ متطلبات التشغيل (Prerequisites)

- **Node.js** v20+ LTS
- **PostgreSQL** v15+ (أو Docker)
- **npm** v9+ (أو pnpm/yarn)

---

## 🚀 كيفية تشغيل المشروع (How to Run)

### 1. التطوير المحلي (Local Development)

```bash
# 1. الانتقال لمجلد المشروع
cd project

# 2. تثبيت التبعيات
npm install

# 3. نسخ ملف البيئة وتعديله
cp .env.example .env
# حرر .env وضع DATABASE_URL صحيحاً

# 4. توليد Prisma Client
npx prisma generate

# 5. تشغيل الهجرات (Migrations)
npx prisma migrate deploy

# 6. (اختياري) زرع بيانات تجريبية
npm run seed

# 7. تشغيل خادم التطوير مع Hot Reload
npm run start:dev
```

**الخادم سيعمل على:** `http://localhost:3000/api/v1`

### 2. باستخدام Docker (موصى به للإنتاج والتطوير الموحد)

```bash
# من المجلد الجذر (khan-backend/)
docker-compose up -d --build

# عرض السجلات
docker-compose logs -f app

# إيقاف
docker-compose down
```

**الخدمات:**
- **PostgreSQL**: `localhost:5432` (المستخدم/كلمة المرور من .env)
- **API**: `http://localhost:3000/api/v1`

### 3. بناء الإنتاج (Production Build)

```bash
cd project
npm run build
npm run start:prod
```

---

## 🔐 متغيرات البيئة (Environment Variables)

أنشئ ملف `.env` في `project/` بناءً على `.env.example`:

```env
# Server
PORT=3000

# Database
DATABASE_URL="postgresql://user:password@localhost:5432/khan_db?schema=public"

# JWT
JWT_ACCESS_SECRET="your-super-secret-access-key-min-32-chars"
JWT_REFRESH_SECRET="your-super-secret-refresh-key-min-32-chars"
JWT_ACCESS_EXPIRES_IN="15m"
JWT_REFRESH_EXPIRES_IN="7d"

# Business Hours (C81)
STORE_OPEN_HOUR=7
STORE_CLOSE_HOUR=22

# Cart Reservation (C102)
CART_RESERVE_MINUTES=5

# Cancellation & Tech Delay (C100)
CANCEL_AND_TECH_DELAY_MIN=30

# Return Grace Period (C31)
RETURN_GRACE_MINUTES=15

# Store Location (للـ QR والخرائط)
STORE_ADDRESS="العنوان النصي لمقر الشركة"
STORE_LATITUDE=36.2021
STORE_LONGITUDE=37.1343

# OTP / SMS (اختياري)
OTP_API_KEY=""
PUBLIC_BASE_URL="http://localhost:3000"

# Redis (للكاش والـ Rate Limiting - اختياري)
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=
CACHE_TTL_SECONDS=3600
```

---

## 📚 توثيق API (API Documentation)

### Postman Collection
استورد الملف: `project/docs/khan-api.postman_collection.json`

يحتوي على جميع endpoints مع:
- متغيرات بيئة (Base URL, Tokens)
- أمثلة طلبات/استجابات
- سيناريوهات اختبار متسلسلة
- توثيق لكل endpoint

### endpoints الرئيسية

| الوحدة | Method | المسار | الصلاحية | الوصف |
|----------|--------|--------|----------|-------|
| **Auth** | POST | `/auth/login` | عام | تسجيل الدخول برقم الهاتف + OTP |
| **Tools** | GET | `/tools` | عام | استعراض الأدوات مع توفر فعلي (C95) |
| **Tools** | GET | `/tools/:id/qr` | ADMIN | توليد QR من رابط فيديو السلامة (C86) |
| **Bookings** | POST | `/bookings/cart/items` | CUSTOMER | إضافة للسلة + حجز نسخة 5 دقائق (C102) |
| **Bookings** | POST | `/bookings/:id/confirm` | CUSTOMER | تأكيد السلة → CONFIRMED/RENTED (C99) |
| **Bookings** | PATCH | `/bookings/:id/cancel` | CUSTOMER/ADMIN | إلغاء خلال 30 دقيقة (C100) |
| **Bookings** | PATCH | `/bookings/:id/deliver` | ADMIN | تسليم → ACTIVE + Inspection + Payment |
| **Bookings** | PATCH | `/bookings/:id/return` | ADMIN | إرجاع → RETURNED + AVAILABLE + غرامة (C98) |
| **Technicians** | GET | `/technician-assignments/open` | TECHNICIAN | طلبات مفتوحة بعد 30 دقيقة (C100) |
| **Technicians** | PATCH | `/technician-assignments/:id/accept` | TECHNICIAN | قبول ذري + منع تعارض مصالح (C1, C68) |
| **Owners** | POST | `/owners/:id/payout` | ADMIN | صرف أرباح المالك (C59) |
| **Settings** | PATCH | `/settings` | ADMIN | تعديل الإعدادات العامة (C65, C66) |

---

## ✅ قواعد العمل المطبقة (Business Rules Implemented)

| الكود | الوصف | الموقع |
|-------|--------|---------|
| **C1, C68** | منع تعارض المصالح: المالك ≠ الفني في نفس الحجز | `technician.helpers.ts` |
| **C13, C23** | استرداد/احتجاز الوديعة حسب `damageLevel` و `protectionFee` | `booking.pricing.ts`, `financial.spec.ts` |
| **C30-C36** | غرامة التأخير: فترة سماح 15 دقيقة، تقريب ساعات للسقف، سعر ساعة = `dailyPrice/24` | `booking.pricing.ts`, `financial.spec.ts` |
| **C48, C84** | تقريب المبالغ لأقرب مضاعف للعدد 5 | `booking.pricing.ts`, `financial.spec.ts` |
| **C59** | صرف أرباح المالك + توثيق `OWNER_PAYOUT` | `owner-earning.service.ts` |
| **C65, C66** | إعدادات عامة في جدول `Setting` | `admin-settings.service.ts` |
| **C81** | ساعات عمل المتجر (7:00-22:00) | `booking-config.service.ts` |
| **C86** | توليد QR آني من رابط فيديو السلامة | `admin-tools.controller.ts` |
| **C95** | توفر فعلي: `AVAILABLE` - محجوز في سلة/حجز نشط | `tool-availability.ts` |
| **C98** | إعادة الوحدة لـ `AVAILABLE` عند الإرجاع | `booking.service.ts` (return) |
| **C99** | تأكيد حجز ذري: سلة→CONFIRMED، وحدات→RENTED | `cart.service.ts` (confirm) |
| **C100** | مهلة إلغاء 30 دقيقة + تأخير ظهور طلب الفني | `booking.service.ts`, `technician-assignment.service.ts` |
| **C102** | حجز نسخة في السلة 5 دقائق ذرياً | `cart.service.ts` (addToCart) |

---

## 🧪 الاختبارات (Testing)

```bash
cd project

# اختبارات وحدوية (Unit Tests - Financial Rules)
npm run test

# اختبارات E2E
npm run test:e2e

# تغطية الكود
npm run test:cov
```

**النتائج المتوقعة:**
- ✅ 3 اختبارات مالية تمر (تقريب، غرامة، وديعة)
- ✅ E2E tests للمسارات الرئيسية

---

## 🐳 Docker Deployment

### Dockerfile (Multi-stage)
```dockerfile
# deps → builder → runner
# صورة نهائية خفيفة (~150MB) مع node:20-alpine
```

### docker-compose.yml
```yaml
services:
  postgres:
    image: postgres:15-alpine
    environment: POSTGRES_USER, POSTGRES_PASSWORD, POSTGRES_DB
    volumes: postgres_data:/var/lib/postgresql/data
    healthcheck: pg_isready

  app:
    build: .
    ports: "3000:3000"
    depends_on: postgres (condition: service_healthy)
    environment: جميع متغيرات .env
```

---

## 🔄 CI/CD Pipeline (GitHub Actions)

ملف: `project/.github/workflows/ci.yml`

**عند كل Push إلى `master`:**
1. **Lint & Test Job** (Ubuntu + PostgreSQL service)
   - `npm ci`
   - `npx prisma generate`
   - `npx prisma migrate deploy`
   - `npm run lint`
   - `npm run test` (Unit)
   - `npm run test:e2e` (E2E)
   - `npm run build`
2. **Docker Job** (إذا تم إعداد Secrets)
   - Build & Push إلى Docker Hub
3. **Deploy Job** (Placeholder)
   - SSH إلى السيرفر وتشغيل `docker-compose pull && up -d`

---

## 📊 تحسينات الأداء (Performance Optimizations)

راجع: `project/docs/PERFORMANCE.md`

- **فهارس قاعدة بيانات**: `@@index` على الحقول المفلترة (toolId, status, userId, timestamps)
- **استعلامات Prisma محسنة**: `select`/`include` للحقول المطلوبة فقط
- **تحديثات ذرية**: معاملات `$transaction` للعمليات المالية
- **توليد QR آني**: بدون تخزين، يولد عند الطلب (C86)
- **كاش Redis**: للجلسات، Rate Limiting، التصنيفات
- **Pagination**: Offset-based مع `totalPages` في جميع قوائم API

---

## 🔐 الأمان (Security)

- **Helmet**: HTTP Security Headers
- **Throttler**: Rate Limiting على `/auth/*` (5 req/min)
- **JWT Rotation**: Access Token قصير + Refresh Token معRotation
- **bcrypt**: Cost factor 12 لكلمات المرور
- **Validation**: `class-validator` على جميع DTOs (whitelist, forbidNonWhitelisted)
- **Guards**: `JwtAuthGuard` + `RolesGuard` لكل endpoint
- **CORS**: م configured للسماح بالFrontend فقط

---

## 🤖 أدوات الذكاء الاصطناعي المستخدمة (AI Tools)

راجع: `project/docs/AI_TOOLS.md` و `project/AI_RULES.md`

- **GitHub Copilot**: إكمال الكود، توليد الاختبارات
- **Claude/ChatGPT**: قرارات المعمارية، Debugging، توثيق
- **Prisma Studio**: عرض قاعدة البيانات بصرياً
- **Postman/Thunder Client**: اختبار API

---

## 📁 الملفات المهمة للمراجعة

| الملف | الوصف |
|--------|-------|
| `project/README.md` | هذا الملف - التوثيق الكامل |
| `project/docs/khan-api.postman_collection.json` | API Reference كامل |
| `project/docs/system-architecture.svg` | مخطط النظام |
| `project/docs/erd-diagram.svg` | مخطط قاعدة البيانات |
| `project/docs/role-permission-design.svg` | مصفوفة الصلاحيات |
| `project/docs/PERFORMANCE.md` | تحسينات الأداء |
| `project/test/financial.spec.ts` | اختبارات القواعد المالية |
| `project/.github/workflows/ci.yml` | CI/CD Pipeline |
| `project/prisma/schema.prisma` | مخطط DB الكامل |
| `docker-compose.yml` | تشغيل محلي/إنتاج |

---

## 🔗 المستودع على GitHub

https://github.com/khan-team-sanad/khan-backend

---

## 📝 ملاحظات للمقيّم

1. **الكود في `project/`**: جميع الملفات المصدرة داخل مجلد `project/` لتنظيم احترافي
2. **قاعدة البيانات**: PostgreSQL مع Prisma Migrations (تاريخ كامل في `prisma/migrations/`)
3. **الاختبارات**: Vitest للاختبارات الوحدوية، E2E للمسارات الحرجة
4. **التوثيق**: SVG للمعمارية و ERD و RBAC، Postman Collection، Markdown للتفاصيل
5. **CI/CD**: GitHub Actions مع PostgreSQL service للاختبارات الحقيقية
6. **Docker**: Multi-stage build، docker-compose للتطوير والإنتاج
7. **القواعد المالية**: مغطاة باختبارات (C13, C23, C30-36, C48, C84) في `financial.spec.ts`

---

**تم التطوير بـ ❤️ لفريق Khan Team Sanad**