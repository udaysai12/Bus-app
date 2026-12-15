import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/di/injection_container.dart';
import '../models/driver_models.dart';
import '../repository/driver_repository.dart';

class DriverState {
  const DriverState({
    this.isLoading = false,
    this.isActing = false,
    this.trips = const [],
    this.errorMessage,
  });

  final bool isLoading;
  final bool isActing;
  final List<DriverAssignedTrip> trips;
  final String? errorMessage;

  DriverState copyWith({
    bool? isLoading,
    bool? isActing,
    List<DriverAssignedTrip>? trips,
    String? errorMessage,
    bool clearError = false,
  }) {
    return DriverState(
      isLoading: isLoading ?? this.isLoading,
      isActing: isActing ?? this.isActing,
      trips: trips ?? this.trips,
      errorMessage: clearError ? null : (errorMessage ?? this.errorMessage),
    );
  }
}

final driverProvider = NotifierProvider<DriverNotifier, DriverState>(
  DriverNotifier.new,
);

class DriverNotifier extends Notifier<DriverState> {
  DriverRepository get _repo => sl<DriverRepository>();

  @override
  DriverState build() => const DriverState();

  Future<void> loadTrips() async {
    state = state.copyWith(isLoading: true, clearError: true);
    try {
      final list = await _repo.fetchAssignedTrips();
      state = state.copyWith(isLoading: false, trips: list);
    } catch (e) {
      state = state.copyWith(isLoading: false, errorMessage: e.toString());
    }
  }

  Future<bool> submitInspection({
    required String scheduleId,
    required int odometerKm,
    required Map<String, bool> checklist,
    String? notes,
  }) async {
    state = state.copyWith(isActing: true);
    try {
      await _repo.submitInspection(
        scheduleId: scheduleId,
        odometerKm: odometerKm,
        checklist: checklist,
        notes: notes,
      );
      await loadTrips();
      return true;
    } catch (_) {
      return false;
    } finally {
      state = state.copyWith(isActing: false);
    }
  }

  Future<bool> updateStatus(String scheduleId, String status) async {
    state = state.copyWith(isActing: true);
    try {
      await _repo.updateTripStatus(scheduleId, status);
      await loadTrips();
      return true;
    } catch (_) {
      return false;
    } finally {
      state = state.copyWith(isActing: false);
    }
  }

  Future<bool> sendGpsPing({
    required String scheduleId,
    required double latitude,
    required double longitude,
    double speedKmh = 62,
    String? stopName,
  }) async {
    state = state.copyWith(isActing: true);
    try {
      await _repo.publishGpsPing(
        scheduleId: scheduleId,
        latitude: latitude,
        longitude: longitude,
        speedKmh: speedKmh,
        stopName: stopName,
      );
      await loadTrips();
      return true;
    } catch (_) {
      return false;
    } finally {
      state = state.copyWith(isActing: false);
    }
  }

  Future<bool> reportIncident({
    required String scheduleId,
    required String type,
    required String description,
    int? delayMinutes,
  }) async {
    state = state.copyWith(isActing: true);
    try {
      await _repo.reportIncident(
        scheduleId: scheduleId,
        type: type,
        description: description,
        delayMinutes: delayMinutes,
      );
      await loadTrips();
      return true;
    } catch (_) {
      return false;
    } finally {
      state = state.copyWith(isActing: false);
    }
  }

  Future<int?> sendDestinationAlert({
    required String scheduleId,
    String mode = 'REACHED',
    String? stopName,
    String? message,
  }) async {
    state = state.copyWith(isActing: true);
    try {
      return await _repo.sendDestinationAlert(
        scheduleId: scheduleId,
        mode: mode,
        stopName: stopName,
        message: message,
      );
    } catch (_) {
      return null;
    } finally {
      state = state.copyWith(isActing: false);
    }
  }
}
