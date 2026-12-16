import 'dart:async';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/di/injection_container.dart';
import '../../../core/network/socket_service.dart';
import '../../../core/storage/secure_storage.dart';
import '../models/conductor_models.dart';
import '../repository/conductor_repository.dart';

class ConductorState {
  const ConductorState({
    this.isLoadingTrips = false,
    this.isLoadingOverview = false,
    this.isVerifying = false,
    this.isUpdatingBoarding = false,
    this.isOfflineMode = false,
    this.isSyncingOffline = false,
    this.pendingSyncCount = 0,
    this.trips = const [],
    this.overview,
    this.activeDeck = 'LOWER',
    this.lastVerifyResult,
    this.verifyError,
    this.errorMessage,
  });

  final bool isLoadingTrips;
  final bool isLoadingOverview;
  final bool isVerifying;
  final bool isUpdatingBoarding;
  final bool isOfflineMode;
  final bool isSyncingOffline;
  final int pendingSyncCount;
  final List<ConductorAssignedTrip> trips;
  final ConductorTripOverview? overview;
  final String activeDeck;
  final QrVerifyResult? lastVerifyResult;
  final String? verifyError;
  final String? errorMessage;

  ConductorState copyWith({
    bool? isLoadingTrips,
    bool? isLoadingOverview,
    bool? isVerifying,
    bool? isUpdatingBoarding,
    bool? isOfflineMode,
    bool? isSyncingOffline,
    int? pendingSyncCount,
    List<ConductorAssignedTrip>? trips,
    ConductorTripOverview? overview,
    String? activeDeck,
    QrVerifyResult? lastVerifyResult,
    bool clearVerifyResult = false,
    String? verifyError,
    bool clearVerifyError = false,
    String? errorMessage,
    bool clearError = false,
  }) {
    return ConductorState(
      isLoadingTrips: isLoadingTrips ?? this.isLoadingTrips,
      isLoadingOverview: isLoadingOverview ?? this.isLoadingOverview,
      isVerifying: isVerifying ?? this.isVerifying,
      isUpdatingBoarding: isUpdatingBoarding ?? this.isUpdatingBoarding,
      isOfflineMode: isOfflineMode ?? this.isOfflineMode,
      isSyncingOffline: isSyncingOffline ?? this.isSyncingOffline,
      pendingSyncCount: pendingSyncCount ?? this.pendingSyncCount,
      trips: trips ?? this.trips,
      overview: overview ?? this.overview,
      activeDeck: activeDeck ?? this.activeDeck,
      lastVerifyResult:
          clearVerifyResult ? null : (lastVerifyResult ?? this.lastVerifyResult),
      verifyError: clearVerifyError ? null : (verifyError ?? this.verifyError),
      errorMessage: clearError ? null : (errorMessage ?? this.errorMessage),
    );
  }
}

final conductorProvider = NotifierProvider<ConductorNotifier, ConductorState>(
  ConductorNotifier.new,
);

class ConductorNotifier extends Notifier<ConductorState> {
  ConductorRepository get _repo => sl<ConductorRepository>();
  SocketService get _socket => sl<SocketService>();

  @override
  ConductorState build() => const ConductorState();

  Future<void> loadTrips() async {
    state = state.copyWith(isLoadingTrips: true, clearError: true);
    try {
      final trips = await _repo.fetchAssignedTrips();
      state = state.copyWith(isLoadingTrips: false, trips: trips);
    } catch (e) {
      state = state.copyWith(isLoadingTrips: false, errorMessage: e.toString());
    }
  }

  Future<void> loadOverview(String scheduleId, {bool showSpinner = true}) async {
    if (showSpinner) {
      state = state.copyWith(
        isLoadingOverview: true,
        clearError: true,
        clearVerifyResult: true,
        clearVerifyError: true,
      );
    }
    try {
      final overview = await _repo.fetchTripOverview(scheduleId);
      final pending = await _repo.offlineService.getPendingEvents(scheduleId: scheduleId);
      state = state.copyWith(
        isLoadingOverview: false,
        overview: overview,
        isOfflineMode: false,
        pendingSyncCount: pending.length,
      );
      if (pending.isNotEmpty) {
        unawaited(syncOfflineEvents(scheduleId));
      }

      final token = await sl<SecureStorageService>().getAccessToken();
      _socket.ensureConnected(accessToken: token);
      _socket.onBoardingUpdated((payload) {
        if (payload['scheduleId'] == scheduleId) {
          loadOverview(scheduleId, showSpinner: false);
        }
      });
      _socket.onSeatUpdates((_, payload) {
        if (payload['scheduleId'] == scheduleId) {
          loadOverview(scheduleId, showSpinner: false);
        }
      });
      _socket.joinConductorSchedule(scheduleId);
    } catch (e) {
      final cached = await _repo.loadOfflineOverview(scheduleId);
      final pending = await _repo.offlineService.getPendingEvents(scheduleId: scheduleId);
      if (cached != null) {
        state = state.copyWith(
          isLoadingOverview: false,
          overview: cached,
          isOfflineMode: true,
          pendingSyncCount: pending.length,
          clearError: true,
        );
      } else {
        state = state.copyWith(isLoadingOverview: false, errorMessage: e.toString());
      }
    }
  }

  void leaveOverview(String scheduleId) {
    _socket.leaveConductorSchedule(scheduleId);
  }

  void setDeck(String deck) {
    state = state.copyWith(activeDeck: deck);
  }

  Future<bool> verifyQr({
    required String scheduleId,
    required String code,
    bool markBoarded = true,
  }) async {
    state = state.copyWith(
      isVerifying: true,
      clearVerifyError: true,
      clearVerifyResult: true,
    );
    try {
      final result = await _repo.verifyQrCode(
        scheduleId: scheduleId,
        code: code,
        markBoarded: markBoarded,
      );
      state = state.copyWith(isVerifying: false, lastVerifyResult: result, isOfflineMode: false);
      unawaited(loadOverview(scheduleId, showSpinner: false));
      return true;
    } catch (e) {
      final cached = await _repo.offlineService.loadCachedOverviewJson(scheduleId);
      if (cached != null) {
        final offlineResult = _repo.offlineService.verifyOfflineInManifest(
          cachedOverview: cached,
          code: code,
        );
        if (offlineResult != null) {
          final count = await _repo.offlineService.enqueueOfflineEvent(
            scheduleId: scheduleId,
            type: 'VERIFY_QR',
            payload: {'code': code, 'markBoarded': markBoarded},
          );
          state = state.copyWith(
            isVerifying: false,
            lastVerifyResult: offlineResult,
            isOfflineMode: true,
            pendingSyncCount: count,
          );
          return true;
        }
      }
      state = state.copyWith(isVerifying: false, verifyError: e.toString());
      return false;
    }
  }

  Future<bool> markBoarding({
    required String scheduleId,
    required List<String> bookingSeatIds,
    required String status,
  }) async {
    state = state.copyWith(isUpdatingBoarding: true, clearError: true);
    try {
      await _repo.updateBoardingStatus(
        scheduleId: scheduleId,
        bookingSeatIds: bookingSeatIds,
        status: status,
      );
      await loadOverview(scheduleId, showSpinner: false);
      state = state.copyWith(isUpdatingBoarding: false);
      return true;
    } catch (e) {
      final count = await _repo.offlineService.enqueueOfflineEvent(
        scheduleId: scheduleId,
        type: 'MARK_BOARDING',
        payload: {'bookingSeatIds': bookingSeatIds, 'status': status},
      );
      state = state.copyWith(
        isUpdatingBoarding: false,
        isOfflineMode: true,
        pendingSyncCount: count,
      );
      return true;
    }
  }

  Future<int> syncOfflineEvents(String scheduleId) async {
    final pending = await _repo.offlineService.getPendingEvents(scheduleId: scheduleId);
    if (pending.isEmpty) {
      state = state.copyWith(pendingSyncCount: 0, isOfflineMode: false);
      return 0;
    }
    state = state.copyWith(isSyncingOffline: true);
    try {
      await _repo.syncOfflineEvents(scheduleId, pending);
      final syncedIds = pending.map((e) => e['eventId'].toString()).toList();
      await _repo.offlineService.removeSyncedEvents(syncedIds);
      state = state.copyWith(
        isSyncingOffline: false,
        pendingSyncCount: 0,
        isOfflineMode: false,
      );
      await loadOverview(scheduleId, showSpinner: false);
      return syncedIds.length;
    } catch (e) {
      state = state.copyWith(isSyncingOffline: false, errorMessage: e.toString());
      return 0;
    }
  }

  Future<ConductorLuggageTagItem?> verifyLuggageQr({
    required String scheduleId,
    required String tagCode,
  }) async {
    state = state.copyWith(isVerifying: true, clearVerifyError: true);
    try {
      final tag = await _repo.verifyLuggageQr(
        scheduleId: scheduleId,
        tagCode: tagCode,
      );
      state = state.copyWith(isVerifying: false);
      return tag;
    } catch (e) {
      state = state.copyWith(isVerifying: false, verifyError: e.toString());
      return null;
    }
  }

  Future<bool> updateLuggageStatus({
    required String scheduleId,
    required String luggageTagId,
    required String status,
    String? notes,
  }) async {
    state = state.copyWith(isUpdatingBoarding: true, clearError: true);
    try {
      await _repo.updateLuggageStatus(
        scheduleId: scheduleId,
        luggageTagId: luggageTagId,
        status: status,
        notes: notes,
      );
      await loadOverview(scheduleId, showSpinner: false);
      state = state.copyWith(isUpdatingBoarding: false);
      return true;
    } catch (e) {
      state = state.copyWith(isUpdatingBoarding: false, errorMessage: e.toString());
      return false;
    }
  }

  Future<int?> sendDestinationAlert({
    required String scheduleId,
    String mode = 'REACHED',
    String? stopName,
    String? message,
  }) async {
    state = state.copyWith(isUpdatingBoarding: true, clearError: true);
    try {
      final count = await _repo.sendDestinationAlert(
        scheduleId: scheduleId,
        mode: mode,
        stopName: stopName,
        message: message,
      );
      state = state.copyWith(isUpdatingBoarding: false);
      return count;
    } catch (e) {
      state = state.copyWith(isUpdatingBoarding: false, errorMessage: e.toString());
      return null;
    }
  }
}
