CREATE UNIQUE INDEX IF NOT EXISTS uniq_active_seat_reservation
  ON seat_reservations (schedule_id, seat_id)
  WHERE status = 'ACTIVE';

CREATE UNIQUE INDEX IF NOT EXISTS uniq_confirmed_booking_seat
  ON booking_seats (schedule_id, seat_id)
  WHERE status = 'CONFIRMED';
