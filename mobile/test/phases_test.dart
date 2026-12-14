import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:lsd_travels/app/routes/app_navigator.dart';
import 'package:lsd_travels/app/routes/app_router.dart';
import 'package:lsd_travels/app/routes/route_names.dart';
import 'package:lsd_travels/core/di/injection_container.dart';
import 'package:lsd_travels/core/theme/app_theme.dart';
import 'package:lsd_travels/features/authentication/authentication.dart';
import 'package:lsd_travels/features/driver/UI/screens/driver_trips_screen.dart';
import 'package:lsd_travels/features/driver/models/driver_models.dart';
import 'package:lsd_travels/features/driver/providers/driver_provider.dart';
import 'package:lsd_travels/features/seat_selection/models/seat_model.dart';
import 'package:qr_flutter/qr_flutter.dart';

class _FakeAuth extends AuthNotifier {
  _FakeAuth(this._user);
  final UserModel? _user;

  @override
  AuthState build() => AuthState(
        status: _user == null ? AuthStatus.unauthenticated : AuthStatus.authenticated,
        user: _user,
      );
}

class _FakeDriverNotifier extends DriverNotifier {
  _FakeDriverNotifier(this._initial);
  final DriverState _initial;

  @override
  DriverState build() => _initial;

  @override
  Future<void> loadTrips() async {}
}

void main() {
  setUpAll(() async {
    await initDependencies();
  });

  test('SeatModel marks BLOCKED and NON_SEAT items non-selectable & role routing handles DRIVER', () {
    expect(AppNavigator.homeRouteForRole('DRIVER'), AppRoutes.driverTrips);

    final blocked = SeatModel.fromJson({
      'id': 's1',
      'seatNumber': 'L1',
      'deck': 'LOWER',
      'seatType': 'SLEEPER',
      'berthType': 'LOWER_SINGLE_SLEEPER',
      'availability': 'BLOCKED',
      'blockReason': 'Maintenance',
      'price': 900,
    });
    expect(blocked.availability, SeatAvailability.blocked);
    expect(blocked.isSelectable, isFalse);

    final toilet = SeatModel.fromJson({
      'id': 's2',
      'seatNumber': 'WC',
      'deck': 'LOWER',
      'objectType': 'TOILET',
      'availability': 'NON_SEAT',
    });
    expect(toilet.availability, SeatAvailability.nonSeat);
    expect(toilet.isSelectable, isFalse);
  });

  testWidgets('CUSTOMER cannot enter /driver/trips route and is redirected to home', (tester) async {
    const customer = UserModel(id: 'u1', fullName: 'Customer', role: 'CUSTOMER');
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
          path: AppRoutes.driverTrips,
          redirect: guardDriverRoute,
          builder: (_, __) => const Scaffold(body: Text('Driver Duty')),
        ),
      ],
    );

    await tester.pumpWidget(
      ProviderScope(
        overrides: [authProvider.overrideWith(() => _FakeAuth(customer))],
        child: MaterialApp.router(theme: AppTheme.light(), routerConfig: router),
      ),
    );
    await tester.pumpAndSettle();

    unawaited(Future.microtask(() => router.go(AppRoutes.driverTrips)));
    await tester.pumpAndSettle();

    expect(router.routerDelegate.currentConfiguration.uri.path, AppRoutes.home);
    expect(find.text('Customer Home'), findsOneWidget);
  });

  testWidgets('DriverTripsScreen renders assigned trip, pre-trip check & GPS actions', (tester) async {
    const driver = UserModel(id: 'drv-1', fullName: 'Suresh Driver', role: 'DRIVER');
    final trip = DriverAssignedTrip(
      scheduleId: 'sch-1',
      status: 'IN_TRANSIT',
      departureTime: DateTime(2026, 12, 15, 21, 0),
      arrivalTime: DateTime(2026, 12, 16, 6, 0),
      busName: 'Garuda Express',
      busNumber: 'TS09DX9999',
      operatorName: 'LSD Travels',
      originCity: 'Hyderabad',
      destinationCity: 'Vijayawada',
      openIncidentsCount: 0,
      latestInspectionPassed: true,
    );

    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          authProvider.overrideWith(() => _FakeAuth(driver)),
          driverProvider.overrideWith(
            () => _FakeDriverNotifier(DriverState(trips: [trip])),
          ),
        ],
        child: MaterialApp(
          theme: AppTheme.light(),
          home: const DriverTripsScreen(autoLoad: false),
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Driver Duty'), findsOneWidget);
    expect(find.text('Hyderabad → Vijayawada'), findsOneWidget);
    expect(find.text('Send GPS Ping'), findsOneWidget);
    expect(find.text('SOS / Delay'), findsOneWidget);
    expect(find.text('Pre-Trip Check'), findsOneWidget);
  });

  testWidgets('Luggage QR Dialog renders QrImageView without LayoutBuilder intrinsic errors', (tester) async {
    await tester.pumpWidget(
      MaterialApp(
        theme: AppTheme.light(),
        home: Scaffold(
          body: Builder(
            builder: (context) => ElevatedButton(
              onPressed: () {
                showDialog<void>(
                  context: context,
                  builder: (ctx) => Dialog(
                    child: ConstrainedBox(
                      constraints: const BoxConstraints(maxWidth: 310),
                      child: Padding(
                        padding: const EdgeInsets.all(20),
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            const Text('Luggage QR Tag'),
                            SizedBox(
                              width: 156,
                              height: 156,
                              child: QrImageView(
                                data: 'LUG-12345-ABCD',
                                size: 156,
                                backgroundColor: Colors.white,
                              ),
                            ),
                            const Text('LUG-12345-ABCD'),
                          ],
                        ),
                      ),
                    ),
                  ),
                );
              },
              child: const Text('Open Luggage QR'),
            ),
          ),
        ),
      ),
    );

    await tester.tap(find.text('Open Luggage QR'));
    await tester.pumpAndSettle();

    expect(find.text('Luggage QR Tag'), findsOneWidget);
    expect(find.text('LUG-12345-ABCD'), findsOneWidget);
    expect(find.byType(QrImageView), findsOneWidget);
  });
}
