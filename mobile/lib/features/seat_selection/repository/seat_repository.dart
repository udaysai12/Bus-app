import 'package:uuid/uuid.dart';
import '../../../core/network/api_endpoints.dart';
import '../../../core/network/dio_client.dart';
import '../models/seat_model.dart';

class SeatRepository {
  SeatRepository({required DioClient dioClient}) : _dio = dioClient;
  final DioClient _dio;

  Future<({SeatLayoutSchemaModel layout, List<SeatModel> seats})> fetchScheduleSeats(
    String scheduleId,
  ) async {
    final res = await _dio.get(ApiEndpoints.scheduleSeats(scheduleId));
    final data = res['data'] as Map<String, dynamic>;
    final layout = SeatLayoutSchemaModel.fromJson(data['layout'] as Map<String, dynamic>);
    final rawSeats = data['seats'] as List<dynamic>? ?? const [];
    final seats = rawSeats.map((s) => SeatModel.fromJson(s as Map<String, dynamic>)).toList();
    return (layout: layout, seats: seats);
  }

  Future<({String reservationId, DateTime expiresAt})> reserveSeats({
    required String scheduleId,
    required List<String> seatIds,
  }) async {
    final idempotencyKey = const Uuid().v4();
    final res = await _dio.post(
      ApiEndpoints.reserveSeats(scheduleId),
      data: {'seatIds': seatIds, 'idempotencyKey': idempotencyKey},
      headers: {'Idempotency-Key': idempotencyKey},
    );
    final data = res['data'] as Map<String, dynamic>;
    return (
      reservationId: data['reservationId'].toString(),
      expiresAt: DateTime.parse(data['expiresAt'].toString()).toLocal(),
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
