# Khan Platform - Backend (عُدة)

![Project](https://img.shields.io/badge/Project-Khan%20Platform%20(%E8%AF%94)-blue)
![Status](https://img.shields.io/badge/Status-Ready%20for%20Review-green)
![License](https://img.shields.io/badge/License-MIT-yellow)

منصة حجز وتأجير المعدات والأدوات - نظام خلفي مبني بـ NestJS + PostgreSQL + Prisma.

**ملاحظة**: هذا مشروع **Khan Platform (عُدة)** - **ليس** FreelanceHub.

---

## 📁 هيكل المستودع (Repository Structure)

```
khan-backend/
├── project/                          # 👈 الكود المصدري الرئيسي هنا
│   ├── src/                          # NestJS Application
│   ├── prisma/                       # Database Schema & Migrations
│   ├── test/                         # Unit & E2E Tests
│   ├── docs/                         # Documentation & Diagrams
│   ├── .github/workflows/ci.yml      # GitHub Actions CI/CD
│   ├── package.json
│   ├── tsconfig.json
│   ├── .env.example
│   ├── AI_RULES.md
│   └── README.md                     # 👈 التوثيق الكامل للمشروع
├── docker-compose.yml                # Local/Production Stack
├── Dockerfile                        # Multi-stage Production Build
├── .dockerignore
├── README.md                         # هذا الملف - نظرة عامة
└── MISSING_SCENARIOS_IMPLEMENTATION.md
```

---

## 🚀 تشغيل سريع (Quick Start)

### باستخدام Docker (أسهل طريقة)

```bash
# من المجلد الجذر
docker-compose up -d --build

# API متاح على: http://localhost:3000/api/v1
```

### تطوير محلي

```bash
cd project
npm install
cp .env.example .env
# عدّل .env مع DATABASE_URL
npx prisma generate
npx prisma migrate deploy
npm run start:dev
```

---

## 📚 التوثيق الكامل

راجع **`project/README.md`** للتوثيق الشامل الذي يتضمن:

- 📋 **سيناريو المشروع** والعمليات الأساسية
- 🛠 **التقنيات المستخدمة** مع مبررات الاختيار
- ⚙️ **متطلبات التشغيل** ومتغيرات البيئة
- 📖 **API Documentation** (Postman Collection)
- ✅ **قواعد العمل المطبقة** (C1-C102)
- 🧪 **الاختبارات** (Unit + E2E)
- 🐳 **Docker Deployment**
- 🔄 **CI/CD Pipeline**
- 📊 **تحسينات الأداء**
- 🔐 **الأمان**
- 🤖 **أدوات الذكاء الاصطناعي المستخدمة**

---

## 📂 الملفات الرئيسية للمراجعة

| الملف | الوصف |
|--------|-------|
| `project/README.md` | **التوثيق الكامل** - ابدأ من هنا |
| `project/docs/khan-api.postman_collection.json` | API Reference كامل |
| `project/docs/system-architecture.svg` | مخطط المعمارية |
| `project/docs/erd-diagram.svg` | مخطط قاعدة البيانات (ERD) |
| `project/docs/role-permission-design.svg` | مصفوفة الصلاحيات (RBAC) |
| `project/docs/PERFORMANCE.md` | تحسينات الأداء |
| `project/test/financial.spec.ts` | اختبارات القواعد المالية |
| `project/.github/workflows/ci.yml` | CI/CD Pipeline |
| `project/prisma/schema.prisma` | مخطط DB الكامل |

---

## 🔗 GitHub Repository

https://github.com/khan-team-sanad/khan-backend

---

## ✅ متطلبات التوثيق - مكتملة

| # | المخرج المطلوب | الحالة | الموقع |
|---|----------------|--------|---------|
| 01 | Repository منظم | ✅ | `project/` folder structure |
| 02 | System Architecture SVG | ✅ | `project/docs/system-architecture.svg` |
| 03 | Postman API Docs | ✅ | `project/docs/khan-api.postman_collection.json` |
| 04 | Project Overview (Markdown) | ✅ | `project/README.md` + Root `README.md` |
| 05 | Database ERD SVG | ✅ | `project/docs/erd-diagram.svg` |
| 06 | Test Folder + Tests | ✅ | `project/test/` |
| 07 | CI/CD Pipeline | ✅ | `project/.github/workflows/ci.yml` |
| 08 | Project Code في project/ | ✅ | All source in `project/` |
| 09 | Performance.md | ✅ | `project/docs/PERFORMANCE.md` |
| 10 | Role & Permission Diagram | ✅ | `project/docs/role-permission-design.svg` |
| 11 | AI Tools Documentation | ✅ | `project/AI_RULES.md`, `project/docs/AI_TOOLS.md` |

---

**جاهز للمراجعة والتقييم** 🎯