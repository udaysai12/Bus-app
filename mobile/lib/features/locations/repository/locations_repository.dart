import '../../../core/network/api_endpoints.dart';
import '../../../core/network/dio_client.dart';
import '../../../core/storage/local_storage.dart';
import '../models/city_model.dart';

class LocationsRepository {
  LocationsRepository({
    required DioClient dioClient,
    required LocalStorageService localStorage,
  })  : _dio = dioClient,
        _local = localStorage;

  final DioClient _dio;
  final LocalStorageService _local;

  Future<List<CityModel>> searchCities(String query) async {
    final normalized = query.trim().toLowerCase();
    final res = await _dio.get(
      ApiEndpoints.locationsSearch,
      query: {'q': query},
      cacheKey: 'locations_search_$normalized',
      cacheTtl: const Duration(minutes: 5),
      persistCache: false,
    );
    final list = res['data'] as List<dynamic>? ?? const [];
    return list.map((e) => CityModel.fromJson(e as Map<String, dynamic>)).toList();
  }

  Future<({List<CityModel> cities, List<PopularRouteModel> routes})> getPopular({
    bool forceRefresh = false,
  }) async {
    final res = await _dio.get(
      ApiEndpoints.locationsPopular,
      cacheKey: 'locations_popular',
      cacheTtl: const Duration(minutes: 15),
      forceRefresh: forceRefresh,
    );
    final data = res['data'] as Map<String, dynamic>? ?? const {};
    final citiesRaw = data['cities'] as List<dynamic>? ?? const [];
    final routesRaw = data['popularRoutes'] as List<dynamic>? ?? const [];
    return (
      cities: citiesRaw.map((e) => CityModel.fromJson(e as Map<String, dynamic>)).toList(),
      routes: routesRaw.map((e) => PopularRouteModel.fromJson(e as Map<String, dynamic>)).toList(),
    );
  }

  Future<List<Map<String, dynamic>>> getRecentSearches() => _local.getRecentSearches();

  Future<void> saveRecentSearch(Map<String, dynamic> entry) async {
    await _local.saveRecentSearch(entry);
    try {
      await _dio.post(ApiEndpoints.locationsRecent, data: entry);
    } catch (_) {
      // Non-blocking if guest
    }
  }
}
