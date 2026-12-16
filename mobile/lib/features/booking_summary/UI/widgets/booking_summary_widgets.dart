import 'package:flutter/material.dart';
import '../../../../core/extensions/datetime_extension.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/utils/formatters.dart';
import '../../../offers/UI/widgets/offer_ticket_card.dart';
import '../../../seat_selection/seat_selection.dart';
import '../../providers/checkout_provider.dart';
import '../../services/fare_calculation_service.dart';

class SummaryJourneyCard extends StatelessWidget {
  const SummaryJourneyCard({
    super.key,
    required this.checkout,
    required this.seats,
  });

  final CheckoutState checkout;
  final List<SeatModel> seats;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final schedule = checkout.schedule;
    if (schedule == null) return const SizedBox.shrink();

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
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Flexible(
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
                  decoration: BoxDecoration(
                    color: AppColors.accentRed.withValues(alpha: 0.12),
                    borderRadius: BorderRadius.circular(8),
                  ),
                  child: Text(
                    '${schedule.departureTime.formattedDayDate} • ${schedule.departureTime.formattedTime}',
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      color: AppColors.accentRed,
                      fontSize: 11.5,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ),
              ),
              const SizedBox(width: 8),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
                decoration: BoxDecoration(
                  color: scheme.onSurface.withValues(alpha: 0.06),
                  borderRadius: BorderRadius.circular(8),
                ),
                child: Text(
                  '${checkout.passengers.length} ${checkout.passengers.length == 1 ? 'Seat' : 'Seats'}',
                  style: TextStyle(
                    color: scheme.onSurface,
                    fontSize: 11.5,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          Text(
            '${schedule.originCityName} → ${schedule.destinationCityName}',
            style: Theme.of(context).textTheme.titleLarge,
          ),
          const SizedBox(height: 3),
          Text(
            '${schedule.operatorName} • ${schedule.busName}',
            style: TextStyle(color: scheme.onSurfaceVariant, fontSize: 13),
          ),
          const Padding(
            padding: EdgeInsets.symmetric(vertical: 12),
            child: Divider(height: 1),
          ),
          _PointSummaryRow(
            dotColor: AppColors.accentRed,
            label: 'Boarding',
            value: checkout.boardingPoint?.name ?? '-',
          ),
          const SizedBox(height: 6),
          _PointSummaryRow(
            dotColor: AppColors.success,
            label: 'Dropping',
            value: checkout.droppingPoint?.name ?? '-',
          ),
          const SizedBox(height: 10),
          Wrap(
            spacing: 6,
            runSpacing: 6,
            children: seats
                .map(
                  (s) => Container(
                    padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
                    decoration: BoxDecoration(
                      color: scheme.onSurface.withValues(alpha: 0.06),
                      borderRadius: BorderRadius.circular(8),
                    ),
                    child: Text(
                      'Seat ${s.seatNumber}',
                      style: TextStyle(
                        color: scheme.onSurface,
                        fontSize: 11.5,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                )
                .toList(),
          ),
        ],
      ),
    );
  }
}

class _PointSummaryRow extends StatelessWidget {
  const _PointSummaryRow({
    required this.dotColor,
    required this.label,
    required this.value,
  });

  final Color dotColor;
  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Row(
      children: [
        Container(
          width: 8,
          height: 8,
          decoration: BoxDecoration(shape: BoxShape.circle, color: dotColor),
        ),
        const SizedBox(width: 8),
        Text(
          '$label:',
          style: TextStyle(
            color: scheme.onSurfaceVariant,
            fontSize: 12.5,
            fontWeight: FontWeight.w600,
          ),
        ),
        const SizedBox(width: 6),
        Expanded(
          child: Text(
            value,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(
              color: scheme.onSurface,
              fontSize: 13,
              fontWeight: FontWeight.w600,
            ),
          ),
        ),
      ],
    );
  }
}

class SummaryCouponSection extends StatelessWidget {
  const SummaryCouponSection({
    super.key,
    required this.controller,
    required this.appliedCode,
    required this.discountAmount,
    required this.baseFare,
    required this.coupons,
    required this.isValidating,
    required this.couponError,
    required this.onClearError,
    required this.onApplyCode,
    required this.onRemoveCoupon,
  });

  final TextEditingController controller;
  final String? appliedCode;
  final double discountAmount;
  final double baseFare;
  final List<Map<String, dynamic>> coupons;
  final bool isValidating;
  final String? couponError;
  final VoidCallback onClearError;
  final ValueChanged<String> onApplyCode;
  final VoidCallback onRemoveCoupon;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final hasApplied = appliedCode != null && appliedCode!.isNotEmpty;

    Map<String, dynamic>? appliedOffer;
    if (hasApplied) {
      for (final c in coupons) {
        if (c['code']?.toString().toUpperCase() == appliedCode!.toUpperCase()) {
          appliedOffer = c;
          break;
        }
      }
      appliedOffer ??= {
        'code': appliedCode!,
        'title': 'You saved ${AppFormatters.currencyExact(discountAmount)} on this trip',
        'description': 'Coupon discount applied to your booking fare',
      };
    }

    final otherOffers = coupons
        .where(
          (c) =>
              !hasApplied ||
              c['code']?.toString().toUpperCase() != appliedCode!.toUpperCase(),
        )
        .take(3)
        .toList();

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Container(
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
                  const Icon(Icons.local_offer_outlined, size: 18, color: AppColors.accentRed),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      'Apply Offer / Coupon',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: Theme.of(context).textTheme.titleMedium,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              Row(
                children: [
                  Expanded(
                    child: TextField(
                      controller: controller,
                      enabled: !isValidating,
                      textCapitalization: TextCapitalization.characters,
                      textInputAction: TextInputAction.done,
                      scrollPadding: const EdgeInsets.only(bottom: 120),
                      onChanged: (_) {
                        if (couponError != null) onClearError();
                      },
                      onSubmitted: (v) {
                        FocusScope.of(context).unfocus();
                        if (!hasApplied && !isValidating && v.trim().isNotEmpty) {
                          onApplyCode(v.trim());
                        }
                      },
                      decoration: InputDecoration(
                        hintText: 'Enter promo code',
                        prefixIcon: const Icon(Icons.confirmation_number_outlined, size: 19),
                        enabledBorder: couponError != null
                            ? OutlineInputBorder(
                                borderRadius: BorderRadius.circular(18),
                                borderSide: const BorderSide(color: AppColors.error),
                              )
                            : null,
                        focusedBorder: couponError != null
                            ? OutlineInputBorder(
                                borderRadius: BorderRadius.circular(18),
                                borderSide: const BorderSide(color: AppColors.error, width: 1.5),
                              )
                            : null,
                      ),
                    ),
                  ),
                  const SizedBox(width: 10),
                  ElevatedButton(
                    onPressed: isValidating
                        ? null
                        : hasApplied
                            ? onRemoveCoupon
                            : () {
                                FocusScope.of(context).unfocus();
                                onApplyCode(controller.text.trim());
                              },
                    style: ElevatedButton.styleFrom(
                      backgroundColor: hasApplied ? AppColors.accentRed : AppColors.primaryCharcoal,
                      foregroundColor: Colors.white,
                      minimumSize: const Size(86, 52),
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
                      elevation: 0,
                    ),
                    child: isValidating
                        ? const SizedBox(
                            width: 18,
                            height: 18,
                            child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                          )
                        : Text(
                            hasApplied ? 'Remove' : 'Apply',
                            style: const TextStyle(fontWeight: FontWeight.w700),
                          ),
                  ),
                ],
              ),
              if (couponError != null && couponError!.isNotEmpty) ...[
                const SizedBox(height: 10),
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                  decoration: BoxDecoration(
                    color: AppColors.error.withValues(alpha: 0.1),
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: AppColors.error.withValues(alpha: 0.35)),
                  ),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Icon(Icons.error_outline_rounded, size: 16, color: AppColors.error),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Text(
                          couponError!,
                          style: const TextStyle(
                            color: AppColors.error,
                            fontSize: 12.5,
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
        ),
        if (appliedOffer != null) ...[
          const SizedBox(height: 12),
          OfferTicketCard(
            offer: appliedOffer,
            isFeatured: true,
            isCopied: true,
            showEmblem: false,
            activeLabel: 'Applied',
            onTap: onRemoveCoupon,
          ),
        ],
        if (otherOffers.isNotEmpty) ...[
          const SizedBox(height: 14),
          Padding(
            padding: const EdgeInsets.only(left: 4, bottom: 8),
            child: Text(
              'MORE FOR YOU',
              style: TextStyle(
                color: scheme.onSurfaceVariant,
                fontSize: 11.5,
                fontWeight: FontWeight.w700,
                letterSpacing: 1.4,
              ),
            ),
          ),
          for (var i = 0; i < otherOffers.length; i++) ...[
            Builder(
              builder: (context) {
                final offer = otherOffers[i];
                final minAmount = (offer['minBookingAmount'] as num?)?.toDouble() ?? 0;
                final needsMore = minAmount > baseFare;
                return OfferTicketCard(
                  offer: offer,
                  isFeatured: false,
                  isCopied: false,
                  showEmblem: false,
                  idleLabel: needsMore ? 'Min ₹${minAmount.round()}' : 'Apply',
                  activeLabel: 'Applied',
                  onTap: () {
                    if (!isValidating) {
                      onApplyCode(offer['code']?.toString() ?? '');
                    }
                  },
                );
              },
            ),
            if (i < otherOffers.length - 1) const SizedBox(height: 10),
          ],
        ],
      ],
    );
  }
}

class SummaryFareCard extends StatelessWidget {
  const SummaryFareCard({
    super.key,
    required this.breakdown,
    required this.couponCode,
  });

  final FareBreakdown breakdown;
  final String? couponCode;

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
          Text('Fare Breakdown', style: Theme.of(context).textTheme.titleMedium),
          const SizedBox(height: 12),
          _FareLine('Seat Base Fare', AppFormatters.currencyExact(breakdown.baseFare)),
          _FareLine('GST (5%)', AppFormatters.currencyExact(breakdown.taxAmount)),
          _FareLine('Convenience Fee', AppFormatters.currencyExact(breakdown.convenienceFee)),
          if (breakdown.insuranceFee > 0)
            _FareLine(
              'Travel Insurance Cover',
              AppFormatters.currencyExact(breakdown.insuranceFee),
            ),
          if (breakdown.discountAmount > 0)
            _FareLine(
              'Coupon Discount (${couponCode ?? ''})',
              '- ${AppFormatters.currencyExact(breakdown.discountAmount)}',
              highlight: true,
            ),
          const Divider(height: 20),
          _FareLine(
            'Total Payable',
            AppFormatters.currencyExact(breakdown.totalAmount),
            bold: true,
          ),
        ],
      ),
    );
  }
}

class _FareLine extends StatelessWidget {
  const _FareLine(this.label, this.value, {this.bold = false, this.highlight = false});

  final String label;
  final String value;
  final bool bold;
  final bool highlight;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final color = highlight
        ? AppColors.success
        : bold
            ? AppColors.accentRed
            : scheme.onSurface;
    final style = TextStyle(
      fontWeight: bold ? FontWeight.w800 : FontWeight.w500,
      fontSize: bold ? 16.5 : 14,
      color: bold || highlight ? color : scheme.onSurfaceVariant,
    );
    final valueStyle = TextStyle(
      fontWeight: bold || highlight ? FontWeight.w800 : FontWeight.w600,
      fontSize: bold ? 17 : 14,
      color: color,
    );

    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Expanded(child: Text(label, style: bold ? valueStyle : style)),
          Text(value, style: valueStyle),
        ],
      ),
    );
  }
}
