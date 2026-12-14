import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:lsd_travels/core/di/injection_container.dart';
import 'package:lsd_travels/core/network/api_exception.dart';
import 'package:lsd_travels/core/theme/app_theme.dart';
import 'package:lsd_travels/features/authentication/models/user_model.dart';
import 'package:lsd_travels/features/authentication/providers/auth_provider.dart';
import 'package:lsd_travels/features/my_bookings/UI/screens/booking_detail_screen.dart';
import 'package:lsd_travels/features/my_bookings/UI/widgets/booking_card_widget.dart';
import 'package:lsd_travels/features/profile/UI/screens/profile_screen.dart';
import 'package:lsd_travels/features/profile/UI/widgets/edit_profile_sheet.dart';
import 'package:lsd_travels/features/profile/UI/widgets/profile_widgets.dart';
import 'package:lsd_travels/features/support/UI/screens/support_screen.dart';

void main() {
  setUpAll(() async {
    await initDependencies();
  });

  testWidgets('SupportScreen renders hero card, tabs, FAQ search, and topic pills across viewports',
      (tester) async {
    for (final size in const [Size(320, 568), Size(390, 844), Size(768, 1024)]) {
      tester.view.physicalSize = size;
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);

      await tester.pumpWidget(
        ProviderScope(
          child: MaterialApp(
            theme: AppTheme.light(),
            home: const SupportScreen(),
          ),
        ),
      );
      await tester.pump(const Duration(milliseconds: 300));

      expect(find.text('How can we help you today?'), findsOneWidget);
      expect(find.text('Help & FAQs'), findsOneWidget);
      expect(find.text('My Tickets'), findsOneWidget);
      expect(find.text('Quick Help by Topic'), findsOneWidget);
      expect(tester.takeException(), isNull);
    }

    // Switch to My Tickets tab as guest
    await tester.tap(find.text('My Tickets'));
    await tester.pumpAndSettle();
    expect(find.text('Sign in to view your tickets'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('ProfileHeaderCard renders full metadata and EditProfileSheet opens all fields',
      (tester) async {
    final user = UserModel(
      id: 'u-prof-1',
      fullName: 'Uday Sai',
      email: 'uday@lsdtravels.com',
      phone: '+919876543211',
      gender: 'MALE',
      dateOfBirth: DateTime(2000, 6, 15),
      isVerified: true,
    );

    await tester.pumpWidget(
      MaterialApp(
        theme: AppTheme.light(),
        home: Builder(
          builder: (context) => Scaffold(
            body: ListView(
              padding: const EdgeInsets.all(16),
              children: [
                ProfileHeaderCard(
                  user: user,
                  onEditName: () => showEditProfileSheet(context, user: user),
                  onSignIn: () {},
                ),
              ],
            ),
          ),
        ),
      ),
    );
    await tester.pump();

    expect(find.text('Uday Sai'), findsOneWidget);
    expect(find.text('Male'), findsOneWidget);
    expect(find.text('15 Jun 2000'), findsOneWidget);
    expect(find.byIcon(Icons.camera_alt_rounded), findsOneWidget);

    await tester.tap(find.byIcon(Icons.edit_outlined));
    await tester.pumpAndSettle();

    expect(find.text('Edit Profile'), findsOneWidget);
    expect(find.text('Full Name *'), findsOneWidget);
    expect(find.text('Email Address (Locked)'), findsOneWidget);
    expect(find.text('Mobile Number (Locked)'), findsOneWidget);
    expect(find.byIcon(Icons.lock_outline_rounded), findsNWidgets(2));
    expect(find.text('Male'), findsAtLeastNWidgets(1));
    expect(find.text('Female'), findsOneWidget);
    expect(find.text('Other'), findsOneWidget);
    expect(find.text('Save Profile'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('ProfileScreen default shows empty logout/sign-in view and hides profile details',
      (tester) async {
    final user = UserModel(
      id: 'u-empty-1',
      fullName: 'Uday Sai',
      email: 'uday@lsdtravels.com',
      phone: '+919876543211',
      isVerified: true,
    );

    await tester.pumpWidget(
      ProviderScope(
        key: const ValueKey('auth_scope'),
        overrides: [
          authProvider.overrideWith(() => _StubAuthNotifier(user)),
        ],
        child: MaterialApp(
          theme: AppTheme.light(),
          home: const ProfileScreen(),
        ),
      ),
    );
    await tester.pump(const Duration(milliseconds: 250));

    expect(find.text('Log Out'), findsOneWidget);
    expect(find.text('Edit Profile'), findsNothing);
    expect(find.text('Saved Travelers'), findsNothing);
    expect(find.text('Delete Account'), findsNothing);
    expect(find.text('Uday Sai'), findsNothing);
    expect(tester.takeException(), isNull);

    await tester.pumpWidget(
      ProviderScope(
        key: const ValueKey('guest_scope'),
        child: MaterialApp(
          theme: AppTheme.light(),
          home: const ProfileScreen(),
        ),
      ),
    );
    await tester.pump(const Duration(milliseconds: 250));

    expect(find.text('Sign In'), findsOneWidget);
    expect(find.text('Log Out'), findsNothing);
    expect(find.text('Preferences'), findsNothing);
    expect(tester.takeException(), isNull);
  });

  testWidgets('Authenticated ProfileScreen opens Edit Profile modal from both edit icon and menu tile',
      (tester) async {
    final user = UserModel(
      id: 'u-auth-1',
      fullName: 'Uday Sai',
      email: 'uday@lsdtravels.com',
      phone: '+919876543211',
      avatarUrl: 'https://res.cloudinary.com/demo/image/upload/sample.jpg',
      isVerified: true,
    );

    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          authProvider.overrideWith(() => _StubAuthNotifier(user)),
        ],
        child: MaterialApp(
          theme: AppTheme.light(),
          home: const ProfileScreen(initialShowProfile: true),
        ),
      ),
    );
    await tester.pump(const Duration(milliseconds: 350));

    // Open via header edit icon
    await tester.tap(find.byIcon(Icons.edit_outlined));
    await tester.pumpAndSettle();
    expect(find.text('Save Profile'), findsOneWidget);
    expect(find.byTooltip('Remove photo'), findsOneWidget);
    await tester.tap(find.text('Change'));
    await tester.pumpAndSettle();
    expect(find.text('Remove Current Photo'), findsOneWidget);
    await tester.tapAt(const Offset(10, 10));
    await tester.pumpAndSettle();
    await tester.tap(find.byIcon(Icons.close_rounded));
    await tester.pumpAndSettle();

    // Open via Edit Profile menu tile
    await tester.scrollUntilVisible(find.text('Edit Profile'), 200);
    await tester.tap(find.text('Edit Profile'));
    await tester.pumpAndSettle();
    expect(find.text('Save Profile'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('BookingDetailScreen hides Cancel button when all seats are already cancelled',
      (tester) async {
    final booking = <String, dynamic>{
      'id': 'bk-cancelled-seats',
      'pnr': 'LSDUM7WY3M',
      'status': 'CONFIRMED',
      'totalAmount': 1374.10,
      'passengers': [
        {'id': 'pax-1', 'fullName': 'Uday Sai'},
      ],
      'schedule': {
        'departureTime': '2026-12-08T16:00:00.000Z',
        'route': {
          'originCity': {'name': 'Mumbai'},
          'destinationCity': {'name': 'Goa'},
        },
      },
      'seats': [
        {
          'seatId': 's-1',
          'passengerId': 'pax-1',
          'status': 'CANCELLED',
          'seat': {'seatNumber': 'L5'},
        },
      ],
    };

    await tester.pumpWidget(
      ProviderScope(
        child: MaterialApp(
          theme: AppTheme.light(),
          home: BookingDetailScreen(booking: booking),
        ),
      ),
    );
    await tester.pump();

    expect(find.text('Seat L5 • Uday Sai'), findsOneWidget);
    expect(find.text('Track'), findsOneWidget);
    expect(find.text('Save'), findsOneWidget);
    expect(find.text('Share'), findsOneWidget);
    expect(find.text('Cancel'), findsNothing);
    expect(tester.takeException(), isNull);
  });

  testWidgets('Pending payment booking shows Continue Payment CTA in card and detail screen',
      (tester) async {
    final pendingBooking = <String, dynamic>{
      'id': 'bk-pending-1',
      'pnr': 'LSDPEND99',
      'status': 'PENDING_PAYMENT',
      'totalAmount': 1299,
      'schedule': {
        'departureTime': '2026-12-10T16:00:00.000Z',
        'route': {
          'originCity': {'name': 'Hyderabad'},
          'destinationCity': {'name': 'Bengaluru'},
        },
      },
      'seats': [
        {
          'seatId': 's-1',
          'status': 'CONFIRMED',
          'seat': {'seatNumber': 'L1'},
          'passenger': {'fullName': 'Uday Sai'},
        },
      ],
    };

    var resumed = false;
    await tester.pumpWidget(
      MaterialApp(
        theme: AppTheme.light(),
        home: Scaffold(
          body: BookingCardWidget(
            booking: pendingBooking,
            onTap: () {},
            onContinuePayment: () => resumed = true,
          ),
        ),
      ),
    );
    await tester.pump();

    expect(find.text('Continue Payment'), findsOneWidget);
    await tester.tap(find.text('Continue Payment'));
    expect(resumed, isTrue);

    await tester.pumpWidget(
      ProviderScope(
        child: MaterialApp(
          theme: AppTheme.light(),
          home: BookingDetailScreen(booking: pendingBooking),
        ),
      ),
    );
    await tester.pump();
    expect(find.text('Payment Pending'), findsOneWidget);
    expect(find.text('Continue Payment'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  test('ApiException sanitizes internal Prisma/stack server errors into user-friendly copy', () {
    final req = RequestOptions(path: '/api/v1/bookings');
    final dioErr = DioException(
      requestOptions: req,
      type: DioExceptionType.badResponse,
      response: Response(
        requestOptions: req,
        statusCode: 500,
        data: const {
          'success': false,
          'code': 'INTERNAL_SERVER_ERROR',
          'message': 'Invalid `tx.booking.findUnique()` invocation in /app/dist/modules/bookings/bookings.service.js:129:27',
        },
      ),
    );
    final parsed = ApiException.fromDio(dioErr);
    expect(parsed.message, 'Server error occurred. Please try again later.');
    expect(parsed.message.contains('tx.'), isFalse);
    expect(parsed.message.contains('/app/dist/'), isFalse);
  });
}

class _StubAuthNotifier extends AuthNotifier {
  _StubAuthNotifier(this._user);

  final UserModel _user;

  @override
  AuthState build() => AuthState(status: AuthStatus.authenticated, user: _user);
}
