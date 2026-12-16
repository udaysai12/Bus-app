import 'package:flutter/material.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/utils/formatters.dart';
import '../../models/seat_model.dart';

class SeatFareBreakdownSheet extends StatelessWidget {
  const SeatFareBreakdownSheet({super.key, required this.selectedSeats});

  final List<SeatModel> selectedSeats;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final total = selectedSeats.fold<double>(0, (sum, s) => sum + s.price);

    return SafeArea(
      top: false,
      child: Padding(
        padding: const EdgeInsets.fromLTRB(16, 4, 16, 20),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                const Icon(Icons.receipt_long_outlined, color: AppColors.accentRed, size: 20),
                const SizedBox(width: 8),
                Text(
                  'Itemized Seat Fare Breakdown',
                  style: Theme.of(context).textTheme.titleMedium,
                ),
              ],
            ),
            const SizedBox(height: 6),
            Text(
              'Live price reflects base route tariff, seat/berth position, and active pricing rules.',
              style: TextStyle(fontSize: 12, color: scheme.onSurfaceVariant),
            ),
            const SizedBox(height: 12),
            ConstrainedBox(
              constraints: const BoxConstraints(maxHeight: 280),
              child: ListView.separated(
                shrinkWrap: true,
                itemCount: selectedSeats.length,
                separatorBuilder: (_, __) => const SizedBox(height: 8),
                itemBuilder: (_, idx) {
                  final s = selectedSeats[idx];
                  final base = s.basePrice ?? (s.price - s.dynamicDelta);
                  return Container(
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: scheme.surface,
                      borderRadius: BorderRadius.circular(14),
                      border: Border.all(color: scheme.outline),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Text(
                              'Seat ${s.seatNumber} (${s.deck} • ${s.seatType})',
                              style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13.5),
                            ),
                            Text(
                              AppFormatters.currencyExact(s.price),
                              style: const TextStyle(
                                fontWeight: FontWeight.w800,
                                color: AppColors.accentRed,
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 4),
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Text(
                              'Base Tariff',
                              style: TextStyle(fontSize: 12, color: scheme.onSurfaceVariant),
                            ),
                            Text(
                              AppFormatters.currencyExact(base < 0 ? s.price : base),
                              style: TextStyle(fontSize: 12, color: scheme.onSurfaceVariant),
                            ),
                          ],
                        ),
                        if (s.fareBreakdown.isNotEmpty)
                          ...s.fareBreakdown.map((item) {
                            final label = item['label']?.toString() ?? 'Rule';
                            final delta = (item['delta'] as num?)?.toDouble() ?? 0;
                            if (delta == 0) return const SizedBox.shrink();
                            return Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                Text(
                                  label,
                                  style: TextStyle(fontSize: 12, color: scheme.onSurfaceVariant),
                                ),
                                Text(
                                  '${delta > 0 ? '+' : ''}${AppFormatters.currencyExact(delta)}',
                                  style: TextStyle(
                                    fontSize: 12,
                                    fontWeight: FontWeight.w600,
                                    color: delta > 0 ? AppColors.warning : AppColors.success,
                                  ),
                                ),
                              ],
                            );
                          })
                        else if (s.dynamicDelta != 0)
                          Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              Text(
                                'Dynamic Demand & Window Adjustment',
                                style: TextStyle(fontSize: 12, color: scheme.onSurfaceVariant),
                              ),
                              Text(
                                '${s.dynamicDelta > 0 ? '+' : ''}${AppFormatters.currencyExact(s.dynamicDelta.toDouble())}',
                                style: TextStyle(
                                  fontSize: 12,
                                  fontWeight: FontWeight.w600,
                                  color: s.dynamicDelta > 0 ? AppColors.warning : AppColors.success,
                                ),
                              ),
                            ],
                          ),
                      ],
                    ),
                  );
                },
              ),
            ),
            const Divider(height: 18),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                const Text(
                  'Selected Seats Subtotal',
                  style: TextStyle(fontWeight: FontWeight.w700),
                ),
                Text(
                  AppFormatters.currencyExact(total),
                  style: const TextStyle(
                    fontSize: 17,
                    fontWeight: FontWeight.w800,
                    color: AppColors.accentRed,
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
