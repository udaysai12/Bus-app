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
}
