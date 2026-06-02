# BigBros Prisma Schema

This schema defines the data models for the BigBros security/escort application, updated to include all identified screens and features from the Figma design.

## Current E4 Pricing Indexes

The active Prisma schema in `api/prisma/schema.prisma` includes `CompanyPricing @@index([tierCode, vehicleCategoryCode])`. E4.3 uses that composite index for the marketplace-average lookup:

```sql
AVG(hourlyRateMinor)
FROM CompanyPricing
WHERE tierCode = $1
  AND vehicleCategoryCode = $2
  AND company has at least one CompanyBranch(regionCode = $3)
```

When no rows match the region-scoped marketplace query, pricing falls back to `GuardTier.baseHourlyRateMinor + VehicleCategory.baseHourlyRateMinor`.

## Current E5 Dispatch Indexes

The active Prisma schema in `api/prisma/schema.prisma` includes dispatch-supporting indexes:

- `Guard @@index([branchId, isOnline, tierCode])`
- `Guard @@index([companyId, status])`
- GiST geography indexes from the E1 PostGIS migration on guard/vehicle `location`
- `Vehicle @@index([companyId, categoryCode, isAvailable])`

E5.2 uses these indexes for the eligible-guards query: PostGIS radius prefilter, `isOnline=true`, `status=VERIFIED`, matching `tierCode`, enough same-company qualifying guards for `guardCount`, and at least one matching available vehicle.

```prisma
// This is your Prisma schema file,
// learn more about it in the docs: https://pris.ly/d/prisma-schema

generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql" // or "mysql"
  url      = env("DATABASE_URL")
}

// Enums
enum UserRole {
  USER
  COMPANY_ADMIN
  ADMIN
}

enum ServiceCategory {
  HOME_SECURITY
  ESCORT
}

enum BookingStatus {
  PENDING
  ACCEPTED
  ON_WAY      // "Searching Your Location" / "Arriving"
  IN_PROGRESS
  COMPLETED
  CANCELLED
}

enum PaymentStatus {
  PENDING
  SUCCESS
  FAILED
}

enum TransactionType {
  DEPOSIT
  PAYMENT
  REFUND
}

enum AddressLabel {
  HOME
  WORK
  OTHER
}

// Models

model User {
  id          String    @id @default(uuid())
  email       String    @unique
  password    String
  fullName    String
  phoneNumber String?
  age         Int?
  role        UserRole  @default(USER)
  avatarUrl   String?
  
  walletBalance Float   @default(0.0)

  createdAt   DateTime  @default(now())
  updatedAt   DateTime  @updatedAt

  // Relations
  company          Company?  // If user is a company admin
  bookings         Booking[] // Bookings made by this user
  reviews          Review[]
  messagesSent     Message[] @relation("Sender")
  messagesReceived Message[] @relation("Receiver")
  savedAddresses   SavedAddress[]
  paymentMethods   PaymentMethod[]
  notifications    Notification[]
  walletTransactions WalletTransaction[]
}

model SavedAddress {
  id        String       @id @default(uuid())
  name      String       // e.g. "My Home"
  address   String
  label     AddressLabel @default(OTHER)
  latitude  Float?
  longitude Float?
  
  userId    String
  user      User         @relation(fields: [userId], references: [id])
}

model PaymentMethod {
  id        String   @id @default(uuid())
  type      String   // e.g. "Credit Card"
  last4     String   // Last 4 digits
  brand     String?  // e.g. "Visa", "Mastercard"
  token     String   // Payment gateway token
  expiry    String?  // MM/YY
  
  userId    String
  user      User     @relation(fields: [userId], references: [id])
  
  createdAt DateTime @default(now())
}

model Notification {
  id        String   @id @default(uuid())
  title     String
  body      String
  isRead    Boolean  @default(false)
  type      String?  // e.g. "BOOKING_UPDATE", "PROMO"
  
  userId    String
  user      User     @relation(fields: [userId], references: [id])
  
  createdAt DateTime @default(now())
}

model WalletTransaction {
  id          String          @id @default(uuid())
  amount      Float
  type        TransactionType
  description String?
  
  userId      String
  user        User            @relation(fields: [userId], references: [id])
  
  bookingId   String?
  booking     Booking?        @relation(fields: [bookingId], references: [id])

  createdAt   DateTime        @default(now())
}

model Company {
  id                 String   @id @default(uuid())
  name               String   // "Registered Business Name"
  registrationNumber String   // "Company Registration Number"
  address            String   // "Office Address"
  phoneNumber        String
  licenseImageUrl    String?  // "License/ID Upload"
  description        String?
  rating             Float    @default(0.0)
  reviewCount        Int      @default(0)
  
  userId             String   @unique // Link to the User account managing this company
  user               User     @relation(fields: [userId], references: [id])

  createdAt          DateTime @default(now())
  updatedAt          DateTime @updatedAt

  // Relations
  guards      Guard[]
  guardTiers  GuardTier[] // e.g. Standard, Armed
  vehicles    Vehicle[]
  bookings    Booking[]
  reviews     Review[]
}

model GuardTier {
  id          String   @id @default(uuid())
  name        String   // e.g. "Standard", "Armed", "VIP"
  hourlyRate  Float
  description String?
  
  companyId   String
  company     Company  @relation(fields: [companyId], references: [id])
  
  bookings    Booking[]
}

model Guard {
  id          String   @id @default(uuid())
  fullName    String
  age         Int?
  experience  Int      // Years of experience
  cnic        String?  // "CNIC/ID"
  imageUrl    String?
  isAvailable Boolean  @default(true)
  
  companyId   String
  company     Company  @relation(fields: [companyId], references: [id])

  // Explicit many-to-many relationship for Guard <-> Booking could be managed via a join table
  // For simplicity here, we assume a guard can be assigned to bookings via a relation or join table logic.
  // Prisma doesn't support implicit M-N with extra fields easily, so usually a join model is better if we need to track assignment details.
  assignedBookings BookingGuard[]
  
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
}

model Vehicle {
  id          String   @id @default(uuid())
  model       String   // e.g., "Toyota Land Cruiser"
  imageUrl    String?
  hourlyRate  Float    // e.g., $35/hour
  description String?
  
  companyId   String
  company     Company  @relation(fields: [companyId], references: [id])

  bookings    Booking[]
  
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
}

model Booking {
  id              String          @id @default(uuid())
  serviceCategory ServiceCategory @default(ESCORT)
  
  // Location
  pickupLocation  String
  dropoffLocation String?         // Optional for Home Security
  pickupLat       Float?
  pickupLng       Float?
  dropoffLat      Float?
  dropoffLng      Float?

  // Schedule
  scheduledDate   DateTime
  scheduledTime   DateTime      
  durationHours   Int
  
  // Requirements
  guardCount      Int
  guardTierId     String?
  guardTier       GuardTier?    @relation(fields: [guardTierId], references: [id])
  
  vehicleId       String?
  vehicle         Vehicle?      @relation(fields: [vehicleId], references: [id])

  // Cost breakdown (snapshots)
  hourlyRate      Float         // Base rate per guard
  vehicleRate     Float?
  subtotal        Float
  tax             Float
  serviceFee      Float
  totalAmount     Float
  
  status          BookingStatus @default(PENDING)

  // Relations
  userId          String
  user            User          @relation(fields: [userId], references: [id])
  
  companyId       String
  company         Company       @relation(fields: [companyId], references: [id])
  
  // Specific guards assigned
  assignedGuards  BookingGuard[]
  
  payment         Payment?
  review          Review?
  messages        Message[]     
  transactions    WalletTransaction[]

  createdAt       DateTime      @default(now())
  updatedAt       DateTime      @updatedAt
}

// Join table for Booking <-> Guard to allow multiple guards per booking
model BookingGuard {
  id        String   @id @default(uuid())
  bookingId String
  booking   Booking  @relation(fields: [bookingId], references: [id])
  guardId   String
  guard     Guard    @relation(fields: [guardId], references: [id])

  assignedAt DateTime @default(now())
}

model Payment {
  id            String        @id @default(uuid())
  amount        Float
  status        PaymentStatus @default(PENDING)
  method        String?       // "Credit Card", "Wallet"
  paymentMethodId String?     // Link to stored PaymentMethod
  transactionId String?       // Gateway ID
  
  bookingId     String        @unique
  booking       Booking       @relation(fields: [bookingId], references: [id])

  createdAt     DateTime      @default(now())
}

model Review {
  id        String   @id @default(uuid())
  rating    Int      // 1-5 stars
  comment   String?
  
  userId    String
  user      User     @relation(fields: [userId], references: [id])
  
  companyId String
  company   Company  @relation(fields: [companyId], references: [id])
  
  bookingId String   @unique
  booking   Booking  @relation(fields: [bookingId], references: [id])

  createdAt DateTime @default(now())
}

model Message {
  id        String   @id @default(uuid())
  content   String
  isRead    Boolean  @default(false)
  type      String   @default("TEXT") // TEXT, IMAGE, etc.
  
  senderId  String
  sender    User     @relation("Sender", fields: [senderId], references: [id])
  
  receiverId String
  receiver   User     @relation("Receiver", fields: [receiverId], references: [id])
  
  bookingId String?
  booking   Booking? @relation(fields: [bookingId], references: [id])

  createdAt DateTime @default(now())
}
```
