import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/di/injection_container.dart';
import '../../../core/extensions/datetime_extension.dart';
import '../../locations/locations.dart';
import '../models/bus_schedule_model.dart';
import '../repository/search_repository.dart';

class BusFilterState {
  const BusFilterState({
    this.isAc,
    this.sleeper = false,
    this.seater = false,
    this.category,
    this.berthType,
    this.departureSlot,
    this.maxFare,
    this.minRating,
    this.womenFriendly = false,
    this.sortBy = 'recommended',
  });

  final bool? isAc;
  final bool sleeper;
  final bool seater;
  final String? category;
  final String? berthType;
  final String? departureSlot;
  final double? maxFare;
  final double? minRating;
  final bool womenFriendly;
  final String sortBy;

  BusFilterState copyWith({
    bool? isAc,
    bool clearAc = false,
    bool? sleeper,
    bool? seater,
    String? category,
    bool clearCategory = false,
    String? berthType,
    bool clearBerth = false,
    String? departureSlot,
    bool clearSlot = false,
    double? maxFare,
    bool clearMaxFare = false,
    double? minRating,
    bool clearRating = false,
    bool? womenFriendly,
    String? sortBy,
  }) {
    return BusFilterState(
      isAc: clearAc ? null : (isAc ?? this.isAc),
      sleeper: sleeper ?? this.sleeper,
      seater: seater ?? this.seater,
      category: clearCategory ? null : (category ?? this.category),
      berthType: clearBerth ? null : (berthType ?? this.berthType),
      departureSlot: clearSlot ? null : (departureSlot ?? this.departureSlot),
      maxFare: clearMaxFare ? null : (maxFare ?? this.maxFare),
      minRating: clearRating ? null : (minRating ?? this.minRating),
      womenFriendly: womenFriendly ?? this.womenFriendly,
      sortBy: sortBy ?? this.sortBy,
    );
  }
}

class SearchResultsState {
  const SearchResultsState({
    this.isLoading = false,
    this.buses = const [],
    this.filters = const BusFilterState(),
    this.errorMessage,
  });

  final bool isLoading;
  final List<BusScheduleModel> buses;
  final BusFilterState filters;
  final String? errorMessage;

  SearchResultsState copyWith({
    bool? isLoading,
    List<BusScheduleModel>? buses,
    BusFilterState? filters,
    String? errorMessage,
  }) {
    return SearchResultsState(
      isLoading: isLoading ?? this.isLoading,
      buses: buses ?? this.buses,
      filters: filters ?? this.filters,
      errorMessage: errorMessage,
    );
  }
}

final searchResultsProvider = NotifierProvider<SearchResultsNotifier, SearchResultsState>(
  SearchResultsNotifier.new,
);

class SearchResultsNotifier extends Notifier<SearchResultsState> {
  SearchRepository get _repo => sl<SearchRepository>();

  @override
  SearchResultsState build() => const SearchResultsState();

  Future<void> search() async {
    final trip = ref.read(tripQueryProvider);
    state = state.copyWith(isLoading: true, errorMessage: null);
    try {
      final f = state.filters;
      final list = await _repo.searchBuses({
        if (trip.origin != null) 'originCityId': trip.origin!.id,
        if (trip.destination != null) 'destinationCityId': trip.destination!.id,
        'date': trip.journeyDate.apiDate,
        if (f.isAc != null) 'isAc': f.isAc.toString(),
        if (f.sleeper) 'sleeper': 'true',
        if (f.seater) 'seater': 'true',
        if (f.category != null) 'category': f.category,
        if (f.berthType != null) 'berthType': f.berthType,
        if (f.departureSlot != null) 'departureSlot': f.departureSlot,
        if (f.maxFare != null) 'maxFare': f.maxFare,
        if (f.minRating != null) 'minRating': f.minRating,
        if (f.womenFriendly) 'womenFriendly': 'true',
        'sortBy': f.sortBy,
      });
      state = state.copyWith(isLoading: false, buses: list);
    } catch (e) {
      state = state.copyWith(isLoading: false, errorMessage: e.toString());
    }
  }

  void updateSort(String sortBy) {
    state = state.copyWith(filters: state.filters.copyWith(sortBy: sortBy));
    search();
  }

  void applyFilters(BusFilterState filters) {
    state = state.copyWith(filters: filters);
    search();
  }

  void presetFilters(BusFilterState filters) {
    state = state.copyWith(filters: filters);
  }

  void resetFiltersState() {
    state = state.copyWith(filters: const BusFilterState());
  }

  void resetFilters() {
    state = state.copyWith(filters: const BusFilterState());
    search();
  }
}
