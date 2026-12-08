import '../../../core/config/app_constants.dart';
import '../models/seat_model.dart';

class SeatSelectionService {
  const SeatSelectionService();

  bool canSelectSeat(SeatModel seat, Set<String> currentSelectedIds) {
    if (!seat.isSelectable) return false;
    if (currentSelectedIds.contains(seat.id)) return true;
    return currentSelectedIds.length < AppConstants.maxSeatsPerBooking;
  }

  Set<String> toggleSeat(SeatModel seat, Set<String> currentSelectedIds) {
    final next = Set<String>.from(currentSelectedIds);
    if (next.contains(seat.id)) {
      next.remove(seat.id);
    } else if (next.length < AppConstants.maxSeatsPerBooking && seat.isSelectable) {
      next.add(seat.id);
    }
    return next;
  }

  List<SeatModel> selectedSeatModels(List<SeatModel> allSeats, Set<String> selectedIds) {
    return allSeats.where((s) => selectedIds.contains(s.id)).toList();
  }

  double calculateSelectedFare(List<SeatModel> allSeats, Set<String> selectedIds) {
    return selectedSeatModels(allSeats, selectedIds).fold(0.0, (sum, s) => sum + s.price);
  }

  List<SeatModel> applySocketUpdate(
    List<SeatModel> seats, {
    required String event,
    required List<String> affectedSeatIds,
    required Set<String> mySelectedIds,
  }) {
    final affected = affectedSeatIds.toSet();
    return seats.map((seat) {
      if (!affected.contains(seat.id)) return seat;
      if (event == 'seat:booked') {
        return seat.copyWith(availability: SeatAvailability.occupied);
      }
      if (event == 'seat:locked') {
        return seat.copyWith(
          availability: mySelectedIds.contains(seat.id)
              ? SeatAvailability.lockedByMe
              : SeatAvailability.lockedByOther,
        );
      }
      if (event == 'seat:released') {
        return seat.copyWith(availability: SeatAvailability.available);
      }
      return seat;
    }).toList();
  }
}
