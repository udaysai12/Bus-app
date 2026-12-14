import 'package:flutter/material.dart';

abstract final class AppRoutes {
  static final GlobalKey<NavigatorState> navigatorKey = GlobalKey<NavigatorState>();
  static BuildContext? get context => navigatorKey.currentState?.overlay?.context;

  static const String splash = '/';
  static const String onboarding = '/onboarding';
  static const String login = '/login';
  static const String register = '/register';
  static const String otp = '/otp';
  static const String forgotPassword = '/forgot-password';
  static const String resetPassword = '/reset-password';

  static const String home = '/home';
  static const String myBookings = '/bookings';
  static const String offers = '/offers';
  static const String profile = '/profile';

  static const String locationPicker = '/locations';
  static const String searchResults = '/search-results';
  static const String busDetails = '/bus-details';
  static const String seatSelection = '/seat-selection';
  static const String boardingPoints = '/boarding-points';
  static const String passengerDetails = '/passenger-details';
  static const String bookingSummary = '/booking-summary';
  static const String payment = '/payment';
  static const String bookingConfirmation = '/booking-confirmation';
  static const String bookingDetail = '/booking-detail';
  static const String cancellation = '/cancellation';
  static const String notifications = '/notifications';
  static const String savedPassengers = '/saved-passengers';
  static const String support = '/support';
  static const String legal = '/legal';

  static const String conductorTrips = '/conductor/trips';
  static const String conductorTripDetail = '/conductor/trip-detail';
  static const String driverTrips = '/driver/trips';
  static const String tripChat = '/trip-chat';
}
