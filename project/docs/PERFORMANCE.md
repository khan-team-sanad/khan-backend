# Performance Optimization Guidelines

## Database
- Use Prisma query optimization (`select`, `include` only needed fields)
- Add database indexes for frequent queries (see migrations)
- Use connection pooling (PgBouncer in production)
- Implement pagination for list endpoints

## Caching
- Redis for session storage and rate limiting
- Cache tool availability calculations (C95)
- Cache category tree (infrequently changing)
- TTL: 1 hour default, configurable via `CACHE_TTL_SECONDS`

## API Response
- Global response interceptor for consistent format
- Pagination on all list endpoints
- Compression (gzip) enabled in production

## Concurrency Handling
- Atomic cart reservations (C102) using database transactions
- Row-level locking for unit status changes
- Optimistic locking for booking confirmations (C99)

## Frontend Performance (for reference)
- Lazy load images
- Code splitting by route
- Service worker for offline support

## Monitoring
- Health check endpoint
- Request/response logging
- Error tracking (Sentry recommended)
- Database query logging in development

## Production Checklist
- [ ] Enable gzip compression
- [ ] Configure Redis cluster
- [ ] Set up PgBouncer
- [ ] Enable Prisma query logging (warn threshold)
- [ ] Configure CDN for static assets
- [ ] Set up APM (Application Performance Monitoring)