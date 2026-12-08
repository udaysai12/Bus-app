# LSD Travels — Bus Ticket Booking Platform

A full-stack luxury bus ticket booking platform built with **Flutter**, **Node.js + Express + TypeScript**, **PostgreSQL + Prisma**, **Socket.IO**, and a **React + TypeScript Admin Dashboard**.

---

## Project Structure

```text
Bus_project/
├── backend/              # Node.js + Express + TypeScript + Prisma + Socket.IO REST API
├── mobile/               # Flutter mobile app (feature-first modular Clean Architecture)
├── admin/                # React + TypeScript + Vite operations dashboard
├── docker-compose.yml    # PostgreSQL 16 + Backend + Admin container stack
└── .env.example          # Environment configuration template
```

---

## 1. Quick Start with Docker

```bash
cp .env.example backend/.env
docker compose up --build -d
```

Once running:
- **Backend API:** `http://localhost:4000/api/v1`
- **Swagger / OpenAPI Docs:** `http://localhost:4000/api/docs`
- **Health Check:** `http://localhost:4000/health`
- **Admin Dashboard:** `http://localhost:5173`

---

## 2. Local Development Setup

### A. PostgreSQL & Backend
```bash
cd backend
cp ../.env.example .env
npm install
npx prisma generate
npx prisma migrate dev --name init
npm run prisma:seed
npm run dev
```

Default seeded credentials (development only):
- **Customer:** `traveler@lsdtravels.com` / `Travel@123` (Mock OTP: `123456`)
- **Admin:** `admin@lsdtravels.com` / `Admin@12345`

### B. Admin Dashboard
```bash
cd admin
npm install
npm run dev
```

### C. Flutter Mobile App
```bash
cd mobile
flutter pub get
flutter run --dart-define=API_BASE_URL=http://10.0.2.2:4000/api/v1 --dart-define=SOCKET_URL=http://10.0.2.2:4000
```

> Use `10.0.2.2` on Android emulators or your machine's LAN IP (e.g., `http://192.168.1.10:4000/api/v1`) when testing on a physical Android device.

### D. Building the Android APK
```bash
cd mobile
flutter build apk --release --dart-define=API_BASE_URL=http://10.0.2.2:4000/api/v1 --dart-define=SOCKET_URL=http://10.0.2.2:4000
```
Output APK: `mobile/build/app/outputs/flutter-apk/app-release.apk`

---

## 3. Running Tests

### Backend Unit & Concurrency Integration Tests
```bash
cd backend
npm run lint
npm test
```
> Note: `tests/bookingFlow.test.ts` exercises concurrent seat locking (two users attempting to lock the same seat simultaneously), payment failure seat release, coupon validation, and cancellation refunds against a live PostgreSQL instance at `DATABASE_URL`.

### Flutter Static Analysis & Widget/Domain Tests
```bash
cd mobile
flutter analyze
flutter test
```

---

## 4. Architecture Highlights

- **Concurrency-Safe Seat Locking:** `POST /api/v1/schedules/:scheduleId/reservations` acquires a PostgreSQL row lock (`SELECT ... FOR UPDATE`), validates availability against confirmed `booking_seats` and active `seat_reservations`, creates a 10-minute lock with an `Idempotency-Key`, and emits `seat:locked` / `seat:released` / `seat:booked` over Socket.IO. Expired locks are cleaned automatically by `src/workers/reservationExpiry.worker.ts`.
- **3D-Ready Seat Layout Schema:** Every `Seat` stores both 2D coordinates (`row`, `column`, `deck`) and 3D spatial properties (`posX`, `posY`, `posZ`, `rotationY`, `width`, `height`, `depth`). Flutter's `SeatSelectionService` and `SeatLayoutViewport` abstract interface decouple selection state from `SeatMap2DRenderer` so a future 3D renderer (`flutter_unity_widget` or `o3d`) can be plugged in cleanly.
- **Cloudflare R2 & Payment Abstraction:** `src/config/r2.ts` uploads generated PDF tickets and fleet assets to Cloudflare R2 via S3-compatible APIs with automatic local fallback (`uploads/`) when `R2_ENABLED=false`. `payments.service.ts` supports both Mock Gateway simulation and Razorpay HMAC signature verification.
