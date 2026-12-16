import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/di/injection_container.dart';
import '../../../core/network/api_exception.dart';
import '../../boarding_points/models/route_point_model.dart';
import '../../search/search.dart';
import '../repository/booking_repository.dart';

class PassengerDraft {
  const PassengerDraft({
    required this.seatId,
    required this.seatNumber,
    required this.fullName,
    required this.age,
    required this.gender,
    this.passengerType = 'ADULT',
  });

  final String seatId;
  final String seatNumber;
  final String fullName;
  final int age;
  final String gender;
  final String passengerType;

  Map<String, dynamic> toJson() => {
        'seatId': seatId,
        'fullName': fullName,
        'age': age,
        'gender': gender,
        'passengerType': passengerType,
      };
}

class CheckoutState {
  const CheckoutState({
    this.schedule,
    this.boardingPoint,
    this.droppingPoint,
    this.passengers = const [],
    this.contactPhone = '',
    this.contactEmail = '',
    this.couponCode,
    this.discountAmount = 0,
    this.safetyPreference,
    this.isCompanionBooking = false,
    this.insuranceOpted = false,
    this.createdBooking,
    this.paymentOrder,
    this.isSubmitting = false,
    this.errorMessage,
    this.errorCode,
  });

  final BusScheduleModel? schedule;
  final RoutePointModel? boardingPoint;
  final RoutePointModel? droppingPoint;
  final List<PassengerDraft> passengers;
  final String contactPhone;
  final String contactEmail;
  final String? couponCode;
  final double discountAmount;
  final String? safetyPreference;
  final bool isCompanionBooking;
  final bool insuranceOpted;
  final Map<String, dynamic>? createdBooking;
  final Map<String, dynamic>? paymentOrder;
  final bool isSubmitting;
  final String? errorMessage;
  final String? errorCode;

  bool get isReservationExpired =>
      errorCode == 'RESERVATION_EXPIRED' ||
      (errorMessage?.toLowerCase().contains('expired') ?? false);

  bool get isWomenSafetyConflict =>
      errorCode == 'WOMEN_SAFETY_ADJACENCY_RESTRICTED' ||
      errorCode == 'WOMEN_RESERVED_SEAT' ||
      errorCode == 'WOMEN_SAFETY_PREFERENCE_MISMATCH' ||
      errorCode == 'WOMEN_SAFETY_PREFERENCE_REQUIRED' ||
      errorCode == 'SEAT_UNAVAILABLE';

  CheckoutState copyWith({
    BusScheduleModel? schedule,
    RoutePointModel? boardingPoint,
    RoutePointModel? droppingPoint,
    List<PassengerDraft>? passengers,
    String? contactPhone,
    String? contactEmail,
    String? couponCode,
    bool clearCoupon = false,
    double? discountAmount,
    String? safetyPreference,
    bool? isCompanionBooking,
    bool? insuranceOpted,
    Map<String, dynamic>? createdBooking,
    Map<String, dynamic>? paymentOrder,
    bool? isSubmitting,
    String? errorMessage,
    String? errorCode,
  }) {
    return CheckoutState(
      schedule: schedule ?? this.schedule,
      boardingPoint: boardingPoint ?? this.boardingPoint,
      droppingPoint: droppingPoint ?? this.droppingPoint,
      passengers: passengers ?? this.passengers,
      contactPhone: contactPhone ?? this.contactPhone,
      contactEmail: contactEmail ?? this.contactEmail,
      couponCode: clearCoupon ? null : (couponCode ?? this.couponCode),
      discountAmount: discountAmount ?? this.discountAmount,
      safetyPreference: safetyPreference ?? this.safetyPreference,
      isCompanionBooking: isCompanionBooking ?? this.isCompanionBooking,
      insuranceOpted: insuranceOpted ?? this.insuranceOpted,
      createdBooking: createdBooking ?? this.createdBooking,
      paymentOrder: paymentOrder ?? this.paymentOrder,
      isSubmitting: isSubmitting ?? this.isSubmitting,
      errorMessage: errorMessage,
      errorCode: errorCode,
    );
  }
}

final checkoutProvider = NotifierProvider<CheckoutNotifier, CheckoutState>(
  CheckoutNotifier.new,
);

class CheckoutNotifier extends Notifier<CheckoutState> {
  BookingRepository get _repo => sl<BookingRepository>();

  @override
  CheckoutState build() => const CheckoutState();

  void setSchedule(BusScheduleModel schedule) {
    state = CheckoutState(schedule: schedule);
  }

  void setPoints(RoutePointModel boarding, RoutePointModel dropping) {
    state = state.copyWith(boardingPoint: boarding, droppingPoint: dropping);
  }

  void setPassengers({
    required List<PassengerDraft> passengers,
    required String contactPhone,
    required String contactEmail,
    String? safetyPreference,
    bool isCompanionBooking = false,
  }) {
    state = state.copyWith(
      passengers: passengers,
      contactPhone: contactPhone,
      contactEmail: contactEmail,
      safetyPreference: safetyPreference,
      isCompanionBooking: isCompanionBooking,
    );
  }

  Future<String?> applyCoupon(String code, double baseFare) async {
    final normalized = code.trim().toUpperCase();
    if (normalized.length < 2) {
      return 'Enter a valid coupon code (at least 2 characters).';
    }
    try {
      final schedule = state.schedule;
      final discount = await _repo.validateCoupon(
        normalized,
        baseFare,
        operatorId: schedule?.operatorId,
        routeId: schedule?.routeId,
      );
      state = state.copyWith(
        couponCode: normalized,
        discountAmount: discount,
      );
      return null;
    } catch (e) {
      return e.toString();
    }
  }

  void removeCoupon() {
    state = state.copyWith(clearCoupon: true, discountAmount: 0);
  }

  void setInsuranceOpted(bool opted) {
    state = state.copyWith(insuranceOpted: opted);
  }

  Future<bool> initializeBookingAndPayment(String reservationId) async {
    if (state.boardingPoint == null || state.droppingPoint == null) return false;
    state = state.copyWith(isSubmitting: true, errorMessage: null, errorCode: null);
    try {
      final booking = await _repo.createBooking({
        'reservationId': reservationId,
        'boardingPointId': state.boardingPoint!.id,
        'droppingPointId': state.droppingPoint!.id,
        'contactPhone': state.contactPhone,
        'contactEmail': state.contactEmail,
        if (state.couponCode != null) 'couponCode': state.couponCode,
        if (state.safetyPreference != null)
          'safetyPreference': state.safetyPreference,
        'isCompanionBooking': state.isCompanionBooking,
        'insuranceOpted': state.insuranceOpted,
        'passengers': state.passengers.map((p) => p.toJson()).toList(),
      });
      final order = await _repo.createPaymentOrder(booking['id'].toString());
      state = state.copyWith(
        isSubmitting: false,
        createdBooking: booking,
        paymentOrder: order,
      );
      return true;
    } catch (e) {
      state = state.copyWith(
        isSubmitting: false,
        errorMessage: e.toString(),
        errorCode: e is ApiException ? e.code : null,
      );
      return false;
    }
  }

  Future<Map<String, dynamic>?> verifyPayment(String outcome) async {
    final payment = state.paymentOrder?['payment'] as Map<String, dynamic>?;
    if (payment == null) return null;
    state = state.copyWith(isSubmitting: true, errorMessage: null);
    try {
      final res = await _repo.verifyPayment(
        paymentId: payment['id'].toString(),
        outcome: outcome,
      );
      final bookingStatus = res['bookingStatus']?.toString();
      final updatedBooking = state.createdBooking == null || bookingStatus == null
          ? state.createdBooking
          : <String, dynamic>{...state.createdBooking!, 'status': bookingStatus};
      state = state.copyWith(isSubmitting: false, createdBooking: updatedBooking);
      return res;
    } catch (e) {
      state = state.copyWith(isSubmitting: false, errorMessage: e.toString());
      return null;
    }
  }

  Future<bool> retryPaymentOrder() async {
    final bookingId = state.createdBooking?['id']?.toString();
    if (bookingId == null) return false;
    try {
      final order = await _repo.createPaymentOrder(bookingId);
      state = state.copyWith(paymentOrder: order);
      return true;
    } catch (e) {
      state = state.copyWith(errorMessage: e.toString());
      return false;
    }
  }

  Future<bool> resumePendingBookingPayment(Map<String, dynamic> booking) async {
    final bookingId = booking['id']?.toString() ?? '';
    if (bookingId.isEmpty) return false;

    state = state.copyWith(isSubmitting: true, errorMessage: null, errorCode: null);
    try {
      final order = await _repo.createPaymentOrder(bookingId);
      final rawSchedule = booking['schedule'];
      final parsedSchedule = rawSchedule is Map<String, dynamic>
          ? BusScheduleModel.fromJson(rawSchedule)
          : state.schedule;
      state = state.copyWith(
        isSubmitting: false,
        schedule: parsedSchedule,
        createdBooking: booking,
        paymentOrder: order,
      );
      return true;
    } catch (e) {
      state = state.copyWith(
        isSubmitting: false,
        errorMessage: e.toString(),
        errorCode: e is ApiException ? e.code : null,
      );
      return false;
    }
  }
}
