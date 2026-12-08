import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/di/injection_container.dart';
import '../../../core/network/socket_service.dart';
import '../models/seat_model.dart';
import '../repository/seat_repository.dart';
import '../services/seat_selection_service.dart';

class SeatSelectionState {
  const SeatSelectionState({
    this.isLoading = false,
    this.isReserving = false,
    this.scheduleId = '',
    this.activeDeck = 'LOWER',
    this.layout,
    this.seats = const [],
    this.selectedSeatIds = const {},
    this.reservationId,
    this.expiresAt,
    this.errorMessage,
  });

  final bool isLoading;
  final bool isReserving;
  final String scheduleId;
  final String activeDeck;
  final SeatLayoutSchemaModel? layout;
  final List<SeatModel> seats;
  final Set<String> selectedSeatIds;
  final String? reservationId;
  final DateTime? expiresAt;
  final String? errorMessage;

  SeatSelectionState copyWith({
    bool? isLoading,
    bool? isReserving,
    String? scheduleId,
    String? activeDeck,
    SeatLayoutSchemaModel? layout,
    List<SeatModel>? seats,
    Set<String>? selectedSeatIds,
    String? reservationId,
    bool clearReservation = false,
    DateTime? expiresAt,
    String? errorMessage,
  }) {
    return SeatSelectionState(
      isLoading: isLoading ?? this.isLoading,
      isReserving: isReserving ?? this.isReserving,
      scheduleId: scheduleId ?? this.scheduleId,
      activeDeck: activeDeck ?? this.activeDeck,
      layout: layout ?? this.layout,
      seats: seats ?? this.seats,
      selectedSeatIds: selectedSeatIds ?? this.selectedSeatIds,
      reservationId: clearReservation ? null : (reservationId ?? this.reservationId),
      expiresAt: clearReservation ? null : (expiresAt ?? this.expiresAt),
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

  @override
  SeatSelectionState build() => const SeatSelectionState();

  Future<void> loadSeats(String scheduleId) async {
    state = SeatSelectionState(isLoading: true, scheduleId: scheduleId);
    try {
      final result = await _repo.fetchScheduleSeats(scheduleId);
      final preLocked = result.seats
          .where((s) => s.availability == SeatAvailability.lockedByMe)
          .map((s) => s.id)
          .toSet();
      state = state.copyWith(
        isLoading: false,
        layout: result.layout,
        seats: result.seats,
        selectedSeatIds: preLocked,
      );
      _socket.joinSchedule(scheduleId);
      _socket.onSeatUpdates((event, payload) {
        if (payload['scheduleId'] != scheduleId) return;
        final rawIds = payload['seatIds'] as List<dynamic>? ?? const [];
        final seatIds = rawIds.map((e) => e.toString()).toList();
        final updatedSeats = _service.applySocketUpdate(
          state.seats,
          event: event,
          affectedSeatIds: seatIds,
          mySelectedIds: state.selectedSeatIds,
        );
        final nextSelected = Set<String>.from(state.selectedSeatIds)
          ..removeWhere((id) => event == 'seat:booked' && seatIds.contains(id));
        state = state.copyWith(seats: updatedSeats, selectedSeatIds: nextSelected);
      });
    } catch (e) {
      state = state.copyWith(isLoading: false, errorMessage: e.toString());
    }
  }

  void setDeck(String deck) => state = state.copyWith(activeDeck: deck);

  bool toggleSeat(SeatModel seat) {
    if (!_service.canSelectSeat(seat, state.selectedSeatIds)) return false;
    final next = _service.toggleSeat(seat, state.selectedSeatIds);
    state = state.copyWith(selectedSeatIds: next);
    return true;
  }

  List<SeatModel> get selectedSeats =>
      _service.selectedSeatModels(state.seats, state.selectedSeatIds);

  double get totalFare => _service.calculateSelectedFare(state.seats, state.selectedSeatIds);

  Future<bool> lockSelectedSeats() async {
    if (state.selectedSeatIds.isEmpty) return false;
    state = state.copyWith(isReserving: true, errorMessage: null);
    try {
      final res = await _repo.reserveSeats(
        scheduleId: state.scheduleId,
        seatIds: state.selectedSeatIds.toList(),
      );
      state = state.copyWith(
        isReserving: false,
        reservationId: res.reservationId,
        expiresAt: res.expiresAt,
      );
      return true;
    } catch (e) {
      state = state.copyWith(isReserving: false, errorMessage: e.toString());
      await loadSeats(state.scheduleId);
      return false;
    }
  }

  void leaveSchedule() {
    if (state.scheduleId.isNotEmpty) {
      _socket.leaveSchedule(state.scheduleId);
    }
  }
}
