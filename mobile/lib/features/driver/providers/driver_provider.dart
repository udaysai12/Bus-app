import 'dart:async';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:geolocator/geolocator.dart';
import '../../../core/di/injection_container.dart';
import '../models/driver_models.dart';
import '../repository/driver_repository.dart';

class DriverState {
  const DriverState({
    this.isLoading = false,
    this.isActing = false,
    this.trips = const [],
    this.autoGpsScheduleId,
    this.lastLat,
    this.lastLng,
    this.lastSpeedKmh,
    this.errorMessage,
  });

  final bool isLoading;
  final bool isActing;
  final List<DriverAssignedTrip> trips;
  final String? autoGpsScheduleId;
  final double? lastLat;
  final double? lastLng;
  final double? lastSpeedKmh;
  final String? errorMessage;

  DriverState copyWith({
    bool? isLoading,
    bool? isActing,
    List<DriverAssignedTrip>? trips,
    String? autoGpsScheduleId,
    bool clearAutoGps = false,
    double? lastLat,
    double? lastLng,
    double? lastSpeedKmh,
    String? errorMessage,
    bool clearError = false,
  }) {
    return DriverState(
      isLoading: isLoading ?? this.isLoading,
      isActing: isActing ?? this.isActing,
      trips: trips ?? this.trips,
      autoGpsScheduleId:
          clearAutoGps ? null : (autoGpsScheduleId ?? this.autoGpsScheduleId),
      lastLat: lastLat ?? this.lastLat,
      lastLng: lastLng ?? this.lastLng,
      lastSpeedKmh: lastSpeedKmh ?? this.lastSpeedKmh,
      errorMessage: clearError ? null : (errorMessage ?? this.errorMessage),
    );
  }
}

final driverProvider = NotifierProvider<DriverNotifier, DriverState>(
  DriverNotifier.new,
);

class DriverNotifier extends Notifier<DriverState> {
  DriverRepository get _repo => sl<DriverRepository>();
  StreamSubscription<Position>? _gpsSub;

  @override
  DriverState build() {
    ref.onDispose(() {
      _gpsSub?.cancel();
      _gpsSub = null;
    });
    return const DriverState();
  }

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
      if (status == 'COMPLETED' && state.autoGpsScheduleId == scheduleId) {
        await stopAutoGps();
      }
      await loadTrips();
      return true;
    } catch (_) {
      return false;
    } finally {
      state = state.copyWith(isActing: false);
    }
  }

  Future<bool> toggleAutoGps(String scheduleId, {bool? enable}) async {
    final shouldStart = enable ?? (state.autoGpsScheduleId != scheduleId);
    if (!shouldStart) {
      await stopAutoGps();
      return false;
    }

    await _gpsSub?.cancel();
    LocationPermission perm = await Geolocator.checkPermission();
    if (perm == LocationPermission.denied) {
      perm = await Geolocator.requestPermission();
    }
    if (perm == LocationPermission.denied || perm == LocationPermission.deniedForever) {
      state = state.copyWith(
        errorMessage: 'Location permission required for automatic background GPS.',
      );
      return false;
    }

    state = state.copyWith(autoGpsScheduleId: scheduleId, clearError: true);
    try {
      final pos = await Geolocator.getCurrentPosition(
        locationSettings: const LocationSettings(accuracy: LocationAccuracy.high),
      );
      await _pushPosition(scheduleId, pos);
    } catch (_) {}

    _gpsSub = Geolocator.getPositionStream(
      locationSettings: const LocationSettings(
        accuracy: LocationAccuracy.high,
        distanceFilter: 50,
      ),
    ).listen((pos) {
      unawaited(_pushPosition(scheduleId, pos));
    });
    return true;
  }

  Future<void> stopAutoGps() async {
    await _gpsSub?.cancel();
    _gpsSub = null;
    state = state.copyWith(clearAutoGps: true);
  }

  Future<void> _pushPosition(String scheduleId, Position pos) async {
    final speedKmh = (pos.speed * 3.6).clamp(0, 140).toDouble();
    state = state.copyWith(
      lastLat: pos.latitude,
      lastLng: pos.longitude,
      lastSpeedKmh: speedKmh,
    );
    try {
      await _repo.publishGpsPing(
        scheduleId: scheduleId,
        latitude: pos.latitude,
        longitude: pos.longitude,
        speedKmh: speedKmh,
        stopName: 'Auto Live GPS',
      );
    } catch (_) {}
  }

  Future<bool> sendDeviceGpsPing(String scheduleId, {String? stopName}) async {
    try {
      var perm = await Geolocator.checkPermission();
      if (perm == LocationPermission.denied) {
        perm = await Geolocator.requestPermission();
      }
      if (perm != LocationPermission.denied && perm != LocationPermission.deniedForever) {
        final pos = await Geolocator.getCurrentPosition(
          locationSettings: const LocationSettings(accuracy: LocationAccuracy.medium),
        );
        return await sendGpsPing(
          scheduleId: scheduleId,
          latitude: pos.latitude,
          longitude: pos.longitude,
          speedKmh: (pos.speed * 3.6).clamp(0, 140).toDouble(),
          stopName: stopName ?? 'Live Device GPS',
        );
      }
    } catch (_) {}
    return sendGpsPing(
      scheduleId: scheduleId,
      latitude: 17.4485,
      longitude: 78.3908,
      speedKmh: 65,
      stopName: stopName ?? 'Highway Toll Plaza',
    );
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
