# LSD Travels — Implemented Platform Features Reference

This document details all implemented features across the **Backend (`backend/`)**, **Admin Web Console (`admin/`)**, and **Flutter Mobile App (`mobile/`)**.

---

## 1. Platform Architecture & Tech Stack

| Layer | Technology & Highlights |
| :--- | :--- |
| **Backend API** | Node.js, Express, TypeScript, Prisma ORM (`prisma/schema/`), Zod validation, JWT access/refresh token rotation, Helmet, Rate Limiting, Swagger OpenAPI (`/api/docs`) |
| **Database & Cache** | PostgreSQL (multi-file Prisma schema: `00_base.prisma` – `04_payments_growth.prisma`), Redis (`redisCache` fail-open caching & rate-limit store) |
| **Realtime Engine** | Socket.IO (`socket.ts`) powering live seat holds, bookings, conductor boarding updates, trip chat, driver GPS telemetry, and incident broadcasts |
| **Admin Portal** | Next.js 15 App Router, React, Tailwind CSS, Lucide icons, Axios (`apiClient`), role-guarded routes |
| **Mobile App** | Flutter (Riverpod, GoRouter, GetIt, Dio, Socket.IO Client, `qr_flutter`, `mobile_scanner`, `url_launcher`, PDF/Share) |

---

## 2. Role-Based Access Control (RBAC) & Multi-Operator Tenancy

### Supported User Roles (`UserRole` enum)
- `CUSTOMER`: Standard passenger mobile app access (`/home`, `/bookings`, `/offers`, `/profile`). Blocked from `/conductor/*`, `/driver/*`, and `/admin/*`.
- `CONDUCTOR`: Admin-provisioned crew role routed directly to `/conductor/trips` (`ConductorTripsScreen`). Blocked from customer/admin routes.
- `DRIVER`: Admin-provisioned driver role routed directly to `/driver/trips` (`DriverTripsScreen`).
- `COUNTER_STAFF`: Branch/counter booking desk staff (`POST /api/v1/counter/bookings`, `/shift-summary`).
- `OPERATOR_ADMIN`: Operator-scoped admin restricted to their own `operatorId` across fleet, schedules, crew, ledger, and bookings (`getScopedOperatorId`).
- `ADMIN` / `SUPER_ADMIN`: Platform-wide operations, multi-operator onboarding, KYC verification, commission configuration, settlements, and audit logs.

### Multi-Operator Tenancy & Governance
- **Operators & KYC (`finance.service.ts` / `finance.routes.ts`):**
  - Onboard new `BusOperator` accounts with optional `OPERATOR_ADMIN` login (`POST /api/v1/admin/operators`).
  - Configure `commissionRate`, `subscriptionPlan`, `gstNumber`, `panNumber`, and `kycStatus` (`PENDING`, `APPROVED`, `REJECTED`).
  - Upload and review `OperatorDocument` KYC records (`POST /admin/operators/:id/documents`, `PATCH /admin/operator-documents/:docId`).
- **Branches & Counters:** Create physical `Branch` locations and `Counter` terminals per operator (`GET/POST /admin/branches`, `POST /admin/counters`).

---

## 3. Passenger Mobile Application Features (`mobile/`)

### A. Authentication & Profile (`features/authentication/`, `features/profile/`)
- **Onboarding & Splash:** Animated splash session restoration + onboarding carousel.
- **Password & OTP Auth:** Login/Register via Email or Phone (`+ OTP` verification), Forgot Password & Reset Password flows (`POST /api/v1/auth/*`).
- **Profile & Emergency Info:** Edit Full Name, Gender, DOB, Email/Phone, Profile Photo upload/removal (`POST/DELETE /users/me/avatar`), Emergency Contact (`emergencyContactName`, `emergencyContactPhone`), Dark/Light theme switcher, Saved Travelers CRUD (`SavedPassengersScreen`), Notifications Center, Support & FAQs (`SupportScreen`), and Legal/Privacy screen.
- **Loyalty & Referrals (`GET /users/me/loyalty`, `POST /users/me/referral`):** View loyalty points earned (`1` point per ₹100 spent on confirmed bookings), copy unique `referralCode`, and redeem friend referral codes (+100/+150 bonus credits in `LoyaltyTransaction`).

### B. Bus Search, Round-Trip & Coach Details (`features/search/`, `features/locations/`)
- **City Search & History:** Popular cities, recent searches, origin/destination picker (`LocationPickerScreen`), and swap cities.
- **Filters & Sorting:** Departure slot (`NIGHT`, `MORNING`, `AFTERNOON`, `EVENING`), AC/Non-AC, Sleeper/Seater, Women-friendly, minimum rating, fare range, operator, and amenities.
- **Round-Trip Smart Suggestions (`GET /api/v1/search/return-options`):** Fetches outbound trips alongside reverse-route return suggestions grouped by **Same Operator**, **Lowest Fare**, and **Best Rated**.
- **Verified Bus Photo Gallery:** `Bus.photoManifest` supports categorized tags (`FRONT`, `SIDE`, `REAR`, `INTERIOR`, `BERTH`, `WASHROOM`) with `isActual` verified indicator and verification timestamp.

### C. Seat Selection, Segment Inventory & Dynamic Pricing (`features/seat_selection/`, `features/booking_summary/`)
- **Real-Time 2D Upper/Lower Deck Map (`SeatMap2DRenderer`):**
  - Subscribes to Socket.IO (`schedule:<scheduleId>`) for instant `seat:locked`, `seat:booked`, and `seat:released` updates plus soft-hold preview syncing.
  - Handles `AVAILABLE`, `OCCUPIED`, `LOCKED_BY_ME`, `LOCKED_BY_OTHER`, `BLOCKED` (operator/admin hold), and `NON_SEAT` architectural slots (`DRIVER_CABIN`, `STAIRCASE`, `TOILET`, `EXIT`) safely via `SeatModel`.
- **Segment-Based Overlap Prevention:** `BookingSeat`, `SeatReservation`, and `SeatBlock` track `fromStopOrder` and `toStopOrder` under Postgres `FOR UPDATE OF bs` locks (`segmentsOverlap`: `aFrom < bTo && bFrom < aTo`), preventing overlapping double bookings while allowing disjoint route segments to share a seat.
- **Booking Cutoff Enforcement:** Rejects online seat locks within `BusSchedule.bookingCutoffMinutes` of departure (`BOOKING_CUTOFF_PASSED`).
- **Dynamic Pricing Engine (`pricing.service.ts`):** Applies active `FareRule` multipliers/deltas (by operator, route, seat class, occupancy %, and days before departure), `FestivalCalendar` surges, and min/max fare guardrails, with persisted `FareQuote` snapshots (`POST /api/v1/pricing/quote`).
- **Coupons 2.0 (`coupons.service.ts`):** Supports operator/route/channel/seat-type eligibility, campaign `maxTotalBudget` tracking (`spentBudget`), per-user redemption limits (`perUserLimit`), and `firstBookingOnly` checks.
- **Tax/GST & Notes:** Stores optional `gstNumber`, `gstCompanyName`, and `assistanceNotes` on `Booking`.

### D. Payments, Webhooks, E-Tickets & Post-Booking (`features/payments/`, `features/booking_confirmation/`, `features/my_bookings/`)
- **Booking & Payment Flow:**
  - 10-minute server-side seat reservation (`SeatReservation`) with idempotency keys (`idempotencyKey`) and background expiry cleanup.
  - Supports `MOCK` and `RAZORPAY` gateway order creation & signature verification (`POST /payments/create`, `POST /payments/verify`), plus pending-payment resumption directly from My Bookings & Booking Details (`Continue Payment`).
  - **Round-Trip Dual-Leg Checkout (`POST /api/v1/bookings/round-trip`):** Links outbound & return bookings via `roundTripGroupId` with partial-failure recovery reporting.
  - **Signed Payment Webhook (`POST /api/v1/payments/webhook`):** Verifies `X-Razorpay-Signature` HMAC-SHA256 (`crypto.timingSafeEqual`), confirms bookings idempotently, generates `qrToken`, updates coupon spend, awards loyalty points, and writes ledger entries.
- **Cryptographic Boarding QR & PDF E-Ticket (`TicketQrCard`, `ticketPdf.service.ts`):**
  - Generates HMAC-SHA256 signed `qrToken` (`lsdqr.<payload>.<signature>`) on confirmation, rendered via `QrImageView` on `BookingConfirmationScreen` and `BookingDetailScreen`, alongside printable/shareable PDF tickets.
- **Ticket Cancellations & Proportional Refunds (`cancellations.service.ts`):**
  - Full or partial seat cancellation with time-slab fee calculation (`10%`, `25%`, `50%`, `100%`), proportional coupon discount reversal when `discountAmount > 0`, `Refund` creation, `REFUND_DEBIT` ledger entry, and immediate Socket.IO `seat:released` broadcast.
- **Self-Service Reschedule (`POST /api/v1/bookings/:bookingId/reschedule`):** Switch a confirmed booking to an alternate departure schedule on the route (atomically releases old seats, confirms new seats with fresh PNR & QR, logs `rescheduledFromBookingId`).
- **Honest Live GPS Tracking (`GET /schedules/:scheduleId/tracking`):** Reads latest `GpsLocation` telemetry and `TripIncident`s; reports `telemetryAvailable`, `staleSeconds`, and explicit `isStale` / `staleWarning` notices if telemetry has not started or is older than 180 seconds.
- **Family Journey Share (`POST /bookings/:id/share`, `GET /journey-share/:token`):** Generates 48-hour tokenized public tracking links.
- **Luggage QR Tags (`POST/GET /bookings/:id/luggage-tags`):** Generates `LUG-...` baggage verification QR tags viewable on `BookingDetailScreen`.
- **Real-Time Passenger ↔ Conductor Chat (`TripChatScreen`, `/bookings/:id/chat`):** Socket.IO (`trip-chat:<bookingId>`) 1:1 messaging scoped strictly to the booking passenger, assigned trip conductor, and admins.

---

## 4. Conductor Operations App (`mobile/lib/features/conductor/` & `backend/src/modules/conductor/`)

- **Dedicated Conductor Workspace (`ConductorTripsScreen`):** Displays assigned schedules with live **Booked**, **Came (Boarded)**, **Remaining**, and **Available** counts.
- **QR Camera & Manual PNR Verification (`ConductorTripDetailScreen`):**
  - Uses `mobile_scanner` camera barcode/QR detection + manual PNR/QR entry (`POST /conductor/tickets/verify-qr`).
  - Records every scan in `TicketScan` (`VALID`, `ALREADY_BOARDED`, `CANCELLED`, `WRONG_TRIP`, `INVALID`) and marks passenger seats `BOARDED` (`CAME`).
- **Live 2D Conductor Seat Map:** Visualizes every seat in 5 states (`AVAILABLE`, `BOARDED`, `REMAINING`, `NO_SHOW`, `LOCKED`) with real-time Socket.IO `boarding:updated` sync; tapping booked seats opens quick actions (`Mark Came`, `Did Not Come`, `Call`, `Chat`).
- **Remaining Passengers Manifest:** Filterable (`Remaining`, `Came`, `All`) showing pickup stop/time, phone/email, direct `tel:` dialer launch, and in-app `TripChatScreen`.
- **Onboard Walk-In Ticketing & Shift Close:** Conductors can tap any vacant `AVAILABLE` seat to book walk-in passengers onboard (`POST /conductor/trips/:id/onboard-booking` via `CASH` or `UPI`), auto-marking them `BOARDED`, and view cash/UPI handover totals (`GET /conductor/trips/:id/shift-close`).
- **Offline Sync Queue (`POST /conductor/sync-events`):** Replays queued `VERIFY_QR` and `MARK_BOARDING` actions idempotently using `DeviceSyncEvent.idempotencyKey`.

---

## 5. Driver Operations App (`mobile/lib/features/driver/` & `backend/src/modules/driver/`)

- **Driver Duty Dashboard (`DriverTripsScreen`, `GET /driver/trips`):** Lists schedules assigned via `TripAssignment.driverId`.
- **Pre-Trip Vehicle Inspection (`POST /driver/trips/:id/inspection`):** Checklist covering brakes, tires, lights/emergency exit, first aid/fire extinguisher, odometer reading, and notes (`VehicleInspection`).
- **Trip Lifecycle & GPS Broadcasting:** Start/complete trip status (`BOARDING`, `IN_TRANSIT`, `COMPLETED`) and publish live GPS pings (`POST /driver/trips/:id/gps` emitting `trip:location` over Socket.IO).
- **SOS & Incident Reporting (`POST /driver/trips/:id/incidents`):** Report `DELAY`, `BREAKDOWN`, `PASSENGER_ISSUE`, or `ACCIDENT` alerts with estimated delay minutes (`emitTripIncident`).

---

## 6. Admin & Operations Web Console (`admin/src/app/(admin)/`)

- **Overview (`/dashboard`):** Platform KPIs (bookings, cancelled, upcoming trips, active buses, revenue) & recent bookings table.
- **Fleet & Schedules (`/fleet`):** Create/edit/deactivate coaches with category, axle type, amenities, policies, create bus schedules, and assign Conductors (`SchedulesTable`).
- **Operations (`/operations`):**
  - `?tab=bookings`: PNR search & admin booking cancellation.
  - `?tab=offers`: Coupons CRUD + promotional notification broadcast.
  - `?tab=users`: User directory & booking counts.
  - `?tab=conductors`: Provision conductor logins, copy credentials, reset passwords, enable/disable accounts (`ConductorsSection`).
  - `?tab=reports`: Revenue & operator performance summary.
- **Counter POS Desk (`/counter`):** Interactive live seat grid for shared inventory, boarding/dropping selection, Cash/UPI/Card walk-in ticketing, printable receipt summary, and live daily shift cash vs. digital totals.
- **Layout Designer & Live Control (`/designer`):**
  - Interactive **2D Layout Designer** grid supporting `SEAT` sleeper/seater slots plus `DRIVER_CABIN`, `STAIRCASE`, `TOILET`, and `EMPTY` aisles, with version-lock protection when sold bookings exist (`PUT /admin/seat-layouts/:id`).
  - **Live Seat Blocking & Bus Replacement:** Block/unblock seats with audit reasons (`POST /admin/schedules/:id/seat-blocks`, `DELETE /admin/seat-blocks/:id`) and swap coaches with automatic seat remapping + passenger notifications (`POST /admin/schedules/:id/replace-bus`).
  - **Verified Bus Photo Gallery:** Manage categorized `FRONT`/`SIDE`/`REAR`/`INTERIOR`/`BERTH`/`WASHROOM` images (`PATCH /admin/buses/:id/photos`).
  - **Live GPS Telemetry & Incident Console:** Monitor GPS freshness (`LIVE` vs `STALE`) and resolve driver/crew incidents (`PATCH /admin/incidents/:id`).
- **Tenancy, Dynamic Pricing & Finance (`/finance`):**
  - **Operators & KYC:** Onboard bus operators + operator admins, approve KYC status, update commission rates.
  - **Dynamic Pricing & Festivals:** Create/delete `FareRule` surge/cap rules and `FestivalCalendar` date multipliers.
  - **Immutable Ledger & Settlements:** View `LedgerEntry` transactions (`BOOKING_CREDIT`, `COMMISSION_DEBIT`, `REFUND_DEBIT`, `COUNTER_CASH_IN`, `OPERATOR_SETTLEMENT`), generate 30-day `OperatorSettlement` batches, and mark settlements paid.
  - **Audit Logs:** Review admin action trail (`AuditLog`).

---

## 7. Automated Test Suites Verified in Codebase
- **Backend (`backend/tests/`):**
  - `tests/unit.test.ts` — Health check, PNR/Ref/OTP generators, cancellation slabs, RBAC 401 checks, Zod validation, 404/JSON error handling, DB `P1001` 503 handling, Redis fail-open.
  - `tests/conductor.test.ts` — Signed QR roundtrip & tamper rejection, `requireConductor` RBAC, HTTP `/conductor/trips` & `/admin/conductors` role isolation.
  - `tests/phases.test.ts` — Operator tenancy scoping, `/driver` & `/counter` RBAC, HMAC webhook verification, segment overlap & booking cutoff logic, dynamic pricing rules + festival surge + max cap guardrails.
- **Mobile (`mobile/test/`):**
  - `test/conductor_test.dart` — Role routing (`CONDUCTOR` vs `CUSTOMER`), `/conductor/trips` redirect guard, `ConductorTripsScreen`, `ConductorTripDetailScreen`, `TicketQrCard`, `TripChatScreen`.
  - `test/phases_test.dart` — `SeatModel` `BLOCKED`/`NON_SEAT` non-selectability, `DRIVER` routing & `/driver/trips` redirect guard, `DriverTripsScreen`.
  - `test/auth_flow_test.dart`, `test/navigation_test.dart`, `test/services_test.dart`, `test/support_profile_test.dart`, `test/responsive_screens_test.dart`.
  - `test/new_features_test.dart` — Telugu/Hindi/English `AppStrings`, travel insurance fare calculation (`₹15/seat`), `ConductorOfflineService` encrypted manifest verification + offline queue, `SeatFareBreakdownSheet`, and `LiveBusOsmMap`.

---

## 8. Enterprise & Remaining Spec Additions
- **Interactive Live Bus Map & Auto GPS (`live_bus_osm_map.dart`, `driver_provider.dart`):** OpenStreetMap live telemetry map for passengers & drivers + continuous `geolocator` distance-filtered background GPS streaming (`Auto GPS: ON/OFF`).
- **Encrypted Offline Conductor Queue (`conductor_offline_service.dart`):** `FlutterSecureStorage` encrypted manifest cache, offline PNR/QR validation, and idempotent replay via `POST /conductor/sync-events`.
- **Google Sign-In & Multilingual + Voice Assistance (`auth_repository.dart`, `app_localizations.dart`):** `POST /api/v1/auth/google` OAuth sign-in, English (`en`) / Telugu (`te`) / Hindi (`hi`) UI localization, and `speech_to_text` voice city & FAQ search.
- **Masked Crew Calling, SMS/WhatsApp Resend & Travel Insurance (`messaging.service.ts`, `booking_detail_screen.dart`, `booking_summary_screen.dart`):** Dispatch bridge masked voice calls (`GET /bookings/:id/crew`, `POST /bookings/:id/masked-call`), SMS/WhatsApp e-ticket dispatch (`POST /bookings/:id/resend-ticket`, `CommunicationLog`), and `₹15/seat` travel protection policy (`insuranceOpted`, `insurancePolicyRef`).
- **Pricing Transparency, Service Reliability & ERP Intelligence (`operationsErp.service.ts`, `finance/page.tsx`, `designer/page.tsx`, `OffersSection.tsx`):** Itemized seat fare tooltip (`Why?`), bus reliability score badge (`GET /buses/:id/reliability`), manual fare override + `FareOverrideAudit`, stackable/per-day coupon ROI analytics, bus replacement seat-mapping preview, plus ERP expenses, maintenance, staff attendance, revenue leakage alerts, and AI demand forecasting (`tests/erpFeatures.test.ts`).
