# Khan Platform - Source Code Explanation (src/)

This document explains the entire `src/` folder structure and key code patterns for committee discussion.

---

## Table of Contents
1. [Entry Point - main.ts](#1-entry-point---maints)
2. [Root Module - app.module.ts](#2-root-module---appmodulets)
3. [Enums (common/enums/)](#3-enums-commonenums)
4. [Auth Module (auth/)](#4-auth-module-auth)
5. [Booking Module (booking/)](#5-booking-module-booking)
6. [Tool Module (tool/ + admin/tools/ + admin/tool-units/)](#6-tool-module)
7. [User Module (user/ + admin/users/)](#7-user-module)
8. [Category Module (category/ + admin/categories/)](#8-category-module)
9. [Package Module (package/ + admin/packages/)](#9-package-module)
10. [Payment Module (payment/)](#10-payment-module)
11. [Owner Earning Module (owner-earning/)](#11-owner-earning-module)
12. [Technician Assignment Module (technician-assignment/)](#12-technician-assignment-module)
13. [Admin Settings (admin/settings/)](#13-admin-settings)
14. [Prisma Module (prisma/)](#14-prisma-module)
15. [Common Utilities (common/)](#15-common-utilities)
16. [OTP Module (otp/)](#16-otp-module)
17. [Seed Module (seed/)](#17-seed-module)

---

## 1. Entry Point - main.ts

**File:** `src/main.ts`

```typescript
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { ValidationPipe } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { ResponseInterceptor } from './common/interceptors/response.interceptor.js';
import { join } from 'path';

async function bootstrap() {
  // Create NestJS app with Express platform
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  // Global interceptor: wraps all responses in { success, data } format
  app.useGlobalInterceptors(new ResponseInterceptor());

  // Global validation pipe: validates and transforms all DTOs
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,        // Auto-transform request body to DTO class
      whitelist: true,        // Strip non-decorated properties
      forbidNonWhitelisted: true  // Reject unknown properties
    })
  );

  // Serve uploaded files (images) statically at /uploads/
  app.useStaticAssets(join(process.cwd(), 'uploads'), {
    prefix: '/uploads/',
  });

  // Listen on port 3000, all interfaces
  await app.listen(3000, '0.0.0.0', () => {
    console.log('Server Started on port 3000');
  });
}
bootstrap();
```

**Key Points:**
- `ValidationPipe` with `whitelist: true` ensures only decorated DTO properties are accepted
- `ResponseInterceptor` wraps all responses in consistent `{ success, data }` format
- Static assets served from `uploads/` directory

---

## 2. Root Module - app.module.ts

**File:** `src/app.module.ts`

```typescript
@Module({
  imports: [
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 60 }]),  // 60 req/min global
    ConfigModule.forRoot({ isGlobal: true }),                  // Env vars available everywhere
    CacheModule.registerAsync({                               // Redis cache
      isGlobal: true,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const host = config.get<string>('REDIS_HOST', 'localhost');
        const port = config.get<string>('REDIS_PORT', '6379');
        const password = config.get<string>('REDIS_PASSWORD');
        const auth = password ? `:${encodeURIComponent(password)}@` : '';
        return {
          stores: [createKeyv(`redis://${auth}${host}:${port}`, { namespace: 'khan' })],
          ttl: Number(config.get('CACHE_TTL_SECONDS', 3600)) * 1000,
        };
      },
    }),
    PrismaModule,           // Database connection
    UserModule,             // User management
    AuthModule,             // Authentication
    SeedModule,             // Database seeding
    OtpModule,              // OTP service
    CategoryModule,         // Categories
    ToolModule,             // Tools & availability
    PackageModule,          // Packages
    AdminModule,            // Admin operations
    BookingModule,          // Bookings & cart
    TechnicianAssignmentModule,  // Technician flow
    PaymentModule,          // Payments & wallets
    OwnerEarningModule,     // Owner earnings
  ],
  controllers: [],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],  // Global rate limiting
})
export class AppModule { }
```

**Key Points:**
- `ThrottlerGuard` applied globally via `APP_GUARD`
- Redis cache with `@nestjs/cache-manager` + `@keyv/redis`
- All modules imported here (NestJS dependency injection)

---

## 3. Enums (common/enums/)

**File:** `src/common/enums/enum_Roles.ts`
```typescript
export enum EnumRoles {
  CUSTOMER = 'CUSTOMER',
  TECHNICIAN = 'TECHNICIAN',
  OWNER = 'OWNER',
  ADMIN = 'ADMIN',
}
```

**File:** `src/common/enums/booking_status.ts`
```typescript
export enum BookingStatus {
  IN_CART = 'IN_CART',       // Items in cart, not confirmed
  CONFIRMED = 'CONFIRMED',   // Booking confirmed, awaiting handover
  ACTIVE = 'ACTIVE',         // Handed over, timer running
  RETURNED = 'RETURNED',     // All items returned
  CANCELLED = 'CANCELLED',   // Cancelled before handover
}
```

**File:** `src/common/enums/toolUnit_status.ts`
```typescript
export enum ToolUnitStatus {
  AVAILABLE = 'AVAILABLE',       // Ready for rent
  RENTED = 'RENTED',             // Currently rented
  MAINTENANCE = 'MAINTENANCE',   // Under maintenance
  LOST = 'LOST',                 // Lost or stolen
}
```

**File:** `src/common/enums/damage_Level.ts`
```typescript
export enum DamageLevel {
  NONE = 'NONE',       // No damage
  MINOR = 'MINOR',     // Minor damage
  MAJOR = 'MAJOR',     // Major damage (deposit forfeited)
}
```

**File:** `src/common/enums/payment_type.ts`
```typescript
export enum PaymentType {
  RENT = 'RENT',
  DEPOSIT = 'DEPOSIT',
  PROTECTION_FEE = 'PROTECTION_FEE',
  DELIVERY_FEE = 'DELIVERY_FEE',
  COLLECTION_FEE = 'COLLECTION_FEE',
  LATE_FEE = 'LATE_FEE',
  TECHNICIAN_FEE = 'TECHNICIAN_FEE',
  OWNER_PAYOUT = 'OWNER_PAYOUT',
  TECHNICIAN_PAYOUT = 'TECHNICIAN_PAYOUT',
  REFUND = 'REFUND',
  TOP_UP = 'TOP_UP',
}
```

**File:** `src/common/enums/technician_assignment_status.ts`
```typescript
export enum TechnicianAssignmentStatus {
  OPEN = 'OPEN',         // Waiting for technician
  ACCEPTED = 'ACCEPTED', // Technician accepted
  COMPLETED = 'COMPLETED', // Work completed
}
```

**File:** `src/common/enums/earning_status.ts`
```typescript
export enum EarningStatus {
  PENDING = 'PENDING',   // Earnings pending
  PAID = 'PAID',         // Paid to owner
}
```

**File:** `src/common/enums/cancel_reason.ts`
```typescript
export enum CancelReason {
  CUSTOMER_REQUEST = 'CUSTOMER_REQUEST',
  TOOL_UNAVAILABLE = 'TOOL_UNAVAILABLE',
  DELIVERY_NOT_POSSIBLE = 'DELIVERY_NOT_POSSIBLE',
  NO_SHOW = 'NO_SHOW',
}
```

**File:** `src/common/enums/delivery_method.ts`
```typescript
export enum DeliveryMethod {
  PICKUP = 'PICKUP',     // Customer picks up
  DELIVERY = 'DELIVERY', // Delivered to customer
}
```

**File:** `src/common/enums/return_method.ts`
```typescript
export enum ReturnMethod {
  SELF = 'SELF',           // Customer returns
  COLLECTION = 'COLLECTION', // Collected by admin
}
```

**File:** `src/common/enums/rental_type.ts`
```typescript
export enum RentalType {
  HOURLY = 'HOURLY',
  DAILY = 'DAILY',
}
```

**File:** `src/common/enums/user_status.ts`
```typescript
export enum UserStatus {
  ACTIVE = 'ACTIVE',
  BANNED = 'BANNED',
  PENDING = 'PENDING',
}
```

---

## 4. Auth Module (auth/)

### 4.1 JWT Strategy (auth/jwt.strategy.ts)
```typescript
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(private configService: ConfigService, private prisma: PrismaService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.get('JWT_ACCESS_SECRET'),
    });
  }

  async validate(payload: any) {
    // Check if session exists and is not revoked
    const session = await this.prisma.session.findUnique({
      where: { id: payload.sessionId },
    });
    if (!session || session.revokedAt) return null; // Deny if revoked

    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
    });
    if (!user || user.status === 'BANNED') return null; // Deny banned users

    return { id: user.id, role: user.role, sessionId: payload.sessionId };
  }
}
```

### 4.2 Auth Service (auth/auth.service.ts) - Key Methods
```typescript
// Login: verify phone + password, create session, return tokens
async login(dto: LoginDto) {
  const user = await this.prisma.user.findUnique({ where: { phone: dto.phone } });
  if (!user || user.status === 'BANNED') throw new UnauthorizedException();
  
  const valid = await bcrypt.compare(dto.password, user.password);
  if (!valid) throw new UnauthorizedException();

  // Create session
  const session = await this.prisma.session.create({
    data: { userId: user.id, refreshTokenHash: hash, expiresAt: ... }
  });

  // Generate tokens
  const accessToken = this.jwtService.sign({ sub: user.id, role: user.role, sessionId: session.id });
  const refreshToken = this.jwtService.sign({ sub: user.id, sessionId: session.id }, { expiresIn: '7d' });

  return { accessToken, refreshToken, user };
}

// Refresh: validate refresh token, rotate (new refresh token)
async refreshToken(dto: RefreshTokenDto) {
  // Verify refresh token, check session, generate new tokens
  // Old refresh token invalidated, new one issued
}
```

### 4.3 Roles Guard (common/guards/guards.roles.ts)
```typescript
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const roles = this.reflector.getAllAndOverride<EnumRoles[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!roles) return true; // No @Roles = any logged-in user

    const { user } = context.switchToHttp().getRequest();
    if (!user) return false; // No user = deny

    if (user.role === EnumRoles.ADMIN) return true; // ADMIN bypasses all

    return roles.includes(user.role); // Check if user's role is in allowed list
  }
}
```

### 4.4 Roles Decorator (common/decoraters/roles.decorater.ts)
```typescript
export const ROLES_KEY = 'roles';
export const Roles = (...roles: EnumRoles[]) => SetMetadata(ROLES_KEY, roles);
```

**Usage:** `@Roles(EnumRoles.ADMIN, EnumRoles.CUSTOMER)` on controller methods.

---

## 5. Booking Module (booking/)

### 5.1 Cart Service (booking/cart.service.ts) - Key Methods

**addToCart:**
```typescript
async addToCart(userId: number, dto: AddToCartDto) {
  // 1. Check tool exists and is active
  // 2. Find available unit (AVAILABLE status)
  // 3. Create cart item with 5-min expiry
  // 4. Reserve unit atomically (transaction)
  // C102: 5-minute cart reservation
}
```

**confirmBooking (C99):**
```typescript
async confirmBooking(userId: number, dto: ConfirmBookingDto) {
  // 1. Get user's cart items
  // 2. secureCart() - re-validate cart (C14)
  //    - Deactivated tool → remove from cart
  //    - Unit taken → swap for free unit
  //    - Package lost tool → split into single tools
  // 3. If cart changed → return 409 with changes
  // 4. Create booking with CONFIRMED status
  // 5. Convert units to RENTED
  // 6. Create technician assignment if requested
  // 7. All in one $transaction
}
```

**secureCart:**
```typescript
async secureCart(cart: Cart) {
  // Re-checks cart before confirm:
  // - Deactivated tool → remove line
  // - Copy taken → swap for free copy
  // - Package lost tool/copy → split into single tools at normal prices
  // Returns { removedTools, splitPackages, cart } if changed
}
```

### 5.2 Booking Service (booking/booking.service.ts)

**cancelBooking (C100):**
```typescript
async cancelBooking(userId: number, bookingId: number) {
  // 1. Check booking exists and is CONFIRMED
  // 2. Check within 30-min cancellation window
  // 3. Cancel booking, set status CANCELLED
  // 4. Return units to AVAILABLE
  // 5. Cancel technician request if exists (C42)
  // All in one transaction
}
```

### 5.3 Booking Admin Service (booking/booking-admin.service.ts)

**handover:**
```typescript
async handover(bookingId: number, dto: HandoverDto, images: Express.Multer.File[]) {
  // 1. Check booking is CONFIRMED
  // 2. Check business hours
  // 3. For each item: validate, swap unit if needed
  // 4. Set startTime = now, endTime = start + duration
  // 5. Create payments: RENT, DEPOSIT, PROTECTION_FEE, DELIVERY_FEE, COLLECTION_FEE, TECHNICIAN_FEE
  // 6. Create owner earnings
  // 7. Create inspection records
  // 8. All in $transaction
}
```

**returnItem (C98):**
```typescript
async returnItem(bookingId: number, itemId: number, dto: ReturnDto, image: Express.Multer.File) {
  // 1. Check booking is ACTIVE
  // 2. Check return time within business hours
  // 3. Calculate late fee (C30-C36):
  //    - Grace period (15 min) → 0
  //    - After grace: ceil(hours) * (dailyPrice / 24)
  // 4. Calculate deposit refund (C13, C23):
  //    - MAJOR damage → 0
  //    - MINOR without protection → 0
  //    - Otherwise → full deposit
  // 5. Create LATE_FEE payment row
  // 6. Create refund payment row
  // 7. Set unit to AVAILABLE (C98)
  // 8. If all items returned → booking status RETURNED
}
```

### 5.4 Pricing (booking/booking.pricing.ts)
```typescript
// Round to nearest 5 (C32, C84)
export function roundToNearest5(amount: number): number {
  return Math.round(amount / 5) * 5;
}

// Calculate late fee (C30-C36)
export function calculateLateFee(
  endTime: Date,
  actualReturnTime: Date,
  dailyPrice: number,
  graceMinutes: number
): number {
  const diffMs = actualReturnTime.getTime() - endTime.getTime();
  const delayMinutes = Math.floor(diffMs / (1000 * 60));
  if (delayMinutes <= graceMinutes) return 0;
  const billedHours = Math.ceil(delayMinutes / 60);
  return billedHours * (dailyPrice / 24);
}

// Calculate deposit refund (C13, C23)
export function calculateDepositRefund(
  deposit: number,
  damageLevel: DamageLevel,
  protectionFee: number
): number {
  if (damageLevel === 'MAJOR') return 0;
  if (damageLevel === 'MINOR' && protectionFee === 0) return 0;
  return deposit;
}
```

### 5.5 Booking Config (booking/booking-config.service.ts)
```typescript
@Injectable()
export class BookingConfigService {
  // Business hours from env (C81)
  getStoreOpenHour(): number { return Number(process.env.STORE_OPEN_HOUR || 7); }
  getStoreCloseHour(): number { return Number(process.env.STORE_CLOSE_HOUR || 22); }
  getCartReserveMinutes(): number { return Number(process.env.CART_RESERVE_MINUTES || 5); }
  getCancelDelayMinutes(): number { return Number(process.env.CANCEL_AND_TECH_DELAY_MIN || 30); }
  getReturnGraceMinutes(): number { return Number(process.env.RETURN_GRACE_MINUTES || 15); }
  
  // Check if time is within business hours
  isWithinBusinessHours(date: Date): boolean {
    const hour = date.getHours();
    return hour >= this.getStoreOpenHour() && hour < this.getStoreCloseHour();
  }
}
```

---

## 6. Tool Module

### 6.1 Tool Availability (tool/tool-availability.ts) - C95
```typescript
// Calculate real-time availability
export async function calculateAvailability(prisma: PrismaService, toolId: number): Promise<number> {
  // Count units with status AVAILABLE
  const availableUnits = await prisma.toolUnit.count({
    where: { toolId, status: 'AVAILABLE' }
  });

  // Subtract units held in active carts
  const cartHeldUnits = await prisma.cartItem.count({
    where: { toolId, expiresAt: { gt: new Date() } }
  });

  // Subtract units in active bookings
  const bookedUnits = await prisma.bookingItem.count({
    where: { toolId, booking: { status: { in: ['CONFIRMED', 'ACTIVE'] } } }
  });

  return Math.max(0, availableUnits - cartHeldUnits - bookedUnits);
}
```

### 6.2 Tool Service (tool/tool.service.ts)
```typescript
@Injectable()
export class ToolService {
  async findAll(query: FilterToolDto) {
    const skip = (query.page - 1) * query.limit;
    const [items, total] = await Promise.all([
      this.prisma.tool.findMany({
        where: { isActive: true },
        select: { id, name, hourlyPrice, dailyPrice, depositAmount, technicianFee, category: { select: { id, name } }, images: { where: { isPrimary: true }, take: 1, select: { id, imageUrl } } },
        orderBy: { name: 'asc' },
        skip,
        take: query.limit,
      }),
      this.prisma.tool.count({ where: { isActive: true } }),
    ]);
    return { items, total, page: query.page, totalPages: Math.ceil(total / query.limit) };
  }
}
```

---

## 7. User Module

### 7.1 User Service (user/user.service.ts)
```typescript
@Injectable()
export class UserService {
  async create(dto: CreateUserDto) {
    // Create user with hashed password
    const hashedPassword = await bcrypt.hash(dto.password, 12);
    const user = await this.prisma.user.create({
      data: { ...dto, password: hashedPassword, status: 'ACTIVE' }
    });
    // Auto-create wallet
    await this.prisma.wallet.create({ data: { userId: user.id, balance: 0, lockedBalance: 0 } });
    return user;
  }

  async block(userId: number) {
    // Ban user and revoke all sessions
    await this.prisma.user.update({ where: { id: userId }, data: { status: 'BANNED' } });
    await this.prisma.session.updateMany({ where: { userId }, data: { revokedAt: new Date() } });
  }
}
```

---

## 8. Category Module

### 8.1 Category Service (category/category.service.ts)
```typescript
@Injectable()
export class CategoryService {
  async findAll() {
    // Cached in Redis
    return this.cacheManager.get('categories') || await this.prisma.category.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' }
    });
  }

  async create(dto: CreateCategoryDto) {
    const category = await this.prisma.category.create({ data: dto });
    await this.cacheManager.del('categories'); // Invalidate cache
    return category;
  }
}
```

---

## 9. Package Module

### 9.1 Package Service (package/package.service.ts)
```typescript
@Injectable()
export class PackageService {
  async findAll() {
    return this.prisma.package.findMany({
      where: { isActive: true },
      include: { tools: { include: { tool: true } } }
    });
  }

  async create(dto: CreatePackageDto) {
    // Create package with associated tools
    return this.prisma.package.create({
      data: {
        ...dto,
        tools: { create: dto.tools.map(t => ({ toolId: t.toolId, quantity: t.quantity })) }
      }
    });
  }
}
```

---

## 10. Payment Module

### 10.1 Payment Service (payment/payment.service.ts)
```typescript
@Injectable()
export class PaymentService {
  async createPayment(data: CreatePaymentDto) {
    return this.prisma.payment.create({
      data: {
        ...data,
        amount: roundToNearest5(data.amount), // Round to nearest 5
      }
    });
  }

  async getBalance(userId: number) {
    const wallet = await this.prisma.wallet.findUnique({ where: { userId } });
    return { balance: wallet.balance, lockedBalance: wallet.lockedBalance };
  }

  async topUp(userId: number, amount: number) {
    // Add funds to wallet
    return this.prisma.wallet.update({
      where: { userId },
      data: { balance: { increment: amount } }
    });
  }
}
```

---

## 11. Owner Earning Module

### 11.1 Owner Earning Service (owner-earning/owner-earning.service.ts)
```typescript
@Injectable()
export class OwnerEarningService {
  async createEarning(ownerId: number, bookingItemId: number, amount: number, commissionRate: number) {
    return this.prisma.ownerEarning.create({
      data: { ownerId, bookingItemId, amount, commissionRateAtBooking: commissionRate, status: 'PENDING' }
    });
  }

  async payOwner(ownerId: number) {
    // Pay all pending earnings
    const earnings = await this.prisma.ownerEarning.findMany({
      where: { ownerId, status: 'PENDING' }
    });
    const total = earnings.reduce((sum, e) => sum + e.amount, 0);
    
    // Update earnings to PAID
    await this.prisma.ownerEarning.updateMany({
      where: { ownerId, status: 'PENDING' },
      data: { status: 'PAID', paidAt: new Date() }
    });

    // Create OWNER_PAYOUT payment record
    await this.prisma.payment.create({
      data: { type: 'OWNER_PAYOUT', amount: total, recipientUserId: ownerId, ... }
    });

    return { total, count: earnings.length };
  }
}
```

---

## 12. Technician Assignment Module

### 12.1 Technician Service (technician-assignment/technician-assignment.service.ts)
```typescript
@Injectable()
export class TechnicianAssignmentService {
  async findOpenRequests() {
    // Only show requests after 30-min delay (C100)
    const delayMinutes = Number(process.env.TECHNICIAN_REQUEST_DELAY_MINUTES || 30);
    const cutoff = new Date(Date.now() - delayMinutes * 60 * 1000);
    
    return this.prisma.technicianAssignment.findMany({
      where: { status: 'OPEN', createdAt: { lte: cutoff } },
      include: { booking: true }
    });
  }

  async accept(assignmentId: number, technicianId: number) {
    // Atomic accept - first come first served
    const result = await this.prisma.technicianAssignment.updateMany({
      where: { id: assignmentId, status: 'OPEN' },
      data: { status: 'ACCEPTED', technicianId, acceptedAt: new Date() }
    });
    
    if (result.count === 0) throw new ConflictException('Already accepted');
    
    // Check conflict of interest (C1, C68)
    const assignment = await this.prisma.technicianAssignment.findUnique({
      where: { id: assignmentId },
      include: { booking: { include: { items: { include: { tool: { include: { units: true } } } } } } }
    });
    
    // Technician cannot be owner of any unit in this booking
    const isOwner = assignment.booking.items.some(item => 
      item.tool.units.some(unit => unit.ownerId === technicianId)
    );
    if (isOwner) throw new ForbiddenException('Conflict of interest');
  }
}
```

---

## 13. Admin Settings

### 13.1 Admin Settings Service (admin/settings/admin-settings.service.ts)
```typescript
@Injectable()
export class AdminSettingsService {
  async update(key: string, value: number) {
    // Validate based on setting type
    if (key.includes('PERCENT') && (value < 0 || value > 100)) {
      throw new BadRequestException('Percent must be 0-100');
    }
    if (key === 'PRICE_PER_KM' || key === 'MINIMUM_DELIVERY_FEE') {
      if (value % 5 !== 0) throw new BadRequestException('Must be multiple of 5');
    }
    
    return this.prisma.setting.upsert({
      where: { key },
      update: { value, updatedAt: new Date() },
      create: { key, value }
    });
  }
}
```

---

## 14. Prisma Module

### 14.1 Prisma Service (prisma/prisma.service.ts)
```typescript
@Injectable()
export class PrismaService extends PrismaClient {
  constructor() {
    super();
  }

  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
```

---

## 15. Common Utilities

### 15.1 Response Interceptor (common/interceptors/response.interceptor.ts)
```typescript
@Injectable()
export class ResponseInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    return next.handle().pipe(
      map(data => ({ success: true, data }))
    );
  }
}
```

### 15.2 Serializable Transaction (common/utils/serializable-transaction.ts)
```typescript
export async function serializableTransaction<T>(
  prisma: PrismaService,
  fn: (tx: Prisma.TransactionClient) => Promise<T>
): Promise<T> {
  return prisma.$transaction(fn, { isolationLevel: 'Serializable' });
}
```

---

## 16. OTP Module

### 16.1 OTP Service (otp/otp.service.ts)
```typescript
@Injectable()
export class OtpService {
  async sendOtp(phone: string) {
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    // Store OTP with expiry (5 min)
    await this.cacheManager.set(`otp:${phone}`, otp, 300000);
    // Send via SMS API
    await this.smsService.send(phone, `Your OTP is: ${otp}`);
    return { message: 'OTP sent' };
  }

  async verifyOtp(phone: string, otp: string) {
    const stored = await this.cacheManager.get(`otp:${phone}`);
    if (stored !== otp) throw new BadRequestException('Invalid OTP');
    await this.cacheManager.del(`otp:${phone}`);
    return true;
  }
}
```

---

## 17. Seed Module

### 17.1 Seed Service (seed/seed.service.ts)
```typescript
@Injectable()
export class SeedService {
  async seed() {
    // Create admin user
    await this.prisma.user.upsert({
      where: { phone: '+963988133299' },
      update: {},
      create: { phone: '+963988133299', password: hashedPassword, role: 'ADMIN', firstName: 'Admin', lastName: 'User' }
    });

    // Create customer user
    await this.prisma.user.upsert({
      where: { phone: '+963922222222' },
      update: {},
      create: { phone: '+963922222222', password: hashedPassword, role: 'CUSTOMER', firstName: 'Customer', lastName: 'User' }
    });

    // Create owner user
    await this.prisma.user.upsert({
      where: { phone: '+963933333333' },
      update: {},
      create: { phone: '+963933333333', password: hashedPassword, role: 'OWNER', firstName: 'Owner', lastName: 'User' }
    });

    // Create categories, tools, packages, settings...
    // Delete unused settings (GRACE_PERIOD_MINUTES, MINOR_DAMAGE_PERCENT)
  }
}
```

---

## Summary of Key Files

| File | Purpose | Key Functions |
|------|---------|---------------|
| `main.ts` | Entry point | Bootstrap, pipes, interceptors, static assets |
| `app.module.ts` | Root module | Import all modules, global guards |
| `auth/auth.service.ts` | Authentication | login, register, refresh, logout |
| `auth/jwt.strategy.ts` | JWT validation | validate payload, check session |
| `common/guards/guards.roles.ts` | Authorization | RolesGuard, ADMIN bypass |
| `booking/cart.service.ts` | Cart management | addToCart, confirm, secureCart |
| `booking/booking.service.ts` | Booking CRUD | cancel, details, list |
| `booking/booking-admin.service.ts` | Admin booking ops | handover, return, cancel, no-show |
| `booking/booking.pricing.ts` | Financial calculations | roundToNearest5, calculateLateFee, calculateDepositRefund |
| `tool/tool-availability.ts` | Availability calc | C95 real-time calculation |
| `payment/payment.service.ts` | Wallet & payments | topUp, createPayment, getBalance |
| `owner-earning/owner-earning.service.ts` | Owner payouts | createEarning, payOwner |
| `technician-assignment/technician-assignment.service.ts` | Tech flow | findOpen, accept, complete, pay |
| `admin/settings/admin-settings.service.ts` | Settings | update with validation |
| `prisma/prisma.service.ts` | DB connection | connect, disconnect |
| `seed/seed.service.ts` | Database seeding | Create users, tools, settings |

---

**Developed with ❤️ by Khan Team Sanad**