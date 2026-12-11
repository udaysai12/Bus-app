import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:lsd_travels/core/di/injection_container.dart';
import 'package:lsd_travels/core/theme/app_theme.dart';
import 'package:lsd_travels/features/authentication/UI/screens/forgot_password_screen.dart';
import 'package:lsd_travels/features/authentication/UI/screens/login_screen.dart';
import 'package:lsd_travels/features/authentication/UI/screens/otp_screen.dart';
import 'package:lsd_travels/features/authentication/UI/screens/register_screen.dart';
import 'package:lsd_travels/features/boarding_points/UI/screens/boarding_points_screen.dart';
import 'package:lsd_travels/features/booking_confirmation/UI/screens/booking_confirmation_screen.dart';
import 'package:lsd_travels/features/booking_summary/UI/screens/booking_summary_screen.dart';
import 'package:lsd_travels/features/cancellations/UI/screens/cancellation_screen.dart';
import 'package:lsd_travels/features/home/UI/screens/home_screen.dart';
import 'package:lsd_travels/features/locations/UI/screens/location_picker_screen.dart';
import 'package:lsd_travels/features/my_bookings/UI/screens/booking_detail_screen.dart';
import 'package:lsd_travels/features/my_bookings/UI/screens/my_bookings_screen.dart';
import 'package:lsd_travels/features/notifications/UI/screens/notifications_screen.dart';
import 'package:lsd_travels/features/offers/UI/screens/offers_screen.dart';
import 'package:lsd_travels/features/onboarding/UI/screens/onboarding_screen.dart';
import 'package:lsd_travels/features/onboarding/UI/screens/splash_screen.dart';
import 'package:lsd_travels/features/passenger_details/UI/screens/passenger_details_screen.dart';
import 'package:lsd_travels/features/payments/UI/screens/payment_screen.dart';
import 'package:lsd_travels/features/profile/UI/screens/profile_screen.dart';
import 'package:lsd_travels/features/profile/UI/screens/saved_passengers_screen.dart';
import 'package:lsd_travels/features/search/UI/screens/bus_details_screen.dart';
import 'package:lsd_travels/features/search/UI/screens/search_results_screen.dart';
import 'package:lsd_travels/features/search/UI/widgets/bus_details_widgets.dart';
import 'package:lsd_travels/features/search/models/bus_schedule_model.dart';
import 'package:lsd_travels/features/seat_selection/UI/screens/seat_selection_screen.dart';
import 'package:lsd_travels/features/support/UI/screens/legal_screen.dart';
import 'package:lsd_travels/features/support/UI/screens/support_screen.dart';

void main() {
  setUpAll(() async {
    await initDependencies();
  });

  final sampleSchedule = BusScheduleModel(
    id: 'sch-1',
    busId: 'bus-1',
    busName: 'LSD Imperial Volvo 9600 Multi-Axle Sleeper',
    busNumber: 'TS09LS9999',
    operatorName: 'LSD Signature Travels',
    operatorRating: 4.9,
    category: 'AC_SLEEPER',
    isAc: true,
    hasSleeper: true,
    hasSeater: false,
    axleType: 'MULTI_AXLE',
    womenFriendly: true,
    departureTime: DateTime(2026, 12, 10, 21, 30),
    arrivalTime: DateTime(2026, 12, 11, 6, 30),
    durationMinutes: 540,
    startingFare: 1399,
    baseFare: 1399,
    availableSeats: 18,
    totalSeats: 36,
    rating: 4.8,
    totalReviews: 142,
    originCityName: 'Hyderabad',
    destinationCityName: 'Bengaluru',
    amenities: const ['Wi-Fi', 'USB Charging', 'Blanket', 'Live GPS Tracking'],
  );

  final sampleBooking = <String, dynamic>{
    'id': 'bk-1',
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
    'contactEmail': 'uday@lsdtravels.com',
    'boardingPoint': {'name': 'Miyapur X Roads', 'address': 'NH65 Pillar 12'},
    'droppingPoint': {'name': 'Majestic Terminal', 'address': 'Platform 4'},
    'scheduleId': 'sch-1',
    'schedule': {
      'departureTime': '2026-12-10T21:30:00.000Z',
      'arrivalTime': '2026-12-11T06:30:00.000Z',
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
        'seatId': 's-1',
        'fare': 975,
        'status': 'CONFIRMED',
        'seat': {'seatNumber': 'L1'},
        'passenger': {'fullName': 'Uday Sai', 'age': 24, 'gender': 'MALE'},
      },
    ],
  };

  final screens = <String, Widget Function()>{
    'SplashScreen': () => const SplashScreen(autoBootstrap: false),
    'OnboardingScreen': () => const OnboardingScreen(),
    'LoginScreen': () => const LoginScreen(),
    'RegisterScreen': () => const RegisterScreen(),
    'ForgotPasswordScreen': () => const ForgotPasswordScreen(),
    'OtpScreen': () => const OtpScreen(target: '+919876543211', purpose: 'LOGIN', devOtp: '123456'),
    'HomeScreen': () => const HomeScreen(autoLoad: false),
    'LocationPickerScreen': () => const LocationPickerScreen(isOrigin: true),
    'SearchResultsScreen': () => const SearchResultsScreen(),
    'BusDetailsScreen': () => BusDetailsScreen(schedule: sampleSchedule),
    'SeatSelectionScreen': () => SeatSelectionScreen(schedule: sampleSchedule),
    'BoardingPointsScreen': () => BoardingPointsScreen(schedule: sampleSchedule),
    'OffersScreen': () => const OffersScreen(),
    'MyBookingsScreen': () => const MyBookingsScreen(),
    'BookingDetailScreen': () => BookingDetailScreen(booking: sampleBooking),
    'CancellationScreen': () => CancellationScreen(booking: sampleBooking),
    'BookingConfirmationScreen': () => BookingConfirmationScreen(booking: sampleBooking),
    'BookingSummaryScreen': () => const BookingSummaryScreen(),
    'PassengerDetailsScreen': () => const PassengerDetailsScreen(),
    'PaymentScreen': () => const PaymentScreen(),
    'NotificationsScreen': () => const NotificationsScreen(),
    'ProfileScreen': () => const ProfileScreen(),
    'SavedPassengersScreen': () => const SavedPassengersScreen(),
    'SupportScreen': () => const SupportScreen(),
    'LegalScreen': () => const LegalScreen(),
  };

  for (final entry in screens.entries) {
    testWidgets('${entry.key} renders without overflow across compact, mid, large, and tablet viewports',
        (tester) async {
      for (final size in const [
        Size(320, 568),
        Size(390, 844),
        Size(430, 932),
        Size(768, 1024),
      ]) {
        tester.view.physicalSize = size;
        tester.view.devicePixelRatio = 1.0;
        addTearDown(tester.view.resetPhysicalSize);

        await tester.pumpWidget(
          ProviderScope(
            child: MaterialApp(
              theme: AppTheme.light(),
              builder: (context, child) {
                final mq = MediaQuery.of(context);
                return MediaQuery(
                  data: mq.copyWith(
                    textScaler: const TextScaler.linear(1.2),
                  ),
                  child: child ?? const SizedBox.shrink(),
                );
              },
              home: entry.value(),
            ),
          ),
        );
        await tester.pump(const Duration(milliseconds: 200));

        final err = tester.takeException();
        expect(err, isNull, reason: '${entry.key} failed on viewport $size: $err');
      }
    });
  }

  testWidgets('BusDetailsScreen keeps bus visual showcase visible on mini 320x568 screens',
      (tester) async {
    tester.view.physicalSize = const Size(320, 568);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);

    await tester.pumpWidget(
      ProviderScope(
        child: MaterialApp(
          theme: AppTheme.light(),
          home: BusDetailsScreen(schedule: sampleSchedule),
        ),
      ),
    );
    await tester.pump(const Duration(milliseconds: 350));

    final heroRect = tester.getRect(find.byType(BusHeroShowcaseCard));
    expect(heroRect.width, greaterThan(200));
    expect(heroRect.top, greaterThanOrEqualTo(0));
    expect(find.text(sampleSchedule.busName), findsOneWidget);
    final nameRect = tester.getRect(find.text(sampleSchedule.busName));
    expect(nameRect.bottom, lessThanOrEqualTo(568));
    expect(tester.takeException(), isNull);
  });
}
