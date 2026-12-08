import 'package:flutter/material.dart';
import '../../../../core/extensions/datetime_extension.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/utils/formatters.dart';
import '../../../../core/utils/screen_adapter.dart';
import '../../../../core/widgets/motion_widgets.dart';

class CancellationHeaderCard extends StatelessWidget {
  const CancellationHeaderCard({
    super.key,
    required this.booking,
    required this.activeCount,
    required this.totalCount,
  });

  final Map<String, dynamic> booking;
  final int activeCount;
  final int totalCount;

  @override
  Widget build(BuildContext context) {
    final pnr = booking['pnr']?.toString() ?? '-';
    final schedule = booking['schedule'] as Map<String, dynamic>? ?? const {};
    final bus = schedule['bus'] as Map<String, dynamic>? ?? const {};
    final op = bus['operator'] as Map<String, dynamic>? ?? const {};
    final route = schedule['route'] as Map<String, dynamic>? ?? const {};
    final origin = (route['originCity'] as Map<String, dynamic>?)?['name']?.toString() ?? 'Origin';
    final dest =
        (route['destinationCity'] as Map<String, dynamic>?)?['name']?.toString() ?? 'Destination';
    final dep = DateTime.tryParse(schedule['departureTime']?.toString() ?? '')?.toLocal();

    return Container(
      padding: EdgeInsets.all(context.rw(18)),
      decoration: BoxDecoration(
        gradient: const LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [AppColors.primaryCharcoal, Color(0xFF191C20)],
        ),
        borderRadius: BorderRadius.circular(24),
        border: Border.all(color: Colors.white.withValues(alpha: 0.08)),
        boxShadow: const [
          BoxShadow(
            color: Color(0x22000000),
            blurRadius: 18,
            offset: Offset(0, 8),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Flexible(
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                  decoration: BoxDecoration(
                    color: AppColors.accentRed,
                    borderRadius: BorderRadius.circular(20),
                  ),
                  child: Text(
                    'PNR $pnr',
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      color: Colors.white,
                      fontSize: 10.5,
                      fontWeight: FontWeight.w800,
                      letterSpacing: 0.8,
                    ),
                  ),
                ),
              ),
              const SizedBox(width: 8),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                decoration: BoxDecoration(
                  color: Colors.white.withValues(alpha: 0.1),
                  borderRadius: BorderRadius.circular(20),
                ),
                child: Text(
                  '$activeCount/$totalCount Active',
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 10.5,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 14),
          Text(
            '$origin → $dest',
            style: TextStyle(
              color: Colors.white,
              fontSize: context.rsp(19),
              fontWeight: FontWeight.w800,
              letterSpacing: -0.3,
            ),
          ),
          const SizedBox(height: 6),
          Text(
            '${op['name'] ?? 'LSD Travels'} • ${bus['name'] ?? 'Luxury Coach'}',
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(
              color: Colors.white.withValues(alpha: 0.74),
              fontSize: context.rsp(12.5),
            ),
          ),
          if (dep != null) ...[
            const SizedBox(height: 12),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 9),
              decoration: BoxDecoration(
                color: Colors.white.withValues(alpha: 0.08),
                borderRadius: BorderRadius.circular(12),
              ),
              child: Row(
                children: [
                  const Icon(Icons.schedule_rounded, size: 15, color: AppColors.silverGrey),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      'Departure ${dep.formattedDayDate} at ${dep.formattedTime}',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                        color: Colors.white.withValues(alpha: 0.9),
                        fontSize: 12,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ],
        ],
      ),
    );
  }
}

class CancellationSeatTile extends StatelessWidget {
  const CancellationSeatTile({
    super.key,
    required this.seatNumber,
    required this.passengerName,
    required this.fare,
    required this.selected,
    required this.alreadyCancelled,
    required this.onTap,
  });

  final String seatNumber;
  final String passengerName;
  final double fare;
  final bool selected;
  final bool alreadyCancelled;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;

    return TactileTapScale(
      enabled: !alreadyCancelled,
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 200),
        margin: const EdgeInsets.only(bottom: 10),
        decoration: BoxDecoration(
          color: alreadyCancelled
              ? scheme.onSurface.withValues(alpha: 0.03)
              : selected
                  ? AppColors.accentRed.withValues(alpha: 0.06)
                  : scheme.surface,
          borderRadius: BorderRadius.circular(18),
          border: Border.all(
            color: alreadyCancelled
                ? scheme.outline.withValues(alpha: 0.5)
                : selected
                    ? AppColors.accentRed
                    : scheme.outline,
            width: selected && !alreadyCancelled ? 1.6 : 1,
          ),
        ),
        child: Material(
          color: Colors.transparent,
          child: InkWell(
            onTap: alreadyCancelled ? null : onTap,
            borderRadius: BorderRadius.circular(18),
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 13),
              child: Row(
                children: [
                  Container(
                    width: 44,
                    height: 44,
                    alignment: Alignment.center,
                    decoration: BoxDecoration(
                      color: alreadyCancelled
                          ? scheme.onSurface.withValues(alpha: 0.08)
                          : selected
                              ? AppColors.accentRed
                              : scheme.onSurface.withValues(alpha: 0.08),
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: Text(
                      seatNumber,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                        fontWeight: FontWeight.w800,
                        fontSize: 13,
                        color: alreadyCancelled
                            ? scheme.onSurfaceVariant
                            : selected
                                ? Colors.white
                                : scheme.onSurface,
                      ),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          passengerName,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(
                            fontWeight: FontWeight.w700,
                            fontSize: context.rsp(14),
                            color: alreadyCancelled ? scheme.onSurfaceVariant : scheme.onSurface,
                          ),
                        ),
                        const SizedBox(height: 3),
                        Text(
                          alreadyCancelled
                              ? 'Already cancelled'
                              : 'Seat fare: ${AppFormatters.currencyExact(fare)}',
                          style: TextStyle(
                            fontSize: 12,
                            color: alreadyCancelled ? AppColors.error : scheme.onSurfaceVariant,
                            fontWeight: alreadyCancelled ? FontWeight.w600 : FontWeight.w500,
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(width: 8),
                  if (alreadyCancelled)
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                      decoration: BoxDecoration(
                        color: AppColors.error.withValues(alpha: 0.12),
                        borderRadius: BorderRadius.circular(8),
                      ),
                      child: const Text(
                        'CANCELLED',
                        style: TextStyle(
                          color: AppColors.error,
                          fontSize: 10,
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                    )
                  else
                    AnimatedContainer(
                      duration: const Duration(milliseconds: 180),
                      width: 24,
                      height: 24,
                      decoration: BoxDecoration(
                        borderRadius: BorderRadius.circular(8),
                        color: selected ? AppColors.accentRed : Colors.transparent,
                        border: Border.all(
                          color: selected ? AppColors.accentRed : scheme.outlineVariant,
                          width: 2,
                        ),
                      ),
                      child: selected
                          ? const Icon(Icons.check_rounded, size: 15, color: Colors.white)
                          : null,
                    ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class CancellationRefundCard extends StatelessWidget {
  const CancellationRefundCard({
    super.key,
    required this.selectedFare,
    required this.feePercentage,
    required this.cancellationFee,
    required this.estimatedRefund,
  });

  final double selectedFare;
  final int feePercentage;
  final double cancellationFee;
  final double estimatedRefund;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final refundPercent = 100 - feePercentage;

    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: scheme.surface,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: scheme.outline),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const Icon(Icons.currency_rupee_rounded, size: 18, color: AppColors.success),
              const SizedBox(width: 6),
              Expanded(
                child: Text(
                  'Refund Estimate ($refundPercent% Slab)',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: Theme.of(context).textTheme.titleMedium?.copyWith(
                        fontWeight: FontWeight.w800,
                        fontSize: context.rsp(15),
                      ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          _EstimateRow('Selected Seat Fare', AppFormatters.currencyExact(selectedFare)),
          _EstimateRow(
            'Cancellation Fee ($feePercentage%)',
            '- ${AppFormatters.currencyExact(cancellationFee)}',
            valueColor: AppColors.error,
          ),
          const Divider(height: 18),
          _EstimateRow(
            'Estimated Refund',
            AppFormatters.currencyExact(estimatedRefund),
            bold: true,
            valueColor: AppColors.success,
          ),
          const SizedBox(height: 10),
          Container(
            width: double.infinity,
            padding: const EdgeInsets.all(10),
            decoration: BoxDecoration(
              color: scheme.onSurface.withValues(alpha: 0.04),
              borderRadius: BorderRadius.circular(12),
            ),
            child: Text(
              'Policy: 24+ hrs before departure: 90% refund • 12–24 hrs: 75% • 4–12 hrs: 50% • Under 4 hrs: 0%. Final amount is calculated at cancellation.',
              style: TextStyle(
                fontSize: 11.5,
                height: 1.4,
                color: scheme.onSurfaceVariant,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _EstimateRow extends StatelessWidget {
  const _EstimateRow(this.label, this.value, {this.bold = false, this.valueColor});

  final String label;
  final String value;
  final bool bold;
  final Color? valueColor;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 3),
      child: Row(
        children: [
          Expanded(
            child: Text(
              label,
              style: TextStyle(
                fontSize: bold ? 14.5 : 13,
                fontWeight: bold ? FontWeight.w800 : FontWeight.w500,
                color: bold ? scheme.onSurface : scheme.onSurfaceVariant,
              ),
            ),
          ),
          Text(
            value,
            style: TextStyle(
              fontSize: bold ? 16 : 13.5,
              fontWeight: bold ? FontWeight.w800 : FontWeight.w700,
              color: valueColor ?? scheme.onSurface,
            ),
          ),
        ],
      ),
    );
  }
}

class CancellationReasonCard extends StatelessWidget {
  const CancellationReasonCard({
    super.key,
    required this.controller,
    required this.quickReasons,
    required this.selectedReason,
    required this.onReasonPick,
    this.focusNode,
    this.fieldKey,
  });

  final TextEditingController controller;
  final List<String> quickReasons;
  final String selectedReason;
  final ValueChanged<String> onReasonPick;
  final FocusNode? focusNode;
  final Key? fieldKey;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: scheme.surface,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: scheme.outline),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'Reason for Cancellation',
            style: Theme.of(context).textTheme.titleMedium?.copyWith(
                  fontWeight: FontWeight.w800,
                  fontSize: context.rsp(15),
                ),
          ),
          const SizedBox(height: 10),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: quickReasons.map((reason) {
              final active = selectedReason == reason;
              return ChoiceChip(
                label: Text(reason),
                selected: active,
                showCheckmark: false,
                selectedColor: AppColors.primaryCharcoal,
                labelStyle: TextStyle(
                  fontSize: 12,
                  fontWeight: FontWeight.w600,
                  color: active ? Colors.white : scheme.onSurface,
                ),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(12),
                  side: BorderSide(color: active ? AppColors.primaryCharcoal : scheme.outline),
                ),
                onSelected: (_) => onReasonPick(reason),
              );
            }).toList(),
          ),
          const SizedBox(height: 12),
          TextField(
            key: fieldKey,
            controller: controller,
            focusNode: focusNode,
            textCapitalization: TextCapitalization.sentences,
            textInputAction: TextInputAction.done,
            scrollPadding: const EdgeInsets.only(bottom: 320),
            maxLength: 300,
            decoration: const InputDecoration(
              labelText: 'Additional Details',
              hintText: 'Tell us why you are cancelling...',
              counterText: '',
              prefixIcon: Icon(Icons.edit_note_rounded, size: 20),
            ),
          ),
        ],
      ),
    );
  }
}
