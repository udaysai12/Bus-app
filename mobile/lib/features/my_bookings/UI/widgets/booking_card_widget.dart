import 'package:flutter/material.dart';
import '../../../../core/extensions/datetime_extension.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/utils/formatters.dart';

class BookingCardWidget extends StatelessWidget {
  const BookingCardWidget({
    super.key,
    required this.booking,
    required this.onTap,
    this.onContinuePayment,
    this.continuingPayment = false,
  });

  final Map<String, dynamic> booking;
  final VoidCallback onTap;
  final VoidCallback? onContinuePayment;
  final bool continuingPayment;

  Color _statusColor(String status) {
    return switch (status) {
      'CONFIRMED' || 'COMPLETED' => AppColors.success,
      'PENDING_PAYMENT' => AppColors.warning,
      'CANCELLED' || 'FAILED' => AppColors.error,
      _ => AppColors.secondaryGraphite,
    };
  }

  String _statusLabel(String status) {
    return switch (status) {
      'CONFIRMED' => 'Confirmed',
      'PENDING_PAYMENT' => 'Payment Pending',
      'PARTIALLY_CANCELLED' => 'Partial Cancel',
      'CANCELLED' => 'Cancelled',
      'COMPLETED' => 'Completed',
      'FAILED' => 'Failed',
      _ => status,
    };
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final schedule = booking['schedule'] as Map<String, dynamic>? ?? const {};
    final bus = schedule['bus'] as Map<String, dynamic>? ?? const {};
    final op = bus['operator'] as Map<String, dynamic>? ?? const {};
    final route = schedule['route'] as Map<String, dynamic>? ?? const {};
    final origin = (route['originCity'] as Map<String, dynamic>?)?['name']?.toString() ?? 'Origin';
    final dest =
        (route['destinationCity'] as Map<String, dynamic>?)?['name']?.toString() ?? 'Destination';
    final dep = DateTime.tryParse(schedule['departureTime']?.toString() ?? '')?.toLocal();
    final seatMaps = (booking['seats'] as List<dynamic>? ?? const []).whereType<Map>().toList();
    final seats = seatMaps
        .map((s) {
          final seat = s['seat'];
          return seat is Map ? seat['seatNumber']?.toString() : null;
        })
        .whereType<String>()
        .toList();
    final allSeatsCancelled = seatMaps.isNotEmpty &&
        seatMaps.every((s) => s['status']?.toString().toUpperCase() == 'CANCELLED');
    final rawStatus = booking['status']?.toString().toUpperCase() ?? '';
    final scheduleStatus = schedule['status']?.toString().toUpperCase() ?? '';
    final arrivalTime = DateTime.tryParse(schedule['arrivalTime']?.toString() ?? '')?.toLocal();
    final createdAt = DateTime.tryParse(booking['createdAt']?.toString() ?? '')?.toLocal();
    final isJourneyCompleted = !allSeatsCancelled &&
        rawStatus != 'CANCELLED' &&
        rawStatus != 'FAILED' &&
        scheduleStatus != 'CANCELLED' &&
        (rawStatus == 'COMPLETED' ||
            scheduleStatus == 'COMPLETED' ||
            ((rawStatus == 'CONFIRMED' || rawStatus == 'PARTIALLY_CANCELLED') &&
                arrivalTime != null &&
                dep != null &&
                createdAt != null &&
                arrivalTime.isBefore(DateTime.now()) &&
                createdAt.isBefore(dep)));
    final status = allSeatsCancelled
        ? 'CANCELLED'
        : (isJourneyCompleted ? 'COMPLETED' : rawStatus);
    final statusColor = _statusColor(status);
    final totalAmount = (booking['totalAmount'] as num?)?.toDouble() ?? 0;
    final scheme = Theme.of(context).colorScheme;

    return DecoratedBox(
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(20),
        boxShadow: isDark
            ? null
            : const [
                BoxShadow(
                  color: Color(0x0B000000),
                  blurRadius: 14,
                  offset: Offset(0, 6),
                ),
              ],
      ),
      child: Material(
        color: scheme.surface,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(20),
          side: BorderSide(color: scheme.outline),
        ),
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(20),
          child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                    decoration: BoxDecoration(
                      color: AppColors.accentRed.withValues(alpha: 0.1),
                      borderRadius: BorderRadius.circular(10),
                    ),
                    child: Text(
                      'PNR ${booking['pnr'] ?? ''}',
                      style: const TextStyle(
                        color: AppColors.accentRed,
                        fontWeight: FontWeight.w800,
                        fontSize: 12,
                      ),
                    ),
                  ),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                    decoration: BoxDecoration(
                      color: statusColor.withValues(alpha: 0.12),
                      borderRadius: BorderRadius.circular(10),
                    ),
                    child: Text(
                      _statusLabel(status),
                      style: TextStyle(
                        color: statusColor,
                        fontWeight: FontWeight.w700,
                        fontSize: 11.5,
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 14),
              Row(
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          origin,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w700),
                        ),
                        if (dep != null)
                          Text(
                            dep.formattedTime,
                            style: const TextStyle(
                              fontSize: 12.5,
                              fontWeight: FontWeight.w600,
                              color: AppColors.accentRed,
                            ),
                          ),
                      ],
                    ),
                  ),
                  Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 8),
                    child: Column(
                      children: [
                        const Icon(
                          Icons.directions_bus_filled_rounded,
                          size: 18,
                          color: AppColors.secondaryGraphite,
                        ),
                        const SizedBox(height: 2),
                        Container(width: 44, height: 1.5, color: AppColors.lightSilver),
                      ],
                    ),
                  ),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.end,
                      children: [
                        Text(
                          dest,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w700),
                        ),
                        if (dep != null)
                          Text(
                            dep.formattedDayDate,
                            style: Theme.of(context).textTheme.bodyMedium?.copyWith(fontSize: 12),
                          ),
                      ],
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              Text(
                [
                  op['name']?.toString() ?? 'LSD Travels',
                  bus['name']?.toString() ?? 'Luxury Coach',
                  if (bus['busModel'] != null && bus['busModel'].toString().isNotEmpty)
                    bus['busModel'].toString(),
                ].join(' • '),
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: Theme.of(context).textTheme.bodyMedium?.copyWith(fontSize: 12.5),
              ),
              if ((bus['busNumber']?.toString().isNotEmpty ?? false) ||
                  (bus['serviceNumber']?.toString().isNotEmpty ?? false)) ...[
                const SizedBox(height: 6),
                Wrap(
                  spacing: 6,
                  runSpacing: 4,
                  children: [
                    if (bus['busNumber']?.toString().isNotEmpty ?? false)
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                        decoration: BoxDecoration(
                          color: scheme.onSurface.withValues(alpha: 0.08),
                          borderRadius: BorderRadius.circular(7),
                        ),
                        child: Text(
                          'Bus: ${bus['busNumber']}',
                          style: TextStyle(
                            color: scheme.onSurface,
                            fontSize: 11,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                      ),
                    if (bus['serviceNumber']?.toString().isNotEmpty ?? false)
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                        decoration: BoxDecoration(
                          color: AppColors.accentRed.withValues(alpha: 0.1),
                          borderRadius: BorderRadius.circular(7),
                        ),
                        child: Text(
                          'Svc: ${bus['serviceNumber']}',
                          style: const TextStyle(
                            color: AppColors.accentRed,
                            fontSize: 11,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                      ),
                  ],
                ),
              ],
              const Padding(
                padding: EdgeInsets.symmetric(vertical: 12),
                child: Divider(height: 1),
              ),
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Expanded(
                    child: Wrap(
                      spacing: 6,
                      runSpacing: 4,
                      children: [
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                          decoration: BoxDecoration(
                            color: isDark ? AppColors.darkBackground : AppColors.background,
                            borderRadius: BorderRadius.circular(8),
                          ),
                          child: Text(
                            seats.isEmpty ? 'No seats' : 'Seats: ${seats.join(", ")}',
                            style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600),
                          ),
                        ),
                      ],
                    ),
                  ),
                  Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Text(
                        AppFormatters.currency(totalAmount),
                        style: const TextStyle(
                          fontSize: 16.5,
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                      const SizedBox(width: 6),
                      const Icon(Icons.chevron_right_rounded, size: 20),
                    ],
                  ),
                ],
              ),
              if (status == 'PENDING_PAYMENT' && onContinuePayment != null) ...[
                const SizedBox(height: 12),
                SizedBox(
                  width: double.infinity,
                  child: FilledButton.icon(
                    onPressed: continuingPayment ? null : onContinuePayment,
                    style: FilledButton.styleFrom(
                      backgroundColor: AppColors.accentRed,
                      foregroundColor: Colors.white,
                      padding: const EdgeInsets.symmetric(vertical: 11, horizontal: 14),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(12),
                      ),
                    ),
                    icon: continuingPayment
                        ? const SizedBox(
                            width: 15,
                            height: 15,
                            child: CircularProgressIndicator(
                              strokeWidth: 2,
                              color: Colors.white,
                            ),
                          )
                        : const Icon(Icons.payment_rounded, size: 17),
                    label: Text(
                      continuingPayment ? 'Opening Checkout...' : 'Continue Payment',
                      style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13),
                    ),
                  ),
                ),
              ],
            ],
          ),
        ),
        ),
      ),
    );
  }
}
