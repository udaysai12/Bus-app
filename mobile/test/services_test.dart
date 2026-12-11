import 'package:flutter_test/flutter_test.dart';
import 'package:lsd_travels/core/extensions/datetime_extension.dart';
import 'package:lsd_travels/core/utils/validators.dart';
import 'package:lsd_travels/features/booking_summary/services/fare_calculation_service.dart';
import 'package:lsd_travels/features/seat_selection/models/seat_model.dart';
import 'package:lsd_travels/features/seat_selection/services/seat_selection_service.dart';

void main() {
  group('Domain Services & Validators', () {
    test('FeeCalculationService computes GST, convenience fee, and discount', () {
      const service = FeeCalculationService();
      final result = service.compute(baseFare: 1000, seatCount: 2, discountAmount: 150);

      expect(result.taxAmount, 50.0);
      expect(result.convenienceFee, 50.0);
      expect(result.totalAmount, 950.0);
    });

    test('SeatSelectionService enforces max 6 seats and Socket.IO state updates', () {
      const service = SeatSelectionService();
      final seats = List.generate(
        7,
        (i) => SeatModel(
          id: 'seat-$i',
          seatNumber: 'L${i + 1}',
          deck: 'LOWER',
          seatType: 'SLEEPER',
          berthType: 'LOWER_SINGLE_SLEEPER',
          genderRestriction: 'NONE',
          isWindow: true,
          price: 1200,
          availability: SeatAvailability.available,
          layout2d: SeatLayout2D(row: i, column: 0),
          layout3d: const SeatLayout3D(
            x: 0,
            y: 0,
            z: 0,
            rotationY: 0,
            width: 0.6,
            height: 0.4,
            depth: 1.8,
          ),
        ),
      );

      var selected = <String>{};
      for (var i = 0; i < 6; i++) {
        selected = service.toggleSeat(seats[i], selected);
      }
      expect(selected.length, 6);
      expect(service.canSelectSeat(seats[6], selected), isFalse);

      final updated = service.applySocketUpdate(
        seats,
        event: 'seat:booked',
        affectedSeatIds: ['seat-6'],
        mySelectedIds: selected,
      );
      expect(updated[6].availability, SeatAvailability.occupied);

      final lockedByOther = service.applySocketUpdate(
        updated,
        event: 'seat:locked',
        affectedSeatIds: ['seat-0'],
        mySelectedIds: selected,
        lockedByUserId: 'other-user',
        currentUserId: 'me-user',
      );
      expect(lockedByOther[0].availability, SeatAvailability.lockedByOther);

      final released = service.applySocketUpdate(
        lockedByOther,
        event: 'seat:released',
        affectedSeatIds: ['seat-0'],
        mySelectedIds: selected,
      );
      expect(released[0].availability, SeatAvailability.available);

      // Ignore stale self seat:locked echo after quick local deselect.
      final deselectedEcho = service.applySocketUpdate(
        released,
        event: 'seat:locked',
        affectedSeatIds: ['seat-0'],
        mySelectedIds: const <String>{},
        lockedByUserId: 'me-user',
        currentUserId: 'me-user',
      );
      expect(deselectedEcho[0].availability, SeatAvailability.available);
    });

    test('DateTime.normalize resets time to midnight and validators check inputs', () {
      final dt = DateTime(2026, 12, 8, 21, 45);
      expect(dt.normalize, DateTime(2026, 12, 8));
      expect(AppValidators.email('bad-email'), isNotNull);
      expect(AppValidators.email('rider@lsdtravels.com'), isNull);
      expect(AppValidators.normalizePhone('98765 43210'), '+919876543210');
      expect(AppValidators.phone('9876543210'), isNull);
      expect(AppValidators.phone('12345'), isNotNull);
      expect(AppValidators.age('150'), isNotNull);
      expect(AppValidators.age('28'), isNull);
    });
  });
}
