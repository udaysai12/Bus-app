import '../../../core/network/api_endpoints.dart';
import '../../../core/network/dio_client.dart';
import '../models/bus_schedule_model.dart';

class SearchRepository {
  SearchRepository({required DioClient dioClient}) : _dio = dioClient;
  final DioClient _dio;

  Future<List<BusScheduleModel>> searchBuses(
    Map<String, dynamic> params, {
    bool forceRefresh = false,
  }) async {
    final clean = <String, dynamic>{};
    params.forEach((key, value) {
      if (value != null && value.toString().isNotEmpty) {
        clean[key] = value;
      }
    });
    final sortedKeys = clean.keys.toList()..sort();
    final keySuffix = sortedKeys.map((k) => '$k=${clean[k]}').join('&');

    final res = await _dio.get(
      ApiEndpoints.busesSearch,
      query: clean,
      cacheKey: 'search_$keySuffix',
      cacheTtl: const Duration(minutes: 2),
      persistCache: false,
      forceRefresh: forceRefresh,
    );
    final list = res['data'] as List<dynamic>? ?? const [];
    return list.map((e) => BusScheduleModel.fromJson(e as Map<String, dynamic>)).toList();
  }

  Future<Map<String, dynamic>> getScheduleDetails(
    String scheduleId, {
    bool forceRefresh = false,
  }) async {
    final res = await _dio.get(
      ApiEndpoints.scheduleDetails(scheduleId),
      cacheKey: 'schedule_detail_$scheduleId',
      cacheTtl: const Duration(minutes: 3),
      persistCache: false,
      forceRefresh: forceRefresh,
    );
    return res['data'] as Map<String, dynamic>? ?? const {};
  }
}
