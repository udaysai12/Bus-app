import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/di/injection_container.dart';
import '../../../core/extensions/datetime_extension.dart';
import '../models/city_model.dart';
import '../repository/locations_repository.dart';

class TripQueryState {
  TripQueryState({
    this.origin,
    this.destination,
    DateTime? journeyDate,
    this.returnDate,
    this.popularCities = const [],
    this.popularRoutes = const [],
    this.recentSearches = const [],
    this.isLoading = false,
  }) : journeyDate = (journeyDate ?? DateTime.now()).normalize;

  final CityModel? origin;
  final CityModel? destination;
  final DateTime journeyDate;
  final DateTime? returnDate;
  final List<CityModel> popularCities;
  final List<PopularRouteModel> popularRoutes;
  final List<Map<String, dynamic>> recentSearches;
  final bool isLoading;

  TripQueryState copyWith({
    CityModel? origin,
    CityModel? destination,
    DateTime? journeyDate,
    DateTime? returnDate,
    bool clearReturnDate = false,
    List<CityModel>? popularCities,
    List<PopularRouteModel>? popularRoutes,
    List<Map<String, dynamic>>? recentSearches,
    bool? isLoading,
  }) {
    return TripQueryState(
      origin: origin ?? this.origin,
      destination: destination ?? this.destination,
      journeyDate: journeyDate ?? this.journeyDate,
      returnDate: clearReturnDate ? null : (returnDate ?? this.returnDate),
      popularCities: popularCities ?? this.popularCities,
      popularRoutes: popularRoutes ?? this.popularRoutes,
      recentSearches: recentSearches ?? this.recentSearches,
      isLoading: isLoading ?? this.isLoading,
    );
  }
}

final tripQueryProvider = NotifierProvider<TripQueryNotifier, TripQueryState>(
  TripQueryNotifier.new,
);

class TripQueryNotifier extends Notifier<TripQueryState> {
  LocationsRepository get _repo => sl<LocationsRepository>();

  @override
  TripQueryState build() => TripQueryState();

  Future<void> loadInitial({bool forceRefresh = false}) async {
    state = state.copyWith(isLoading: true);
    try {
      final results = await Future.wait([
        _repo.getPopular(forceRefresh: forceRefresh),
        _repo.getRecentSearches(),
      ]);
      final popular =
          results[0] as ({List<CityModel> cities, List<PopularRouteModel> routes});
      final recent = results[1] as List<Map<String, dynamic>>;
      state = state.copyWith(
        popularCities: popular.cities,
        popularRoutes: popular.routes,
        recentSearches: recent,
        origin: state.origin ?? (popular.cities.isNotEmpty ? popular.cities.first : null),
        destination: state.destination ?? (popular.cities.length > 1 ? popular.cities[1] : null),
        isLoading: false,
      );
    } catch (_) {
      state = state.copyWith(isLoading: false);
    }
  }

  void setOrigin(CityModel city) => state = state.copyWith(origin: city);
  void setDestination(CityModel city) => state = state.copyWith(destination: city);
  void setJourneyDate(DateTime date) => state = state.copyWith(journeyDate: date.normalize);
  void setReturnDate(DateTime? date) =>
      state = state.copyWith(returnDate: date?.normalize, clearReturnDate: date == null);

  void swapCities() {
    state = state.copyWith(origin: state.destination, destination: state.origin);
  }

  Future<void> recordSearch() async {
    if (state.origin == null || state.destination == null) return;
    await _repo.saveRecentSearch({
      'originCityId': state.origin!.id,
      'originName': state.origin!.name,
      'destinationCityId': state.destination!.id,
      'destinationName': state.destination!.name,
      'date': state.journeyDate.apiDate,
    });
    final recent = await _repo.getRecentSearches();
    state = state.copyWith(recentSearches: recent);
  }
}
