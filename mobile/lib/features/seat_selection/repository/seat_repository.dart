import 'package:uuid/uuid.dart';
import '../../../core/network/api_endpoints.dart';
import '../../../core/network/dio_client.dart';
import '../models/seat_model.dart';

class SeatRepository {
  SeatRepository({required DioClient dioClient}) : _dio = dioClient;
  final DioClient _dio;

  Future<
      ({
        SeatLayoutSchemaModel layout,
        List<SeatModel> seats,
        WomenSafetyPolicyModel safetyPolicy,
        List<String> suggestedSeatIds,
      })> fetchScheduleSeats(
    String scheduleId, {
    String? passengerGender,
    String? safetyPreference,
    bool isCompanionBooking = false,
  }) async {
    final query = <String, dynamic>{
      if (passengerGender != null && passengerGender.isNotEmpty)
        'passengerGender': passengerGender,
      if (safetyPreference != null && safetyPreference.isNotEmpty)
        'safetyPreference': safetyPreference,
      if (isCompanionBooking) 'isCompanionBooking': 'true',
    };
    final res = await _dio.get(
      ApiEndpoints.scheduleSeats(scheduleId),
      query: query.isEmpty ? null : query,
    );
    final data = res['data'] as Map<String, dynamic>;
    final layout = SeatLayoutSchemaModel.fromJson(data['layout'] as Map<String, dynamic>);
    final rawSeats = data['seats'] as List<dynamic>? ?? const [];
    final seats = rawSeats.map((s) => SeatModel.fromJson(s as Map<String, dynamic>)).toList();
    final safetyPolicy = WomenSafetyPolicyModel.fromJson(
      data['safetyPolicy'] as Map<String, dynamic>?,
    );
    final suggestedSeatIds = (data['suggestedSeatIds'] as List<dynamic>? ?? const [])
        .map((e) => e.toString())
        .toList();
    return (
      layout: layout,
      seats: seats,
      safetyPolicy: safetyPolicy,
      suggestedSeatIds: suggestedSeatIds,
    );
  }

  Future<({String reservationId, DateTime expiresAt, List<String> safetyWarnings})>
      reserveSeats({
    required String scheduleId,
    required List<String> seatIds,
    String? passengerGender,
    String? safetyPreference,
    bool isCompanionBooking = false,
  }) async {
    final idempotencyKey = const Uuid().v4();
    final res = await _dio.post(
      ApiEndpoints.reserveSeats(scheduleId),
      data: {
        'seatIds': seatIds,
        'idempotencyKey': idempotencyKey,
        if (passengerGender != null && passengerGender.isNotEmpty)
          'passengerGender': passengerGender,
        if (safetyPreference != null && safetyPreference.isNotEmpty)
          'safetyPreference': safetyPreference,
        'isCompanionBooking': isCompanionBooking,
      },
      headers: {'Idempotency-Key': idempotencyKey},
    );
    final data = res['data'] as Map<String, dynamic>;
    final warnings = (data['safetyWarnings'] as List<dynamic>? ?? const [])
        .map((e) => e.toString())
        .toList();
    return (
      reservationId: data['reservationId'].toString(),
      expiresAt: DateTime.parse(data['expiresAt'].toString()).toLocal(),
      safetyWarnings: warnings,
    );
  }

  Future<void> releaseReservation(String reservationId) async {
    try {
      await _dio.delete(ApiEndpoints.reservationById(reservationId));
    } catch (_) {
      // Safe best-effort cleanup
    }
  }
}
