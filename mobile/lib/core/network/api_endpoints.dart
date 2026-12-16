abstract final class ApiEndpoints {
  static const String register = '/auth/register';
  static const String login = '/auth/login';
  static const String googleLogin = '/auth/google';
  static const String sendOtp = '/auth/send-otp';
  static const String verifyOtp = '/auth/verify-otp';
  static const String refresh = '/auth/refresh';
  static const String logout = '/auth/logout';
  static const String forgotPassword = '/auth/forgot-password';
  static const String resetPassword = '/auth/reset-password';

  static const String me = '/users/me';
  static const String registerFcmToken = '/users/me/fcm-token';
  static const String uploadAvatar = '/users/me/avatar';
  static const String passengers = '/passengers';
  static String passengerById(String id) => '/passengers/$id';

  static const String locationsSearch = '/locations/search';
  static const String locationsPopular = '/locations/popular';
  static const String locationsRecent = '/locations/recent';

  static const String busesSearch = '/buses/search';
  static String busDetails(String busId) => '/buses/$busId';
  static String busReliability(String busId) => '/buses/$busId/reliability';
  static String scheduleDetails(String scheduleId) => '/schedules/$scheduleId';
  static String scheduleTracking(String scheduleId) => '/schedules/$scheduleId/tracking';
  static String scheduleSeats(String scheduleId) => '/schedules/$scheduleId/seats';
  static String reserveSeats(String scheduleId) => '/schedules/$scheduleId/reservations';
  static String reservationById(String id) => '/reservations/$id';
  static String boardingPoints(String scheduleId) => '/schedules/$scheduleId/boarding-points';
  static String droppingPoints(String scheduleId) => '/schedules/$scheduleId/dropping-points';

  static const String coupons = '/coupons';
  static const String validateCoupon = '/coupons/validate';
  static const String offers = '/offers';

  static const String bookings = '/bookings';
  static String bookingById(String id) => '/bookings/$id';
  static String bookingTicket(String id) => '/bookings/$id/ticket';
  static String cancelBooking(String id) => '/bookings/$id/cancel';
  static String bookingRefund(String id) => '/bookings/$id/refund';
  static String bookingCrew(String id) => '/bookings/$id/crew';
  static String bookingMaskedCall(String id) => '/bookings/$id/masked-call';
  static String bookingResendTicket(String id) => '/bookings/$id/resend-ticket';

  static const String createPayment = '/payments/create';
  static const String verifyPayment = '/payments/verify';
  static String paymentById(String id) => '/payments/$id';

  static const String notifications = '/notifications';
  static const String refreshNotificationRecommendations = '/notifications/recommendations/refresh';
  static String markNotificationRead(String id) => '/notifications/$id/read';
  static const String markAllNotificationsRead = '/notifications/read-all';

  static const String reviews = '/reviews';
  static const String faqs = '/support/faqs';
  static const String supportTickets = '/support/tickets';

  static const String conductorTrips = '/conductor/trips';
  static String conductorTripOverview(String scheduleId) => '/conductor/trips/$scheduleId/overview';
  static const String conductorVerifyQr = '/conductor/tickets/verify-qr';
  static const String conductorBoarding = '/conductor/boarding';
  static const String conductorVerifyLuggageQr = '/conductor/luggage/verify-qr';
  static const String conductorLuggageStatus = '/conductor/luggage/status';
  static String conductorOnboardBooking(String scheduleId) =>
      '/conductor/trips/$scheduleId/onboard-booking';
  static String conductorShiftClose(String scheduleId) =>
      '/conductor/trips/$scheduleId/shift-close';
  static String conductorDestinationAlert(String scheduleId) =>
      '/conductor/trips/$scheduleId/destination-alert';
  static const String conductorSyncEvents = '/conductor/sync-events';
  static String bookingChat(String bookingId) => '/bookings/$bookingId/chat';

  static const String driverTrips = '/driver/trips';
  static String driverInspection(String scheduleId) => '/driver/trips/$scheduleId/inspection';
  static String driverStatus(String scheduleId) => '/driver/trips/$scheduleId/status';
  static String driverGps(String scheduleId) => '/driver/trips/$scheduleId/gps';
  static String driverIncidents(String scheduleId) => '/driver/trips/$scheduleId/incidents';
  static String driverDestinationAlert(String scheduleId) =>
      '/driver/trips/$scheduleId/destination-alert';

  static const String pricingQuote = '/pricing/quote';
  static const String roundTripSearch = '/search/return-options';
  static const String roundTripBooking = '/bookings/round-trip';
  static String rescheduleBooking(String bookingId) => '/bookings/$bookingId/reschedule';
  static String shareJourney(String bookingId) => '/bookings/$bookingId/share';
  static String bookingLuggageTags(String bookingId) => '/bookings/$bookingId/luggage-tags';
  static const String userLoyalty = '/users/me/loyalty';
  static const String applyReferral = '/users/me/referral';
}
