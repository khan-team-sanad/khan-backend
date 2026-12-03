# Khan Platform - Backend (عُدة)

## Project Structure

```
khan-backend/
├── project/                 # Main source code
│   ├── src/                 # NestJS application source
│   ├── prisma/              # Database schema & migrations
│   ├── test/                # Unit & E2E tests
│   ├── docs/                # Documentation & diagrams
│   ├── .github/workflows/   # GitHub Actions CI/CD
│   ├── package.json
│   ├── tsconfig.json
│   ├── .env.example
│   └── README.md            # Detailed project documentation
├── docker-compose.yml       # Local development stack
├── Dockerfile               # Production container
├── .dockerignore
└── MISSING_SCENARIOS_IMPLEMENTATION.md
```

## Quick Start

```bash
cd project
npm install
cp .env.example .env
# Edit .env with your database credentials
npx prisma migrate deploy
npm run start:dev
```

Server runs at: `http://localhost:3000/api/v1`

## Documentation

- **API Reference**: `project/docs/khan-api.postman_collection.json` (Import into Postman)
- **System Architecture**: `project/docs/system-architecture.svg`
- **Database ERD**: `project/docs/erd-diagram.svg`
- **Role Permissions**: `project/docs/role-permission-design.svg`
- **Performance Guide**: `project/docs/PERFORMANCE.md`
- **AI Tools Used**: `project/docs/AI_TOOLS.md`
- **Testing**: `project/test/README.md`

## CI/CD

GitHub Actions workflow: `.github/workflows/ci.yml` (runs on push to master)
- Linting
- Unit tests (Vitest)
- E2E tests
- Build verification
- Docker build (optional)

## Deployment

```bash
docker-compose up -d --build
```

## GitHub Repository

https://github.com/khan-team-sanad/khan-backend