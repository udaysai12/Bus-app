import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:lsd_travels/app/routes/app_navigator.dart';
import 'package:lsd_travels/app/routes/app_router.dart';
import 'package:lsd_travels/app/routes/route_names.dart';
import 'package:lsd_travels/core/di/injection_container.dart';
import 'package:lsd_travels/core/network/dio_client.dart';
import 'package:lsd_travels/core/services/destination_alert_service.dart';
import 'package:lsd_travels/core/theme/app_theme.dart';
import 'package:lsd_travels/features/authentication/authentication.dart';
import 'package:lsd_travels/features/booking_confirmation/booking_confirmation.dart';
import 'package:lsd_travels/features/conductor/UI/screens/conductor_trip_detail_screen.dart';
import 'package:lsd_travels/features/conductor/UI/screens/conductor_trips_screen.dart';
import 'package:lsd_travels/features/conductor/models/conductor_models.dart';
import 'package:lsd_travels/features/conductor/providers/conductor_provider.dart';
import 'package:lsd_travels/features/conductor/repository/conductor_repository.dart';
import 'package:lsd_travels/features/trip_chat/UI/screens/trip_chat_screen.dart';
import 'package:qr_flutter/qr_flutter.dart';

class _FakeAuthNotifier extends AuthNotifier {
  _FakeAuthNotifier(this._user);

  final UserModel? _user;

  @override
  AuthState build() => AuthState(
        status: _user == null ? AuthStatus.unauthenticated : AuthStatus.authenticated,
        user: _user,
      );
}

class _FakeConductorNotifier extends ConductorNotifier {
  _FakeConductorNotifier(this._initial);

  final ConductorState _initial;

  @override
  ConductorState build() => _initial;

  @override
  Future<void> loadTrips() async {}

  @override
  Future<void> loadOverview(String scheduleId, {bool showSpinner = true}) async {}

  @override
  void leaveOverview(String scheduleId) {}
}

class _FakeConductorRepository extends ConductorRepository {
  _FakeConductorRepository({required super.dioClient});

  final List<TripChatMessageItem> messages = [
    TripChatMessageItem(
      id: 'm1',
      bookingId: 'bk-1',
      scheduleId: 'sch-1',
      senderUserId: 'cond-1',
      senderRole: 'CONDUCTOR',
      senderName: 'Ramesh (Conductor)',
      message: 'Bus is approaching Miyapur stop in 5 minutes.',
      createdAt: DateTime(2026, 12, 14, 18, 30),
    ),
  ];

  @override
  Future<({Map<String, dynamic> bookingMeta, List<TripChatMessageItem> messages})>
      fetchBookingChat(String bookingId) async {
    return (
      bookingMeta: <String, dynamic>{
        'id': bookingId,
        'pnr': 'LSDTEST123',
        'routeLabel': 'Hyderabad → Bengaluru',
      },
      messages: messages,
    );
  }

  @override
  Future<TripChatMessageItem> sendBookingChatMessage(
    String bookingId,
    String message,
  ) async {
    final sent = TripChatMessageItem(
      id: 'm2',
      bookingId: bookingId,
      scheduleId: 'sch-1',
      senderUserId: 'cust-1',
      senderRole: 'CUSTOMER',
      senderName: 'Passenger',
      message: message,
      createdAt: DateTime(2026, 12, 14, 18, 32),
    );
    messages.add(sent);
    return sent;
  }
}

void main() {
  setUpAll(() async {
    TestWidgetsFlutterBinding.ensureInitialized();
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(
      const MethodChannel('com.lsdtravels.lsd_travels/alerts'),
      (call) async => true,
    );
    await initDependencies();
  });

  test('AppNavigator.homeRouteForRole routes CONDUCTOR vs CUSTOMER cleanly', () {
    expect(AppNavigator.homeRouteForRole('CONDUCTOR'), AppRoutes.conductorTrips);
    expect(AppNavigator.homeRouteForRole('conductor'), AppRoutes.conductorTrips);
    expect(AppNavigator.homeRouteForRole('CUSTOMER'), AppRoutes.home);
    expect(AppNavigator.homeRouteForRole(null), AppRoutes.home);
  });

  testWidgets('CUSTOMER cannot access /conductor/trips route and is redirected home', (tester) async {
    const customer = UserModel(
      id: 'cust-1',
      fullName: 'Ravi Kumar',
      role: 'CUSTOMER',
    );
    final router = GoRouter(
      initialLocation: AppRoutes.home,
      routes: [
        GoRoute(
          path: AppRoutes.home,
          builder: (_, __) => const Scaffold(body: Text('Customer Home')),
        ),
        GoRoute(
          path: AppRoutes.login,
          builder: (_, __) => const Scaffold(body: Text('Login')),
        ),
        GoRoute(
          path: AppRoutes.conductorTrips,
          redirect: guardConductorRoute,
          builder: (_, __) => const Scaffold(body: Text('Conductor Duty')),
        ),
      ],
    );

    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          authProvider.overrideWith(() => _FakeAuthNotifier(customer)),
        ],
        child: MaterialApp.router(
          theme: AppTheme.light(),
          routerConfig: router,
        ),
      ),
    );
    await tester.pumpAndSettle();

    unawaited(Future.microtask(() => router.go(AppRoutes.conductorTrips)));
    await tester.pumpAndSettle();

    expect(router.routerDelegate.currentConfiguration.uri.path, AppRoutes.home);
    expect(find.text('Customer Home'), findsOneWidget);
    expect(find.text('Conductor Duty'), findsNothing);
  });

  testWidgets('ConductorTripsScreen & ConductorTripDetailScreen render counts, seats, and remaining manifest',
      (tester) async {
    const conductor = UserModel(
      id: 'cond-1',
      fullName: 'Ramesh',
      role: 'CONDUCTOR',
    );
    const counts = ConductorTripCounts(
      totalSeats: 4,
      bookedCount: 2,
      boardedCount: 1,
      remainingCount: 1,
      noShowCount: 0,
      heldCount: 1,
      availableCount: 1,
    );
    final trips = [
      ConductorAssignedTrip(
        scheduleId: 'sch-1',
        departureTime: DateTime(2026, 12, 15, 22, 0),
        arrivalTime: DateTime(2026, 12, 16, 6, 30),
        status: 'SCHEDULED',
        busName: 'Garuda Sleeper',
        busNumber: 'TS09AB1234',
        operatorName: 'LSD Travels',
        originCity: 'Hyderabad',
        destinationCity: 'Bengaluru',
        counts: counts,
      ),
    ];
    final remainingList = const [
        ConductorPassengerItem(
          bookingId: 'bk-2',
          bookingSeatId: 'bs-2',
          seatId: 's2',
          seatNumber: 'L2',
          deck: 'LOWER',
          pnr: 'LSD2222222',
          bookingStatus: 'CONFIRMED',
          boardingStatus: 'PENDING',
          passengerUserId: 'u-2',
          passengerName: 'Vikram Nair',
          age: 29,
          gender: 'MALE',
          contactPhone: '+919876543210',
          contactEmail: 'vikram@example.com',
          boardingPointName: 'Gachibowli',
          boardingPointAddress: 'ORR Junction',
          droppingPointName: 'Silk Board',
        ),
      ];
    final overview = ConductorTripOverview(
      scheduleId: 'sch-1',
      busName: 'Garuda Sleeper',
      busNumber: 'TS09AB1234',
      operatorName: 'LSD Travels',
      originCity: 'Hyderabad',
      destinationCity: 'Bengaluru',
      departureTime: DateTime(2026, 12, 15, 22, 0),
      arrivalTime: DateTime(2026, 12, 16, 6, 30),
      totalDecks: 1,
      rows: 1,
      columns: 4,
      counts: counts,
      seats: const [
        ConductorSeatItem(
          id: 's1',
          seatNumber: 'L1',
          deck: 'LOWER',
          seatType: 'SLEEPER',
          row: 0,
          column: 0,
          price: 950,
          conductorStatus: 'BOARDED',
          boardingStatus: 'BOARDED',
          bookingId: 'bk-1',
          bookingSeatId: 'bs-1',
          pnr: 'LSD1111111',
          passengerName: 'Asha Rao',
        ),
        ConductorSeatItem(
          id: 's2',
          seatNumber: 'L2',
          deck: 'LOWER',
          seatType: 'SLEEPER',
          row: 0,
          column: 1,
          price: 950,
          conductorStatus: 'REMAINING',
          boardingStatus: 'PENDING',
          bookingId: 'bk-2',
          bookingSeatId: 'bs-2',
          pnr: 'LSD2222222',
          passengerName: 'Vikram Nair',
          contactPhone: '+919876543210',
          boardingPointName: 'Gachibowli',
        ),
        ConductorSeatItem(
          id: 's3',
          seatNumber: 'L3',
          deck: 'LOWER',
          seatType: 'SLEEPER',
          row: 0,
          column: 2,
          price: 950,
          conductorStatus: 'LOCKED',
        ),
        ConductorSeatItem(
          id: 's4',
          seatNumber: 'L4',
          deck: 'LOWER',
          seatType: 'SLEEPER',
          row: 0,
          column: 3,
          price: 950,
          conductorStatus: 'AVAILABLE',
        ),
      ],
      passengers: remainingList,
      remainingPassengers: remainingList,
      luggageTags: const [
        ConductorLuggageTagItem(
          id: 'lug-1',
          bookingId: 'bk-2',
          scheduleId: 'sch-1',
          tagCode: 'LUG-LSD2222222-ABC1',
          description: 'Blue Suitcase',
          status: 'CHECKED_IN',
          pnr: 'LSD2222222',
          passengerName: 'Vikram Nair',
          seatNumbers: ['L2'],
          contactPhone: '+919876543210',
          boardingPointName: 'Gachibowli',
          droppingPointName: 'Silk Board',
        ),
        ConductorLuggageTagItem(
          id: 'lug-2',
          bookingId: 'bk-1',
          scheduleId: 'sch-1',
          tagCode: 'LUG-LSD1111111-XYZ2',
          description: 'Cabin Backpack',
          status: 'LOADED',
          pnr: 'LSD1111111',
          passengerName: 'Asha Rao',
          seatNumbers: ['L1'],
          contactPhone: '+919876500000',
          boardingPointName: 'Miyapur',
          droppingPointName: 'Majestic',
        ),
      ],
    );

    final fakeState = ConductorState(trips: trips, overview: overview);

    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          authProvider.overrideWith(() => _FakeAuthNotifier(conductor)),
          conductorProvider.overrideWith(() => _FakeConductorNotifier(fakeState)),
        ],
        child: MaterialApp(
          theme: AppTheme.light(),
          home: const ConductorTripsScreen(autoLoad: false),
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Conductor Duty'), findsOneWidget);
    expect(find.text('Hyderabad → Bengaluru'), findsOneWidget);
    expect(find.text('TS09AB1234'), findsOneWidget);
    expect(find.textContaining('Garuda Sleeper'), findsOneWidget);

    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          authProvider.overrideWith(() => _FakeAuthNotifier(conductor)),
          conductorProvider.overrideWith(() => _FakeConductorNotifier(fakeState)),
        ],
        child: MaterialApp(
          theme: AppTheme.light(),
          home: const ConductorTripDetailScreen(
            scheduleId: 'sch-1',
            enableCameraScanner: false,
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Booked'), findsOneWidget);
    expect(find.text('Came'), findsOneWidget);
    expect(find.text('Remaining'), findsAtLeastNWidgets(1));
    expect(find.text('Available'), findsOneWidget);

    // Switch to Seat Map tab and verify seats L1..L4
    await tester.tap(find.text('Seat Map'));
    await tester.pumpAndSettle();
    expect(find.text('L1'), findsOneWidget);
    expect(find.text('L2'), findsOneWidget);

    // Switch to People tab and verify passenger contact & actions
    await tester.tap(find.text('People'));
    await tester.pumpAndSettle();
    expect(find.textContaining('Vikram Nair'), findsOneWidget);
    expect(find.textContaining('Gachibowli'), findsOneWidget);

    // Switch to Luggage tab and verify multi-status luggage tags
    await tester.tap(find.text('Luggage'));
    await tester.pumpAndSettle();
    expect(find.text('LUG-LSD2222222-ABC1'), findsOneWidget);
    expect(find.text('Blue Suitcase'), findsOneWidget);
    expect(find.text('Load in Bay'), findsOneWidget);
    expect(find.text('Mark Claimed'), findsOneWidget);
  });

  testWidgets('TicketQrCard renders QR image & TripChatScreen loads and sends messages',
      (tester) async {
    final prevRepo = sl<ConductorRepository>();
    final fakeRepo = _FakeConductorRepository(dioClient: sl<DioClient>());
    sl.unregister<ConductorRepository>();
    sl.registerSingleton<ConductorRepository>(fakeRepo);

    try {
      await tester.pumpWidget(
        MaterialApp(
          theme: AppTheme.light(),
          home: const Scaffold(
            body: SingleChildScrollView(
              child: TicketQrCard(
                pnr: 'LSD7788990',
                qrToken: 'lsdqr.payload.signature',
              ),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.byType(QrImageView), findsOneWidget);
      expect(find.text('PNR: LSD7788990'), findsOneWidget);

      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            authProvider.overrideWith(
              () => _FakeAuthNotifier(
                const UserModel(id: 'cust-1', fullName: 'Passenger', role: 'CUSTOMER'),
              ),
            ),
          ],
          child: MaterialApp(
            theme: AppTheme.light(),
            home: const TripChatScreen(
              bookingId: 'bk-1',
              pnr: 'LSDTEST123',
              peerName: 'Bus Conductor',
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('Bus is approaching Miyapur stop in 5 minutes.'), findsOneWidget);
      await tester.enterText(find.byType(TextField), 'I am at Gate 2');
      await tester.tap(find.byIcon(Icons.send_rounded));
      await tester.pumpAndSettle();

      expect(find.text('I am at Gate 2'), findsOneWidget);

      await tester.pumpWidget(
        MaterialApp(
          theme: AppTheme.light(),
          home: Scaffold(
            body: Builder(
              builder: (ctx) => ElevatedButton(
                onPressed: () => DestinationAlertService.showAlertDialog(
                  context: ctx,
                  mode: 'REACHED',
                  title: 'Destination Reached: Silk Board',
                  body: 'Garuda Sleeper arrived at Silk Board',
                  stopName: 'Silk Board',
                  pnr: 'LSD7788990',
                  busLabel: 'Garuda Sleeper • TS09AB1234',
                ),
                child: const Text('Open Dest Alert'),
              ),
            ),
          ),
        ),
      );
      await tester.tap(find.text('Open Dest Alert'));
      await tester.pumpAndSettle();

      expect(find.text('DESTINATION REACHED'), findsOneWidget);
      expect(find.text('Silk Board'), findsOneWidget);
      expect(find.text('Vibrate'), findsOneWidget);
      await tester.tap(find.text('Got it'));
      await tester.pumpAndSettle();

      await DestinationAlertService.handleUserNotification({
        'id': 'notif-bk-1',
        'type': 'BOOKING',
        'bookingId': 'bk-1',
        'title': 'Booking Confirmed!',
        'body': 'Your LSD Travels ticket (PNR: LSD7788990) is confirmed.',
      });
    } finally {
      sl.unregister<ConductorRepository>();
      sl.registerSingleton<ConductorRepository>(prevRepo);
    }
  });
}
