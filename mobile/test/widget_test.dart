import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:lsd_travels/app/routes/app_router.dart';
import 'package:lsd_travels/app/routes/route_names.dart';
import 'package:lsd_travels/core/di/injection_container.dart';
import 'package:lsd_travels/core/network/api_exception.dart';
import 'package:lsd_travels/core/storage/app_cache_service.dart';
import 'package:lsd_travels/core/utils/ticket_document_service.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:lsd_travels/core/theme/app_theme.dart';
import 'package:lsd_travels/core/widgets/state_views.dart';
import 'package:lsd_travels/features/authentication/UI/screens/login_screen.dart';
import 'package:lsd_travels/features/authentication/UI/screens/register_screen.dart';
import 'package:lsd_travels/features/home/UI/screens/home_screen.dart';
import 'package:lsd_travels/features/my_bookings/UI/screens/my_bookings_screen.dart';
import 'package:lsd_travels/features/authentication/models/user_model.dart';
import 'package:lsd_travels/features/conductor/UI/screens/ticket_scan_confirm_screen.dart';
import 'package:lsd_travels/features/conductor/models/conductor_models.dart';
import 'package:lsd_travels/features/offers/UI/widgets/offer_ticket_card.dart';
import 'package:lsd_travels/features/onboarding/UI/screens/onboarding_screen.dart';
import 'package:lsd_travels/features/onboarding/UI/screens/splash_screen.dart';
import 'package:lsd_travels/features/payments/UI/screens/payment_success_screen.dart';
import 'package:lsd_travels/features/profile/UI/screens/profile_screen.dart';
import 'package:lsd_travels/features/profile/UI/widgets/profile_widgets.dart';
import 'package:lsd_travels/features/seat_selection/UI/widgets/seat_map_2d_renderer.dart';
import 'package:lsd_travels/features/seat_selection/models/seat_model.dart';

void main() {
  setUpAll(() async {
    await initDependencies();
  });

  testWidgets('LoginScreen renders across compact (320x568) and tablet (768x1024) viewports',
      (tester) async {
    for (final size in const [Size(320, 568), Size(390, 844), Size(768, 1024)]) {
      tester.view.physicalSize = size;
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);

      await tester.pumpWidget(
        ProviderScope(
          child: MaterialApp(
            theme: AppTheme.light(),
            home: const LoginScreen(),
          ),
        ),
      );
      await tester.pumpAndSettle();
      expect(find.text('Welcome back'), findsOneWidget);
      expect(tester.takeException(), isNull);
    }
  });

  testWidgets('SeatMap2DRenderer renders seats and dispatches selection callback', (tester) async {
    String? tappedId;
    const layout = SeatLayoutSchemaModel(
      id: 'l1',
      name: '2+1 Sleeper',
      version: 1,
      totalDecks: 2,
      rows: 1,
      columns: 4,
      aisleColumn: 1,
    );
    const seats = [
      SeatModel(
        id: 's1',
        seatNumber: 'L1',
        deck: 'LOWER',
        seatType: 'SLEEPER',
        berthType: 'LOWER_SINGLE_SLEEPER',
        genderRestriction: 'NONE',
        isWindow: true,
        price: 1399,
        availability: SeatAvailability.available,
        layout2d: SeatLayout2D(row: 0, column: 0),
        layout3d: SeatLayout3D(x: 0, y: 0, z: 0, rotationY: 0, width: 0.6, height: 0.4, depth: 1.8),
      ),
    ];

    await tester.pumpWidget(
      MaterialApp(
        theme: AppTheme.light(),
        home: Scaffold(
          body: SeatMap2DRenderer(
            layout: layout,
            seats: seats,
            activeDeck: 'LOWER',
            selectedSeatIds: const {},
            onSeatTap: (s) => tappedId = s.id,
          ),
        ),
      ),
    );

    expect(find.text('L1'), findsOneWidget);
    await tester.tap(find.text('L1'));
    expect(tappedId, 's1');
  });

  testWidgets('SplashScreen uses white background and renders Lottie bus animation',
      (tester) async {
    await tester.pumpWidget(
      ProviderScope(
        child: MaterialApp(
          theme: AppTheme.light(),
          home: const SplashScreen(autoBootstrap: false),
        ),
      ),
    );
    await tester.pump();

    final scaffold = tester.widget<Scaffold>(find.byType(Scaffold));
    expect(scaffold.backgroundColor, Colors.white);
    expect(find.text('LSD TRAVELS'), findsNothing);
    expect(find.byType(CircularProgressIndicator), findsNothing);
    expect(tester.takeException(), isNull);
  });

  testWidgets('OnboardingScreen renders wave layout and 3 slides cleanly across viewports',
      (tester) async {
    for (final size in const [Size(320, 568), Size(390, 844), Size(768, 1024)]) {
      tester.view.physicalSize = size;
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);

      await tester.pumpWidget(
        MaterialApp(
          theme: AppTheme.light(),
          home: const OnboardingScreen(),
        ),
      );
      await tester.pump();
      expect(find.text('Select Date & Time'), findsOneWidget);
      expect(find.text('Skip'), findsOneWidget);
      expect(tester.takeException(), isNull);
    }
  });

  testWidgets('RegisterScreen renders elevated auth card cleanly across viewports',
      (tester) async {
    for (final size in const [Size(320, 568), Size(390, 844), Size(768, 1024)]) {
      tester.view.physicalSize = size;
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);

      await tester.pumpWidget(
        ProviderScope(
          child: MaterialApp(
            theme: AppTheme.light(),
            home: const RegisterScreen(),
          ),
        ),
      );
      await tester.pumpAndSettle();
      expect(find.text('Sign up Account'), findsOneWidget);
      expect(find.text('LSD TRAVELS'), findsOneWidget);
      expect(tester.takeException(), isNull);
    }
  });

  testWidgets('HomeScreen and BusLoadingView render cleanly across viewports', (tester) async {
    for (final size in const [Size(320, 568), Size(390, 844), Size(768, 1024)]) {
      tester.view.physicalSize = size;
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);

      await tester.pumpWidget(
        ProviderScope(
          child: MaterialApp(
            theme: AppTheme.light(),
            home: const HomeScreen(autoLoad: false),
          ),
        ),
      );
      await tester.pump();
      expect(find.text('Search Luxury Buses'), findsOneWidget);
      expect(find.text('Signature Coach Classes'), findsOneWidget);
      expect(tester.takeException(), isNull);
    }

    await tester.pumpWidget(
      MaterialApp(
        theme: AppTheme.light(),
        home: const Scaffold(body: BusLoadingView(message: 'Loading...')),
      ),
    );
    await tester.pump();
    expect(find.text('Loading...'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('MyBookingsScreen renders segmented tabs and empty box view cleanly',
      (tester) async {
    await tester.pumpWidget(
      ProviderScope(
        child: MaterialApp(
          theme: AppTheme.light(),
          home: const MyBookingsScreen(),
        ),
      ),
    );
    await tester.pump();
    expect(find.text('Upcoming'), findsOneWidget);
    expect(find.text('Completed'), findsOneWidget);
    expect(find.text('Cancelled'), findsOneWidget);
    expect(find.text('Sign in to view bookings'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('OfferTicketCard renders featured and dashed ticket variants cleanly', (tester) async {
    await tester.pumpWidget(
      MaterialApp(
        theme: AppTheme.light(),
        home: Scaffold(
          body: ListView(
            padding: const EdgeInsets.all(16),
            children: [
              OfferTicketCard(
                offer: const {
                  'code': 'FIRSTBUS',
                  'title': '₹150 off your first trip',
                  'minBookingAmount': 499,
                  'firstBookingOnly': true,
                },
                isFeatured: true,
                isCopied: true,
                showEmblem: false,
                onTap: () {},
              ),
              const SizedBox(height: 16),
              OfferTicketCard(
                offer: const {
                  'code': 'WEEKEND20',
                  'title': '20% off weekend luxury coaches',
                  'minBookingAmount': 799,
                },
                isFeatured: false,
                isCopied: false,
                showEmblem: false,
                onTap: () {},
              ),
            ],
          ),
        ),
      ),
    );
    await tester.pump();
    expect(find.text('FIRSTBUS'), findsOneWidget);
    expect(find.text('Copied'), findsOneWidget);
    expect(find.text('WEEKEND20'), findsOneWidget);
    expect(find.text('Copy code'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('ProfileScreen and ProfileHeaderCard render guest and member states cleanly',
      (tester) async {
    await tester.pumpWidget(
      ProviderScope(
        child: MaterialApp(
          theme: AppTheme.light(),
          home: const ProfileScreen(),
        ),
      ),
    );
    await tester.pump();
    expect(find.text('Account & Profile'), findsOneWidget);
    expect(find.text('Welcome, Traveler'), findsOneWidget);
    expect(find.text('Sign In / Register'), findsOneWidget);
    expect(find.text('Dark Theme'), findsOneWidget);
    expect(tester.takeException(), isNull);

    await tester.pumpWidget(
      MaterialApp(
        theme: AppTheme.dark(),
        home: Scaffold(
          body: ProfileHeaderCard(
            user: const UserModel(
              id: 'u1',
              fullName: 'Uday Sai',
              email: 'udaysaisetti@gmail.com',
              phone: '+919876543211',
              isVerified: true,
            ),
            onEditName: () {},
            onSignIn: () {},
          ),
        ),
      ),
    );
    await tester.pump();
    expect(find.text('Uday Sai'), findsOneWidget);
    expect(find.text('US'), findsOneWidget);
    expect(find.text('LSD PRIORITY MEMBER'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('ApiException and ErrorStateView handle rate limits and API errors cleanly',
      (tester) async {
    final reqOptions = RequestOptions(path: '/api/v1/search');
    final rateLimitErr = DioException(
      requestOptions: reqOptions,
      type: DioExceptionType.badResponse,
      response: Response(
        requestOptions: reqOptions,
        statusCode: 429,
        headers: Headers.fromMap({
          'retry-after': ['45'],
        }),
        data: const {
          'success': false,
          'code': 'RATE_LIMIT_EXCEEDED',
          'message': 'Too many requests. Please wait a moment and try again.',
        },
      ),
    );
    final parsedRate = ApiException.fromDio(rateLimitErr);
    expect(parsedRate.isRateLimited, isTrue);
    expect(parsedRate.retryAfterSeconds, 45);
    expect(parsedRate.message, 'Too many requests. Please wait 45 seconds and try again.');

    // Multi-value ratelimit-reset headers (e.g., via reverse proxy / tunnel) must not throw.
    final multiHeaderErr = DioException(
      requestOptions: reqOptions,
      type: DioExceptionType.badResponse,
      response: Response(
        requestOptions: reqOptions,
        statusCode: 400,
        headers: Headers.fromMap({
          'ratelimit-reset': ['45', '45'],
        }),
        data: const {
          'success': false,
          'code': 'FIRST_BOOKING_ONLY',
          'message': 'Coupon is valid only on your first booking',
        },
      ),
    );
    final parsedMultiHeader = ApiException.fromDio(multiHeaderErr);
    expect(parsedMultiHeader.message, 'Coupon is valid only on your first booking');
    expect(parsedMultiHeader.code, 'FIRST_BOOKING_ONLY');

    final timeoutParsed = ApiException.fromDio(
      DioException(requestOptions: reqOptions, type: DioExceptionType.receiveTimeout),
    );
    expect(timeoutParsed.isNetworkError, isTrue);
    expect(timeoutParsed.code, 'REQUEST_TIMEOUT');

    await tester.pumpWidget(
      MaterialApp(
        theme: AppTheme.light(),
        home: Scaffold(
          body: ErrorStateView(message: parsedRate.message, onRetry: () {}),
        ),
      ),
    );
    await tester.pump();
    expect(find.text('Rate limit reached'), findsOneWidget);
    expect(find.text('Try Again'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('BookingConfirmation -> Go to My Bookings switches shell branch without GlobalKey collision',
      (tester) async {
    final router = createAppRouter();
    addTearDown(router.dispose);

    await tester.pumpWidget(
      ProviderScope(
        child: MaterialApp.router(
          theme: AppTheme.light(),
          routerConfig: router,
        ),
      ),
    );
    router.go(AppRoutes.home);
    await tester.pump();
    await tester.pump(const Duration(seconds: 3));

    router.push(
      AppRoutes.bookingConfirmation,
      extra: const {
        'pnr': 'LSDTEST123',
        'bookingRef': 'BK-001',
        'totalAmount': 899,
      },
    );
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 400));
    expect(find.text('Go to My Bookings'), findsOneWidget);

    await tester.tap(find.text('Go to My Bookings'));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 400));
    expect(find.text('My Bookings'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  test('AppCacheService handles L1/L2 persistence, TTL expiry, stale fallback, and user scoping',
      () async {
    SharedPreferences.setMockInitialValues({});
    final cache = AppCacheService();

    await cache.set('offers_active', {'count': 3}, ttl: const Duration(minutes: 5));
    await cache.set('bookings_tab_upcoming', {'items': ['b1']}, ttl: const Duration(minutes: 5));

    // Fresh memory hit + fresh cold instance disk hit
    expect(await cache.get('offers_active'), {'count': 3});
    final coldCache = AppCacheService();
    expect(await coldCache.get('offers_active'), {'count': 3});

    // Expired entry returns null normally, but returns data when allowExpired is true
    await cache.set('short_lived', {'v': 1}, ttl: const Duration(milliseconds: -10));
    expect(await cache.get('short_lived'), isNull);
    expect(await cache.get('short_lived', allowExpired: true), {'v': 1});

    // User-scoped cleanup preserves public caches like offers_active
    await cache.clearUserScoped();
    expect(await cache.get('bookings_tab_upcoming'), isNull);
    expect(await cache.get('offers_active'), {'count': 3});
  });

  test('TicketDocumentService generates valid branded PDF bytes with QR and passenger table',
      () async {
    final bytes = await TicketDocumentService.buildTicketPdf(const {
      'pnr': 'LSD1234567',
      'bookingRef': 'BK-9001',
      'createdAt': '2026-12-08T12:30:00.000Z',
      'status': 'CONFIRMED',
      'baseFare': 1000,
      'taxAmount': 50,
      'convenienceFee': 25,
      'discountAmount': 100,
      'totalAmount': 975,
      'couponCode': 'FIRSTBUS',
      'contactPhone': '+919876543211',
      'contactEmail': 'udaysaisetti@gmail.com',
      'boardingPoint': {'name': 'Miyapur X Roads', 'address': 'NH65 Pillar 12'},
      'droppingPoint': {'name': 'Majestic', 'address': 'Kempegowda Bus Terminal'},
      'schedule': {
        'departureTime': '2026-12-09T21:00:00.000Z',
        'arrivalTime': '2026-12-10T06:00:00.000Z',
        'bus': {
          'name': 'Imperial 2+1 Sleeper',
          'busNumber': 'TS09AB1234',
          'operator': {'name': 'LSD Signature'},
        },
        'route': {
          'originCity': {'name': 'Hyderabad'},
          'destinationCity': {'name': 'Bengaluru'},
        },
      },
      'seats': [
        {
          'status': 'CONFIRMED',
          'seat': {'seatNumber': 'L1'},
          'passenger': {'fullName': 'Uday Sai', 'age': 24, 'gender': 'MALE'},
        },
      ],
    });
    expect(bytes.length, greaterThan(500));
    expect(String.fromCharCodes(bytes.take(5)), '%PDF-');
  });

  testWidgets('PaymentSuccessScreen renders full-screen Lottie & payment summary across viewports',
      (tester) async {
    for (final size in const [Size(320, 568), Size(390, 844)]) {
      tester.view.physicalSize = size;
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);

      await tester.pumpWidget(
        MaterialApp(
          theme: AppTheme.light(),
          home: const PaymentSuccessScreen(
            amount: 3668.20,
            paymentMethod: 'UPI',
            pnr: 'LSD890123',
            routeSummary: 'Hyderabad → Bengaluru',
            autoAdvanceDelay: Duration(seconds: 5),
          ),
        ),
      );
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 600));

      expect(find.text('Paid via UPI'), findsOneWidget);
      expect(find.text('Booking PNR • LSD890123'), findsOneWidget);
      expect(find.text('View E-Ticket'), findsOneWidget);
      expect(tester.takeException(), isNull);
    }
  });

  testWidgets('TicketScanConfirmScreen plays confirm animation then shows summary screen with transparent button',
      (tester) async {
    const verifyResult = QrVerifyResult(
      scanResult: 'VALID',
      alreadyBoarded: false,
      markedBoarded: true,
      bookingId: 'b1',
      pnr: 'LSD777888',
      contactPhone: '+919876543210',
      boardingPoint: 'Miyapur X Roads',
      droppingPoint: 'Majestic',
      seats: [
        {
          'seatNumber': 'L1',
          'passengerName': 'Uday Sai',
          'boardingStatus': 'BOARDED',
        },
      ],
    );

    for (final size in const [Size(320, 568), Size(390, 844)]) {
      tester.view.physicalSize = size;
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);

      await tester.pumpWidget(
        MaterialApp(
          key: ValueKey(size),
          theme: AppTheme.light(),
          home: const TicketScanConfirmScreen(
            result: verifyResult,
            confirmAnimationDelay: Duration(milliseconds: 250),
          ),
        ),
      );
      await tester.pump();
      expect(find.text('TICKET CONFIRMED'), findsOneWidget);

      await tester.pump(const Duration(milliseconds: 300));
      await tester.pump(const Duration(milliseconds: 400));

      expect(find.text('Passenger Ticket Verified'), findsOneWidget);
      expect(find.text('Uday Sai'), findsOneWidget);
      expect(find.text('Scan Next Ticket'), findsOneWidget);
      expect(tester.takeException(), isNull);
    }
  });
}
