import 'package:flutter/material.dart';
import '../../../../core/extensions/datetime_extension.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/utils/formatters.dart';

class BookingCardWidget extends StatelessWidget {
  const BookingCardWidget({
    super.key,
    required this.booking,
    required this.onTap,
  });

  final Map<String, dynamic> booking;
  final VoidCallback onTap;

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
    final rawStatus = booking['status']?.toString() ?? '';
    final status = allSeatsCancelled ? 'CANCELLED' : rawStatus;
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
                '${op['name'] ?? 'LSD Travels'} • ${bus['name'] ?? 'Luxury Coach'}',
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: Theme.of(context).textTheme.bodyMedium?.copyWith(fontSize: 12.5),
              ),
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
            ],
          ),
        ),
        ),
      ),
    );
  }
}
