import '../../../core/network/api_endpoints.dart';
import '../../../core/network/dio_client.dart';
import '../models/driver_models.dart';

class DriverRepository {
  DriverRepository({required DioClient dioClient}) : _dio = dioClient;

  final DioClient _dio;

  Future<List<DriverAssignedTrip>> fetchAssignedTrips() async {
    final res = await _dio.get(ApiEndpoints.driverTrips);
    final raw = res['data'] as List<dynamic>? ?? const [];
    return raw
        .whereType<Map<String, dynamic>>()
        .map(DriverAssignedTrip.fromJson)
        .toList();
  }

  Future<void> submitInspection({
    required String scheduleId,
    required int odometerKm,
    required Map<String, bool> checklist,
    String? notes,
  }) async {
    await _dio.post(
      ApiEndpoints.driverInspection(scheduleId),
      data: {
        'odometerKm': odometerKm,
        'checklist': checklist,
        if (notes != null && notes.isNotEmpty) 'notes': notes,
      },
    );
  }

  Future<void> updateTripStatus(String scheduleId, String status) async {
    await _dio.post(
      ApiEndpoints.driverStatus(scheduleId),
      data: {'status': status},
    );
  }

  Future<void> publishGpsPing({
    required String scheduleId,
    required double latitude,
    required double longitude,
    double? speedKmh,
    String? stopName,
  }) async {
    await _dio.post(
      ApiEndpoints.driverGps(scheduleId),
      data: {
        'latitude': latitude,
        'longitude': longitude,
        if (speedKmh != null) 'speedKmh': speedKmh,
        if (stopName != null && stopName.isNotEmpty) 'stopName': stopName,
      },
    );
  }

  Future<void> reportIncident({
    required String scheduleId,
    required String type,
    required String description,
    int? delayMinutes,
  }) async {
    await _dio.post(
      ApiEndpoints.driverIncidents(scheduleId),
      data: {
        'type': type,
        'description': description,
        if (delayMinutes != null) 'delayMinutes': delayMinutes,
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
      ApiEndpoints.driverDestinationAlert(scheduleId),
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
