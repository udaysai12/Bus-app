import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../app/routes/app_navigator.dart';
import '../../../../app/routes/route_names.dart';
import '../../../../core/di/injection_container.dart';
import '../../../../core/network/dio_client.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/utils/formatters.dart';
import '../../../../core/widgets/app_button.dart';
import '../../../../core/widgets/common_app_bar.dart';
import '../../../../core/widgets/common_scaffold.dart';
import '../../../../core/widgets/motion_widgets.dart';
import '../../../../core/widgets/show_snack_bar.dart';
import '../../../booking_summary/booking_summary.dart';
import 'payment_success_screen.dart';
import '../widgets/payment_widgets.dart';

class PaymentScreen extends ConsumerStatefulWidget {
  const PaymentScreen({super.key});

  @override
  ConsumerState<PaymentScreen> createState() => _PaymentScreenState();
}

class _PaymentScreenState extends ConsumerState<PaymentScreen> {
  static const _methods = [
    PaymentModeOption(
      id: 'UPI',
      title: 'UPI Apps',
      subtitle: 'Google Pay, PhonePe, Paytm, BHIM',
      icon: Icons.qr_code_2_rounded,
      badge: 'INSTANT',
    ),
    PaymentModeOption(
      id: 'CARD',
      title: 'Credit / Debit Card',
      subtitle: 'Visa, Mastercard, RuPay & Maestro',
      icon: Icons.credit_card_rounded,
    ),
    PaymentModeOption(
      id: 'NETBANKING',
      title: 'NetBanking',
      subtitle: 'HDFC, ICICI, SBI, Axis & 50+ banks',
      icon: Icons.account_balance_rounded,
    ),
    PaymentModeOption(
      id: 'WALLET',
      title: 'Mobile Wallets',
      subtitle: 'Amazon Pay, Mobikwik & Freecharge',
      icon: Icons.account_balance_wallet_outlined,
    ),
  ];

  String _selectedMethod = 'UPI';
  String? _lastFailureStatus;

  Future<void> _completePayment() async {
    final res = await ref.read(checkoutProvider.notifier).verifyPayment('SUCCESS');
    if (!mounted) return;
    if (res == null) {
      ShowSnackBar.error(ref.read(checkoutProvider).errorMessage ?? 'Payment error');
      return;
    }

    final status = res['bookingStatus']?.toString() ?? '';
    if (status == 'CONFIRMED') {
      await sl<DioClient>().invalidateCachePrefix('bookings_');
      if (!mounted) return;
      final booking =
          ref.read(checkoutProvider).createdBooking ?? const <String, dynamic>{};
      final schedule = ref.read(checkoutProvider).schedule;
      final total = (booking['totalAmount'] as num?)?.toDouble() ?? 0;
      final pnr = booking['pnr']?.toString() ?? '';
      final routeSummary = schedule != null
          ? '${schedule.originCityName} → ${schedule.destinationCityName}'
          : null;

      await Navigator.of(context, rootNavigator: true).push<void>(
        PageRouteBuilder<void>(
          opaque: true,
          transitionDuration: const Duration(milliseconds: 260),
          reverseTransitionDuration: const Duration(milliseconds: 200),
          pageBuilder: (_, __, ___) => PaymentSuccessScreen(
            amount: total,
            paymentMethod: _selectedMethod,
            pnr: pnr,
            routeSummary: routeSummary,
          ),
          transitionsBuilder: (_, anim, __, child) => FadeTransition(
            opacity: CurvedAnimation(parent: anim, curve: Curves.easeOut),
            child: child,
          ),
        ),
      );
      if (!mounted) return;
      AppNavigator.replace(
        context,
        AppRoutes.bookingConfirmation,
        extra: booking,
      );
    } else {
      setState(() => _lastFailureStatus = status.isEmpty ? 'FAILED' : status);
      ShowSnackBar.error('Payment $status. Seats released if failed.');
    }
  }

  Future<void> _retry() async {
    final ok = await ref.read(checkoutProvider.notifier).retryPaymentOrder();
    if (ok && mounted) {
      setState(() => _lastFailureStatus = null);
      ShowSnackBar.info('New payment order ready');
    }
  }

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final checkout = ref.watch(checkoutProvider);
    final booking = checkout.createdBooking ?? const {};
    final total = (booking['totalAmount'] as num?)?.toDouble() ?? 0;
    final pnr = booking['pnr']?.toString() ?? '';
    final schedule = checkout.schedule;
    final routeSummary = schedule != null
        ? '${schedule.originCityName} → ${schedule.destinationCityName}'
        : null;

    return CommonScaffold(
      appBar: const CommonAppBar(title: 'Complete Payment'),
      body: Column(
        children: [
          Expanded(
            child: ListView(
              padding: const EdgeInsets.fromLTRB(16, 16, 16, 24),
              children: [
                AnimatedStaggerItem(
                  index: 0,
                  child: PaymentAmountHeroCard(
                    totalAmount: total,
                    pnr: pnr,
                    routeSummary: routeSummary,
                  ),
                ),
                const SizedBox(height: 18),
                if (_lastFailureStatus != null)
                  PaymentFailureBanner(status: _lastFailureStatus!, onRetry: _retry),
                Padding(
                  padding: const EdgeInsets.only(left: 4, bottom: 10),
                  child: Text(
                    'SELECT PAYMENT METHOD',
                    style: TextStyle(
                      color: scheme.onSurfaceVariant,
                      fontSize: 11.5,
                      fontWeight: FontWeight.w700,
                      letterSpacing: 1.2,
                    ),
                  ),
                ),
                ...List.generate(_methods.length, (idx) {
                  final option = _methods[idx];
                  return AnimatedStaggerItem(
                    index: idx + 1,
                    child: PaymentModeCard(
                      option: option,
                      selected: _selectedMethod == option.id,
                      onTap: () => setState(() => _selectedMethod = option.id),
                    ),
                  );
                }),
                const SizedBox(height: 8),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                  decoration: BoxDecoration(
                    color: scheme.surface,
                    borderRadius: BorderRadius.circular(16),
                    border: Border.all(color: scheme.outline),
                  ),
                  child: Row(
                    children: [
                      const Icon(
                        Icons.verified_user_outlined,
                        size: 18,
                        color: AppColors.success,
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Text(
                          '256-bit SSL encrypted checkout • Instant e-ticket & SMS confirmation',
                          style: TextStyle(
                            color: scheme.onSurfaceVariant,
                            fontSize: 12,
                            fontWeight: FontWeight.w500,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
          Container(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 16),
            decoration: BoxDecoration(
              color: scheme.surface,
              border: Border(top: BorderSide(color: scheme.outline)),
            ),
            child: SafeArea(
              top: false,
              child: Row(
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Text(
                          'Paying via $_selectedMethod',
                          style: TextStyle(fontSize: 11.5, color: scheme.onSurfaceVariant),
                        ),
                        Text(
                          AppFormatters.currencyExact(total),
                          style: const TextStyle(
                            fontSize: 20,
                            fontWeight: FontWeight.w800,
                            color: AppColors.accentRed,
                          ),
                        ),
                      ],
                    ),
                  ),
                  Expanded(
                    child: AppButton(
                      label: 'Pay Now',
                      icon: Icons.verified_user_outlined,
                      isLoading: checkout.isSubmitting,
                      onPressed: _completePayment,
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}
