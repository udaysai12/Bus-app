import 'dart:async';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/di/injection_container.dart';
import '../../../core/network/socket_service.dart';
import '../../../core/storage/secure_storage.dart';
import '../../authentication/providers/auth_provider.dart';
import '../models/seat_model.dart';
import '../repository/seat_repository.dart';
import '../services/seat_selection_service.dart';

class SeatSelectionState {
  const SeatSelectionState({
    this.isLoading = false,
    this.isReserving = false,
    this.isSyncingHold = false,
    this.isLiveConnected = false,
    this.scheduleId = '',
    this.activeDeck = 'LOWER',
    this.layout,
    this.seats = const [],
    this.selectedSeatIds = const {},
    this.reservationId,
    this.expiresAt,
    this.remainingSeconds = 0,
    this.liveNotice,
    this.errorMessage,
    this.safetyPolicy = const WomenSafetyPolicyModel(),
    this.passengerGender,
    this.safetyPreference,
    this.isCompanionBooking = false,
    this.suggestedSeatIds = const [],
    this.activeSafetyWarning,
  });

  final bool isLoading;
  final bool isReserving;
  final bool isSyncingHold;
  final bool isLiveConnected;
  final String scheduleId;
  final String activeDeck;
  final SeatLayoutSchemaModel? layout;
  final List<SeatModel> seats;
  final Set<String> selectedSeatIds;
  final String? reservationId;
  final DateTime? expiresAt;
  final int remainingSeconds;
  final String? liveNotice;
  final String? errorMessage;
  final WomenSafetyPolicyModel safetyPolicy;
  final String? passengerGender;
  final String? safetyPreference;
  final bool isCompanionBooking;
  final List<String> suggestedSeatIds;
  final String? activeSafetyWarning;

  SeatSelectionState copyWith({
    bool? isLoading,
    bool? isReserving,
    bool? isSyncingHold,
    bool? isLiveConnected,
    String? scheduleId,
    String? activeDeck,
    SeatLayoutSchemaModel? layout,
    List<SeatModel>? seats,
    Set<String>? selectedSeatIds,
    String? reservationId,
    bool clearReservation = false,
    DateTime? expiresAt,
    int? remainingSeconds,
    String? liveNotice,
    bool clearLiveNotice = false,
    String? errorMessage,
    WomenSafetyPolicyModel? safetyPolicy,
    String? passengerGender,
    bool clearPassengerGender = false,
    String? safetyPreference,
    bool clearSafetyPreference = false,
    bool? isCompanionBooking,
    List<String>? suggestedSeatIds,
    String? activeSafetyWarning,
    bool clearSafetyWarning = false,
  }) {
    return SeatSelectionState(
      isLoading: isLoading ?? this.isLoading,
      isReserving: isReserving ?? this.isReserving,
      isSyncingHold: isSyncingHold ?? this.isSyncingHold,
      isLiveConnected: isLiveConnected ?? this.isLiveConnected,
      scheduleId: scheduleId ?? this.scheduleId,
      activeDeck: activeDeck ?? this.activeDeck,
      layout: layout ?? this.layout,
      seats: seats ?? this.seats,
      selectedSeatIds: selectedSeatIds ?? this.selectedSeatIds,
      reservationId: clearReservation ? null : (reservationId ?? this.reservationId),
      expiresAt: clearReservation ? null : (expiresAt ?? this.expiresAt),
      remainingSeconds: clearReservation ? 0 : (remainingSeconds ?? this.remainingSeconds),
      liveNotice: clearLiveNotice ? null : (liveNotice ?? this.liveNotice),
      errorMessage: errorMessage,
      safetyPolicy: safetyPolicy ?? this.safetyPolicy,
      passengerGender: clearPassengerGender
          ? null
          : (passengerGender ?? this.passengerGender),
      safetyPreference: clearSafetyPreference
          ? null
          : (safetyPreference ?? this.safetyPreference),
      isCompanionBooking: isCompanionBooking ?? this.isCompanionBooking,
      suggestedSeatIds: suggestedSeatIds ?? this.suggestedSeatIds,
      activeSafetyWarning: clearSafetyWarning
          ? null
          : (activeSafetyWarning ?? this.activeSafetyWarning),
    );
  }
}

final seatSelectionProvider = NotifierProvider<SeatSelectionNotifier, SeatSelectionState>(
  SeatSelectionNotifier.new,
);

class SeatSelectionNotifier extends Notifier<SeatSelectionState> {
  SeatRepository get _repo => sl<SeatRepository>();
  SocketService get _socket => sl<SocketService>();
  final _service = const SeatSelectionService();

  Timer? _countdownTimer;
  Future<void>? _inFlightSync;
  bool _syncQueued = false;
  Set<String> _lastSyncedSeatIds = {};

  @override
  SeatSelectionState build() {
    ref.onDispose(_cancelTimer);
    return const SeatSelectionState();
  }

  void _cancelTimer() {
    _countdownTimer?.cancel();
    _countdownTimer = null;
  }

  bool _setsEqual(Set<String> a, Set<String> b) =>
      a.length == b.length && a.containsAll(b);

  void _syncCountdownTimer(DateTime? expiresAt) {
    _cancelTimer();
    if (expiresAt == null) return;

    void tick() {
      final secs = expiresAt.difference(DateTime.now()).inSeconds;
      if (secs <= 0) {
        _cancelTimer();
        if (state.selectedSeatIds.isNotEmpty || state.reservationId != null) {
          state = state.copyWith(
            selectedSeatIds: const {},
            clearReservation: true,
            liveNotice: 'Your 10-minute seat hold expired.',
          );
          _lastSyncedSeatIds = {};
          if (state.scheduleId.isNotEmpty) {
            unawaited(loadSeats(state.scheduleId));
          }
        }
        return;
      }
      state = state.copyWith(remainingSeconds: secs);
    }

    tick();
    _countdownTimer = Timer.periodic(const Duration(seconds: 1), (_) => tick());
  }

  Future<void> _connectAndJoinSocket(String scheduleId) async {
    final token = await sl<SecureStorageService>().getAccessToken();
    _socket.ensureConnected(accessToken: token);
    _socket.onConnectionChanged((connected) {
      state = state.copyWith(isLiveConnected: connected);
    });
    _socket.onSeatUpdates((event, payload) {
      _handleSocketEvent(scheduleId, event, payload);
    });
    _socket.joinSchedule(scheduleId);
  }

  Future<void> loadSeats(String scheduleId, {bool silent = false}) async {
    final isSameSchedule = silent && state.scheduleId == scheduleId && state.layout != null;
    if (!isSameSchedule) {
      _cancelTimer();
      state = SeatSelectionState(
        isLoading: true,
        scheduleId: scheduleId,
        isLiveConnected: _socket.isConnected,
        passengerGender: state.passengerGender,
        safetyPreference: state.safetyPreference,
        isCompanionBooking: state.isCompanionBooking,
      );
      // Start Socket.IO handshake & room join immediately in parallel with seat map fetch.
      unawaited(_connectAndJoinSocket(scheduleId));
    }
    try {
      final result = await _repo.fetchScheduleSeats(
        scheduleId,
        passengerGender: state.passengerGender,
        safetyPreference: state.safetyPreference,
        isCompanionBooking: state.isCompanionBooking,
      );
      final preLockedSeats = result.seats
          .where((s) => s.availability == SeatAvailability.lockedByMe)
          .toList();
      final preLockedIds = preLockedSeats.map((s) => s.id).toSet();
      final mergedSelectedIds = isSameSchedule
          ? state.selectedSeatIds
              .where((id) {
                final seat = result.seats.where((s) => s.id == id).firstOrNull;
                return seat != null && seat.isSelectable && seat.safetyEligible;
              })
              .toSet()
          : preLockedIds;
      final restoredGroupId = preLockedSeats
          .map((s) => s.reservationGroupId)
          .whereType<String>()
          .firstOrNull ??
          (isSameSchedule ? state.reservationId : null);
      final restoredExpiry = preLockedSeats
          .map((s) => s.lockedUntil)
          .whereType<DateTime>()
          .firstOrNull ??
          (isSameSchedule ? state.expiresAt : null);
      final remaining = restoredExpiry != null
          ? restoredExpiry.difference(DateTime.now()).inSeconds.clamp(0, 3600)
          : 0;

      if (!isSameSchedule) {
        _lastSyncedSeatIds = Set<String>.from(preLockedIds);
      }

      state = state.copyWith(
        isLoading: false,
        layout: result.layout,
        seats: result.seats,
        safetyPolicy: result.safetyPolicy,
        suggestedSeatIds: result.suggestedSeatIds,
        selectedSeatIds: mergedSelectedIds,
        reservationId: restoredGroupId,
        expiresAt: restoredExpiry,
        remainingSeconds: remaining,
      );

      if (!isSameSchedule && restoredExpiry != null && preLockedIds.isNotEmpty) {
        _syncCountdownTimer(restoredExpiry);
      }
      // Refresh socket auth in case Dio refreshed the access token during fetchScheduleSeats.
      if (!isSameSchedule) {
        unawaited(_connectAndJoinSocket(scheduleId));
      }
    } catch (e) {
      state = state.copyWith(isLoading: false, errorMessage: e.toString());
    }
  }

  Future<void> setPassengerGender(String gender) async {
    final clearPref = gender != 'FEMALE';
    state = state.copyWith(
      passengerGender: gender,
      clearSafetyPreference: clearPref,
      clearSafetyWarning: true,
    );
    if (state.scheduleId.isNotEmpty) {
      await loadSeats(state.scheduleId, silent: true);
    }
  }

  Future<void> setSafetyPreference(String preference) async {
    state = state.copyWith(
      safetyPreference: preference,
      clearSafetyWarning: true,
    );
    if (state.scheduleId.isNotEmpty) {
      await loadSeats(state.scheduleId, silent: true);
    }
  }

  Future<void> setCompanionBooking(bool value) async {
    state = state.copyWith(
      isCompanionBooking: value,
      clearSafetyWarning: true,
    );
    if (state.scheduleId.isNotEmpty) {
      await loadSeats(state.scheduleId, silent: true);
    }
  }

  void clearSafetyWarning() {
    if (state.activeSafetyWarning != null) {
      state = state.copyWith(clearSafetyWarning: true);
    }
  }

  void _handleSocketEvent(
    String expectedScheduleId,
    String event,
    Map<String, dynamic> payload,
  ) {
    if (payload['scheduleId'] != expectedScheduleId || state.scheduleId != expectedScheduleId) {
      return;
    }

    final rawIds = payload['seatIds'] as List<dynamic>? ?? const [];
    final seatIds = rawIds.map((e) => e.toString()).toList();
    if (seatIds.isEmpty) return;

    final currentUserId = ref.read(authProvider).user?.id;
    final lockedByUserId = payload['lockedByUserId']?.toString();
    final reason = payload['reason']?.toString();
    final expiresAt = payload['expiresAt'] != null
        ? DateTime.tryParse(payload['expiresAt'].toString())?.toLocal()
        : null;

    final updatedSeats = _service.applySocketUpdate(
      state.seats,
      event: event,
      affectedSeatIds: seatIds,
      mySelectedIds: state.selectedSeatIds,
      lockedByUserId: lockedByUserId,
      currentUserId: currentUserId,
      expiresAt: expiresAt,
    );

    final nextSelected = Set<String>.from(state.selectedSeatIds);
    var clearReservation = false;
    String? notice;

    final lockedByOther = event == 'seat:locked' &&
        (lockedByUserId == null ||
            currentUserId == null ||
            lockedByUserId != currentUserId);
    final isExpiredRelease = event == 'seat:released' && reason == 'EXPIRED';

    if (event == 'seat:booked' || lockedByOther || isExpiredRelease) {
      final overlappedNumbers = _service.affectedSelectedSeatNumbers(
        state.seats,
        affectedSeatIds: seatIds,
        mySelectedIds: nextSelected,
      );
      if (overlappedNumbers.isNotEmpty) {
        nextSelected.removeAll(seatIds);
        if (nextSelected.isEmpty) {
          clearReservation = true;
          _lastSyncedSeatIds = {};
          _cancelTimer();
        }
        final seatLabel = overlappedNumbers.join(', ');
        if (event == 'seat:booked') {
          notice = 'Seat $seatLabel was just booked by another traveler.';
        } else if (isExpiredRelease) {
          notice = 'Seat $seatLabel hold expired after 10 minutes.';
        } else {
          notice = 'Seat $seatLabel was just selected by another traveler.';
        }
      }
    }

    var changed = clearReservation ||
        notice != null ||
        !_setsEqual(nextSelected, state.selectedSeatIds);
    if (!changed) {
      for (var i = 0; i < state.seats.length; i++) {
        if (state.seats[i].availability != updatedSeats[i].availability) {
          changed = true;
          break;
        }
      }
    }
    if (!changed) return;

    state = state.copyWith(
      seats: updatedSeats,
      selectedSeatIds: nextSelected,
      clearReservation: clearReservation,
      liveNotice: notice,
    );

    if (event == 'seat:booked' || event == 'seat:released' || lockedByOther) {
      unawaited(loadSeats(expectedScheduleId, silent: true));
    }
  }

  void clearLiveNotice() {
    if (state.liveNotice != null) {
      state = state.copyWith(clearLiveNotice: true);
    }
  }

  void setDeck(String deck) => state = state.copyWith(activeDeck: deck);

  bool toggleSeat(SeatModel seat) {
    if (!seat.isSelectable) return false;
    final alreadySelected = state.selectedSeatIds.contains(seat.id);
    if (!alreadySelected && !seat.safetyEligible) {
      state = state.copyWith(
        activeSafetyWarning: seat.safetyReason ??
            'This seat is restricted under Women Safety policy. Choose an eligible alternative seat.',
      );
      return false;
    }
    if (!alreadySelected &&
        seat.safetyWarning != null &&
        seat.safetyWarning!.isNotEmpty &&
        state.passengerGender == 'FEMALE' &&
        state.safetyPolicy.womenFriendlyEnabled &&
        state.safetyPolicy.preferenceRequired &&
        state.suggestedSeatIds.isNotEmpty &&
        !state.suggestedSeatIds.contains(seat.id)) {
      state = state.copyWith(
        activeSafetyWarning: seat.safetyWarning,
      );
      return false;
    }
    if (!_service.canSelectSeat(seat, state.selectedSeatIds)) return false;
    final next = _service.toggleSeat(seat, state.selectedSeatIds);
    final isAdding = next.contains(seat.id);

    final optimisticSeats = state.seats.map((s) {
      if (s.id != seat.id) return s;
      return s.copyWith(
        availability: isAdding ? SeatAvailability.lockedByMe : SeatAvailability.available,
        clearLockedUntil: !isAdding,
      );
    }).toList();

    state = state.copyWith(
      selectedSeatIds: next,
      seats: optimisticSeats,
      clearLiveNotice: true,
      activeSafetyWarning: isAdding ? seat.safetyWarning : null,
      clearSafetyWarning: !isAdding || seat.safetyWarning == null,
      errorMessage: null,
    );

    if (ref.read(authProvider).isAuthenticated) {
      _socket.emitSeatPreview(
        scheduleId: state.scheduleId,
        action: isAdding ? 'lock' : 'release',
        seatIds: [seat.id],
      );
      unawaited(_scheduleRealtimeSync());
    }
    return true;
  }

  bool selectSuggestedSeat(String seatId) {
    final target = state.seats.where((s) => s.id == seatId).firstOrNull;
    if (target == null) return false;
    return toggleSeat(target);
  }

  Future<void> _scheduleRealtimeSync() async {
    if (_inFlightSync != null) {
      _syncQueued = true;
      await _inFlightSync;
      return;
    }

    _inFlightSync = _runRealtimeSyncLoop();
    try {
      await _inFlightSync;
    } finally {
      _inFlightSync = null;
    }
  }

  Future<void> _runRealtimeSyncLoop() async {
    do {
      _syncQueued = false;
      final scheduleId = state.scheduleId;
      if (scheduleId.isEmpty) return;

      final targetIds = Set<String>.from(state.selectedSeatIds);
      if (targetIds.isEmpty) {
        final existingId = state.reservationId;
        _lastSyncedSeatIds = {};
        _cancelTimer();
        if (state.reservationId != null || state.remainingSeconds != 0) {
          state = state.copyWith(clearReservation: true);
        }
        if (existingId != null) {
          try {
            await _repo.releaseReservation(existingId);
          } catch (_) {}
        }
        continue;
      }

      if (_setsEqual(_lastSyncedSeatIds, targetIds) && state.reservationId != null) {
        continue;
      }

      try {
        final res = await _repo.reserveSeats(
          scheduleId: scheduleId,
          seatIds: targetIds.toList(),
          passengerGender: state.passengerGender,
          safetyPreference: state.safetyPreference,
          isCompanionBooking: state.isCompanionBooking,
        );
        if (state.scheduleId != scheduleId) continue;

        final selectionSettled = _setsEqual(state.selectedSeatIds, targetIds);
        if (!selectionSettled) {
          // Keep newest reservationId so the queued loop can release or replace it cleanly.
          state = state.copyWith(reservationId: res.reservationId);
          _syncQueued = true;
          continue;
        }

        _lastSyncedSeatIds = Set<String>.from(targetIds);
        state = state.copyWith(
          isSyncingHold: false,
          reservationId: res.reservationId,
          expiresAt: res.expiresAt,
        );
        _syncCountdownTimer(res.expiresAt);
      } catch (e) {
        if (state.scheduleId != scheduleId) continue;
        _syncQueued = false;
        _socket.emitSeatPreview(
          scheduleId: scheduleId,
          action: 'release',
          seatIds: targetIds.toList(),
        );
        state = state.copyWith(
          isSyncingHold: false,
          liveNotice: e.toString(),
          activeSafetyWarning: e.toString(),
          errorMessage: e.toString(),
        );
        await loadSeats(scheduleId, silent: true);
        return;
      }
    } while (_syncQueued);
  }

  List<SeatModel> get selectedSeats =>
      _service.selectedSeatModels(state.seats, state.selectedSeatIds);

  double get totalFare => _service.calculateSelectedFare(state.seats, state.selectedSeatIds);

  Future<bool> lockSelectedSeats() async {
    if (state.selectedSeatIds.isEmpty) return false;
    if (state.safetyPolicy.womenFriendlyEnabled &&
        state.safetyPolicy.preferenceRequired &&
        state.passengerGender == 'FEMALE' &&
        (state.safetyPreference == null || state.safetyPreference!.isEmpty)) {
      const msg = 'Please select a Women Safety preference before continuing.';
      state = state.copyWith(
        activeSafetyWarning: msg,
        errorMessage: msg,
      );
      return false;
    }
    if (_inFlightSync != null) {
      await _inFlightSync;
    } else if (!_setsEqual(_lastSyncedSeatIds, state.selectedSeatIds)) {
      await _scheduleRealtimeSync();
    }

    final currentIds = state.selectedSeatIds;
    final hasFreshHold = state.reservationId != null &&
        state.expiresAt != null &&
        state.expiresAt!.isAfter(DateTime.now().add(const Duration(minutes: 9))) &&
        _lastSyncedSeatIds.length == currentIds.length &&
        _lastSyncedSeatIds.containsAll(currentIds);

    if (hasFreshHold) {
      return true;
    }

    state = state.copyWith(isReserving: true, errorMessage: null);
    try {
      final res = await _repo.reserveSeats(
        scheduleId: state.scheduleId,
        seatIds: currentIds.toList(),
        passengerGender: state.passengerGender,
        safetyPreference: state.safetyPreference,
        isCompanionBooking: state.isCompanionBooking,
      );
      _lastSyncedSeatIds = Set<String>.from(currentIds);
      state = state.copyWith(
        isReserving: false,
        reservationId: res.reservationId,
        expiresAt: res.expiresAt,
        activeSafetyWarning:
            res.safetyWarnings.isNotEmpty ? res.safetyWarnings.join(' ') : state.activeSafetyWarning,
      );
      _syncCountdownTimer(res.expiresAt);
      return true;
    } catch (e) {
      state = state.copyWith(
        isReserving: false,
        activeSafetyWarning: e.toString(),
        errorMessage: e.toString(),
      );
      await loadSeats(state.scheduleId, silent: true);
      return false;
    }
  }

  Future<void> releaseAndLeave() async {
    _cancelTimer();
    final initialResId = state.reservationId;
    final schId = state.scheduleId;
    final previousSelected = Set<String>.from(state.selectedSeatIds);
    _lastSyncedSeatIds = {};
    state = state.copyWith(
      selectedSeatIds: const {},
      clearReservation: true,
      clearLiveNotice: true,
    );
    if (schId.isNotEmpty) {
      if (previousSelected.isNotEmpty) {
        _socket.emitSeatPreview(
          scheduleId: schId,
          action: 'release',
          seatIds: previousSelected.toList(),
        );
      }
      _socket.leaveSchedule(schId);
    }
    if (_inFlightSync != null) {
      try {
        await _inFlightSync;
      } catch (_) {}
    }
    final resId = state.reservationId ?? initialResId;
    if (resId != null) {
      await _repo.releaseReservation(resId);
    }
  }

  void leaveSchedule() {
    if (state.scheduleId.isNotEmpty) {
      _socket.leaveSchedule(state.scheduleId);
    }
  }
}
