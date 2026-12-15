import '../../../core/network/api_endpoints.dart';
import '../../../core/network/dio_client.dart';
import '../models/conductor_models.dart';

class ConductorRepository {
  ConductorRepository({required DioClient dioClient}) : _dio = dioClient;

  final DioClient _dio;

  Future<List<ConductorAssignedTrip>> fetchAssignedTrips() async {
    final res = await _dio.get(ApiEndpoints.conductorTrips);
    final raw = res['data'] as List<dynamic>? ?? const [];
    return raw
        .whereType<Map<String, dynamic>>()
        .map(ConductorAssignedTrip.fromJson)
        .toList();
  }

  Future<ConductorTripOverview> fetchTripOverview(String scheduleId) async {
    final res = await _dio.get(ApiEndpoints.conductorTripOverview(scheduleId));
    return ConductorTripOverview.fromJson(res['data'] as Map<String, dynamic>);
  }

  Future<QrVerifyResult> verifyQrCode({
    required String scheduleId,
    required String code,
    bool markBoarded = true,
  }) async {
    final res = await _dio.post(
      ApiEndpoints.conductorVerifyQr,
      data: {
        'scheduleId': scheduleId,
        'code': code,
        'markBoarded': markBoarded,
      },
    );
    return QrVerifyResult.fromJson(res['data'] as Map<String, dynamic>);
  }

  Future<void> updateBoardingStatus({
    required String scheduleId,
    required List<String> bookingSeatIds,
    required String status,
  }) async {
    await _dio.post(
      ApiEndpoints.conductorBoarding,
      data: {
        'scheduleId': scheduleId,
        'bookingSeatIds': bookingSeatIds,
        'status': status,
      },
    );
  }

  Future<({Map<String, dynamic> bookingMeta, List<TripChatMessageItem> messages})>
      fetchBookingChat(String bookingId) async {
    final res = await _dio.get(ApiEndpoints.bookingChat(bookingId));
    final data = res['data'] as Map<String, dynamic>? ?? const {};
    final bookingMeta = data['booking'] as Map<String, dynamic>? ?? const {};
    final messages = (data['messages'] as List<dynamic>? ?? const [])
        .whereType<Map<String, dynamic>>()
        .map(TripChatMessageItem.fromJson)
        .toList();
    return (bookingMeta: bookingMeta, messages: messages);
  }

  Future<TripChatMessageItem> sendBookingChatMessage(
    String bookingId,
    String message,
  ) async {
    final res = await _dio.post(
      ApiEndpoints.bookingChat(bookingId),
      data: {'message': message},
    );
    return TripChatMessageItem.fromJson(res['data'] as Map<String, dynamic>);
  }

  Future<Map<String, dynamic>> createOnboardBooking({
    required String scheduleId,
    required List<String> seatIds,
    required String passengerName,
    required int passengerAge,
    required String passengerGender,
    required String contactPhone,
    required String paymentMethod,
  }) async {
    final res = await _dio.post(
      ApiEndpoints.conductorOnboardBooking(scheduleId),
      data: {
        'seatIds': seatIds,
        'passengerName': passengerName,
        'passengerAge': passengerAge,
        'passengerGender': passengerGender,
        'contactPhone': contactPhone,
        'paymentMethod': paymentMethod,
      },
    );
    return res['data'] as Map<String, dynamic>? ?? const {};
  }

  Future<Map<String, dynamic>> fetchShiftClose(String scheduleId) async {
    final res = await _dio.get(ApiEndpoints.conductorShiftClose(scheduleId));
    return res['data'] as Map<String, dynamic>? ?? const {};
  }

  Future<ConductorLuggageTagItem> verifyLuggageQr({
    required String scheduleId,
    required String tagCode,
  }) async {
    final res = await _dio.post(
      ApiEndpoints.conductorVerifyLuggageQr,
      data: {'scheduleId': scheduleId, 'tagCode': tagCode},
    );
    return ConductorLuggageTagItem.fromJson(res['data'] as Map<String, dynamic>);
  }

  Future<void> updateLuggageStatus({
    required String scheduleId,
    required String luggageTagId,
    required String status,
    String? notes,
  }) async {
    await _dio.post(
      ApiEndpoints.conductorLuggageStatus,
      data: {
        'scheduleId': scheduleId,
        'luggageTagId': luggageTagId,
        'status': status,
        if (notes != null && notes.trim().isNotEmpty) 'notes': notes.trim(),
      },
    );
  }

  Future<int> sendDestinationAlert({
    required String scheduleId,
    String mode = 'REACHED',
    String? stopName,
    String? message,
  }) async {
    final res = await _dio.post(
      ApiEndpoints.conductorDestinationAlert(scheduleId),
      data: {
        'mode': mode,
        if (stopName != null && stopName.trim().isNotEmpty) 'stopName': stopName.trim(),
        if (message != null && message.trim().isNotEmpty) 'message': message.trim(),
      },
    );
    final data = res['data'] as Map<String, dynamic>? ?? const {};
    return (data['notifiedCount'] as num?)?.toInt() ?? 0;
  }
}
