import 'package:go_router/go_router.dart';
import '../../features/authentication/authentication.dart';
import '../../features/boarding_points/boarding_points.dart';
import '../../features/booking_confirmation/booking_confirmation.dart';
import '../../features/booking_summary/booking_summary.dart';
import '../../features/cancellations/cancellations.dart';
import '../../features/home/home.dart';
import '../../features/locations/locations.dart';
import '../../features/my_bookings/my_bookings.dart';
import '../../features/notifications/notifications.dart';
import '../../features/offers/offers.dart';
import '../../features/onboarding/onboarding.dart';
import '../../features/passenger_details/passenger_details.dart';
import '../../features/payments/payments.dart';
import '../../features/profile/profile.dart';
import '../../features/search/search.dart';
import '../../features/seat_selection/seat_selection.dart';
import '../../features/support/support.dart';
import '../shell/main_navigation_shell.dart';
import 'app_transitions.dart';
import 'route_names.dart';

GoRouter createAppRouter() {
  return GoRouter(
    navigatorKey: AppRoutes.navigatorKey,
    initialLocation: AppRoutes.splash,
    routes: [
      GoRoute(
        path: AppRoutes.splash,
        pageBuilder: (_, state) =>
            AppPageTransitions.fade(state: state, child: const SplashScreen()),
      ),
      GoRoute(
        path: AppRoutes.onboarding,
        pageBuilder: (_, state) =>
            AppPageTransitions.fade(state: state, child: const OnboardingScreen()),
      ),
      GoRoute(
        path: AppRoutes.login,
        pageBuilder: (_, state) =>
            AppPageTransitions.leftRightFade(state: state, child: const LoginScreen()),
      ),
      GoRoute(
        path: AppRoutes.register,
        pageBuilder: (_, state) =>
            AppPageTransitions.leftRightFade(state: state, child: const RegisterScreen()),
      ),
      GoRoute(
        path: AppRoutes.otp,
        pageBuilder: (_, state) {
          final args = (state.extra as Map<String, dynamic>?) ?? const {};
          return AppPageTransitions.slideFade(
            state: state,
            child: OtpScreen(
              target: args['target']?.toString() ?? '',
              purpose: args['purpose']?.toString() ?? 'LOGIN',
              devOtp: args['devOtp']?.toString(),
            ),
          );
        },
      ),
      GoRoute(
        path: AppRoutes.forgotPassword,
        pageBuilder: (_, state) =>
            AppPageTransitions.slideFade(state: state, child: const ForgotPasswordScreen()),
      ),
      StatefulShellRoute.indexedStack(
        builder: (context, state, shell) => MainNavigationShell(navigationShell: shell),
        branches: [
          StatefulShellBranch(
            routes: [GoRoute(path: AppRoutes.home, builder: (_, __) => const HomeScreen())],
          ),
          StatefulShellBranch(
            routes: [
              GoRoute(path: AppRoutes.myBookings, builder: (_, __) => const MyBookingsScreen()),
            ],
          ),
          StatefulShellBranch(
            routes: [GoRoute(path: AppRoutes.offers, builder: (_, __) => const OffersScreen())],
          ),
          StatefulShellBranch(
            routes: [GoRoute(path: AppRoutes.profile, builder: (_, __) => const ProfileScreen())],
          ),
        ],
      ),
      GoRoute(
        path: AppRoutes.locationPicker,
        pageBuilder: (_, state) => AppPageTransitions.fadeUp(
          state: state,
          child: LocationPickerScreen(isOrigin: (state.extra as bool?) ?? true),
        ),
      ),
      GoRoute(
        path: AppRoutes.searchResults,
        pageBuilder: (_, state) =>
            AppPageTransitions.slideFade(state: state, child: const SearchResultsScreen()),
      ),
      GoRoute(
        path: AppRoutes.busDetails,
        pageBuilder: (_, state) => AppPageTransitions.slideFade(
          state: state,
          child: BusDetailsScreen(schedule: state.extra! as BusScheduleModel),
        ),
      ),
      GoRoute(
        path: AppRoutes.seatSelection,
        pageBuilder: (_, state) => AppPageTransitions.slideFade(
          state: state,
          child: SeatSelectionScreen(schedule: state.extra! as BusScheduleModel),
        ),
      ),
      GoRoute(
        path: AppRoutes.boardingPoints,
        pageBuilder: (_, state) => AppPageTransitions.slideFade(
          state: state,
          child: BoardingPointsScreen(schedule: state.extra! as BusScheduleModel),
        ),
      ),
      GoRoute(
        path: AppRoutes.passengerDetails,
        pageBuilder: (_, state) =>
            AppPageTransitions.slideFade(state: state, child: const PassengerDetailsScreen()),
      ),
      GoRoute(
        path: AppRoutes.bookingSummary,
        pageBuilder: (_, state) =>
            AppPageTransitions.slideFade(state: state, child: const BookingSummaryScreen()),
      ),
      GoRoute(
        path: AppRoutes.payment,
        pageBuilder: (_, state) =>
            AppPageTransitions.slideFade(state: state, child: const PaymentScreen()),
      ),
      GoRoute(
        path: AppRoutes.bookingConfirmation,
        pageBuilder: (_, state) => AppPageTransitions.fadeUp(
          state: state,
          child: BookingConfirmationScreen(
            booking: (state.extra as Map<String, dynamic>?) ?? const {},
          ),
        ),
      ),
      GoRoute(
        path: AppRoutes.bookingDetail,
        pageBuilder: (_, state) => AppPageTransitions.slideFade(
          state: state,
          child: BookingDetailScreen(
            booking: (state.extra as Map<String, dynamic>?) ?? const {},
          ),
        ),
      ),
      GoRoute(
        path: AppRoutes.cancellation,
        pageBuilder: (_, state) => AppPageTransitions.slideFade(
          state: state,
          child: CancellationScreen(
            booking: (state.extra as Map<String, dynamic>?) ?? const {},
          ),
        ),
      ),
      GoRoute(
        path: AppRoutes.notifications,
        pageBuilder: (_, state) =>
            AppPageTransitions.slideFade(state: state, child: const NotificationsScreen()),
      ),
      GoRoute(
        path: AppRoutes.savedPassengers,
        pageBuilder: (_, state) =>
            AppPageTransitions.slideFade(state: state, child: const SavedPassengersScreen()),
      ),
      GoRoute(
        path: AppRoutes.support,
        pageBuilder: (_, state) =>
            AppPageTransitions.slideFade(state: state, child: const SupportScreen()),
      ),
      GoRoute(
        path: AppRoutes.legal,
        pageBuilder: (_, state) =>
            AppPageTransitions.slideFade(state: state, child: const LegalScreen()),
      ),
    ],
  );
}
