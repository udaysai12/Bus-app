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
  Timer? _syncDebounceTimer;
  Future<void>? _inFlightSync;
  bool _syncQueued = false;
  Set<String> _lastSyncedSeatIds = {};

  @override
  SeatSelectionState build() {
    ref.onDispose(_disposeTimers);
    return const SeatSelectionState();
  }

  void _disposeTimers() {
    _cancelTimer();
    _syncDebounceTimer?.cancel();
    _syncDebounceTimer = null;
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

  Future<void> loadSeats(String scheduleId) async {
    _disposeTimers();
    state = SeatSelectionState(
      isLoading: true,
      scheduleId: scheduleId,
      isLiveConnected: _socket.isConnected,
    );
    try {
      final result = await _repo.fetchScheduleSeats(scheduleId);
      final preLockedSeats = result.seats
          .where((s) => s.availability == SeatAvailability.lockedByMe)
          .toList();
      final preLockedIds = preLockedSeats.map((s) => s.id).toSet();
      final restoredGroupId = preLockedSeats
          .map((s) => s.reservationGroupId)
          .whereType<String>()
          .firstOrNull;
      final restoredExpiry = preLockedSeats
          .map((s) => s.lockedUntil)
          .whereType<DateTime>()
          .firstOrNull;
      final remaining = restoredExpiry != null
          ? restoredExpiry.difference(DateTime.now()).inSeconds.clamp(0, 3600)
          : 0;

      _lastSyncedSeatIds = Set<String>.from(preLockedIds);

      state = state.copyWith(
        isLoading: false,
        layout: result.layout,
        seats: result.seats,
        selectedSeatIds: preLockedIds,
        reservationId: restoredGroupId,
        expiresAt: restoredExpiry,
        remainingSeconds: remaining,
      );

      if (restoredExpiry != null && preLockedIds.isNotEmpty) {
        _syncCountdownTimer(restoredExpiry);
      }

      final token = await sl<SecureStorageService>().getAccessToken();
      _socket.ensureConnected(accessToken: token);
      _socket.onConnectionChanged((connected) {
        state = state.copyWith(isLiveConnected: connected);
      });
      _socket.onSeatUpdates((event, payload) {
        _handleSocketEvent(scheduleId, event, payload);
      });
      _socket.joinSchedule(scheduleId);
    } catch (e) {
      state = state.copyWith(isLoading: false, errorMessage: e.toString());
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
  }

  void clearLiveNotice() {
    if (state.liveNotice != null) {
      state = state.copyWith(clearLiveNotice: true);
    }
  }

  void setDeck(String deck) => state = state.copyWith(activeDeck: deck);

  bool toggleSeat(SeatModel seat) {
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
      errorMessage: null,
    );

    if (ref.read(authProvider).isAuthenticated) {
      _socket.emitSeatPreview(
        scheduleId: state.scheduleId,
        action: isAdding ? 'lock' : 'release',
        seatIds: [seat.id],
      );
      _scheduleRealtimeSyncDebounced();
    }
    return true;
  }

  void _scheduleRealtimeSyncDebounced() {
    _syncDebounceTimer?.cancel();
    _syncDebounceTimer = Timer(const Duration(milliseconds: 220), () {
      unawaited(_scheduleRealtimeSync());
    });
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
          errorMessage: e.toString(),
        );
        await loadSeats(scheduleId);
        return;
      }
    } while (_syncQueued);
  }

  List<SeatModel> get selectedSeats =>
      _service.selectedSeatModels(state.seats, state.selectedSeatIds);

  double get totalFare => _service.calculateSelectedFare(state.seats, state.selectedSeatIds);

  Future<bool> lockSelectedSeats() async {
    if (state.selectedSeatIds.isEmpty) return false;
    _syncDebounceTimer?.cancel();
    _syncDebounceTimer = null;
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
      );
      _lastSyncedSeatIds = Set<String>.from(currentIds);
      state = state.copyWith(
        isReserving: false,
        reservationId: res.reservationId,
        expiresAt: res.expiresAt,
      );
      _syncCountdownTimer(res.expiresAt);
      return true;
    } catch (e) {
      state = state.copyWith(isReserving: false, errorMessage: e.toString());
      await loadSeats(state.scheduleId);
      return false;
    }
  }

  Future<void> releaseAndLeave() async {
    _disposeTimers();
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
