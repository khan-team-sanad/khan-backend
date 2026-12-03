# AI Rules for Khan Backend Development

## Code Style & Architecture
- Follow NestJS modular architecture
- Use Prisma ORM for database operations
- Implement proper validation with class-validator
- Use JWT for authentication with access/refresh tokens
- Follow RESTful API conventions

## Business Rules (Must Implement)
- C13, C23: Deposit refund logic based on damage level
- C30-C36: Late fee calculation with 15-min grace period
- C48: Financial rounding to nearest 5
- C84: Payment rounding rules
- C95: Real-time tool availability calculation
- C98: Unit status transitions (AVAILABLE → RENTED → RETURNED)
- C99: Atomic booking confirmation
- C100: 30-min cancellation window & technician delay
- C102: 5-min cart reservation with atomic locking

## Testing
- Unit tests for financial calculations (Vitest)
- E2E tests for API endpoints
- Postman collection for integration testing

## Security
- Role-based access control (CUSTOMER, TECHNICIAN, ADMIN, OWNER)
- Input validation on all endpoints
- Rate limiting on auth endpoints
- Secure password hashing (bcrypt)

## Git Workflow
- Branch from master
- Conventional commits
- CI/CD via GitHub Actions
- Docker for deployment