import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../../app/routes/app_navigator.dart';
import '../../../../app/routes/route_names.dart';
import '../../../../core/di/injection_container.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/utils/formatters.dart';
import '../../../../core/widgets/app_button.dart';
import '../../../../core/widgets/common_app_bar.dart';
import '../../../../core/widgets/common_scaffold.dart';
import '../../../../core/widgets/motion_widgets.dart';
import '../../../../core/widgets/show_snack_bar.dart';
import '../../../seat_selection/seat_selection.dart';
import '../../providers/checkout_provider.dart';
import '../../repository/booking_repository.dart';
import '../../services/fare_calculation_service.dart';
import '../widgets/booking_summary_widgets.dart';

class BookingSummaryScreen extends ConsumerStatefulWidget {
  const BookingSummaryScreen({super.key});

  @override
  ConsumerState<BookingSummaryScreen> createState() => _BookingSummaryScreenState();
}

class _BookingSummaryScreenState extends ConsumerState<BookingSummaryScreen> {
  final _couponCtrl = TextEditingController();
  final _fareService = const FeeCalculationService();
  List<Map<String, dynamic>> _coupons = [];
  bool _validatingCoupon = false;
  bool _renewingLock = false;
  String? _couponError;

  @override
  void initState() {
    super.initState();
    _loadCoupons();
  }

  Future<void> _loadCoupons() async {
    try {
      final list = await sl<BookingRepository>().getCoupons();
      if (mounted) setState(() => _coupons = list);
    } catch (_) {}
  }

  Future<void> _applyCoupon(String code, double baseFare) async {
    if (_validatingCoupon) return;
    final trimmed = code.trim().toUpperCase();
    if (trimmed.length < 2) {
      const msg = 'Enter a valid coupon code (at least 2 characters).';
      setState(() => _couponError = msg);
      ShowSnackBar.error(msg);
      return;
    }

    final matched =
        _coupons.where((c) => c['code']?.toString().toUpperCase() == trimmed).firstOrNull;
    final minAmount = (matched?['minBookingAmount'] as num?)?.toDouble() ?? 0;
    if (minAmount > baseFare) {
      final msg =
          'Minimum base fare of ₹${minAmount.round()} required for $trimmed (add ₹${(minAmount - baseFare).ceil()} more).';
      setState(() => _couponError = msg);
      ShowSnackBar.warning(msg);
      return;
    }

    setState(() {
      _validatingCoupon = true;
      _couponError = null;
    });
    final err = await ref.read(checkoutProvider.notifier).applyCoupon(trimmed, baseFare);
    if (!mounted) return;
    if (err == null) {
      setState(() {
        _validatingCoupon = false;
        _couponError = null;
      });
      _couponCtrl.text = trimmed;
      ShowSnackBar.success('Coupon $trimmed applied!');
    } else {
      setState(() {
        _validatingCoupon = false;
        _couponError = err;
      });
      ShowSnackBar.error(err);
    }
  }

  Future<String?> _renewSeatHold({bool showFeedback = true}) async {
    if (_renewingLock) return null;
    setState(() => _renewingLock = true);
    final ok = await ref.read(seatSelectionProvider.notifier).lockSelectedSeats();
    if (!mounted) return null;
    setState(() => _renewingLock = false);
    if (ok) {
      if (showFeedback) {
        ShowSnackBar.success('Seat hold renewed for 10 minutes');
      }
      return ref.read(seatSelectionProvider).reservationId;
    }
    return null;
  }

  void _returnToSeatSelection() {
    final router = GoRouter.of(context);
    for (var i = 0; i < 3 && router.canPop(); i++) {
      router.pop();
    }
  }

  Future<void> _showExpiredSeatDialog(String reason) async {
    if (!mounted) return;
    await showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Seat Hold Expired'),
        content: Text(reason),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Close')),
          ElevatedButton(
            style: ElevatedButton.styleFrom(
              backgroundColor: AppColors.accentRed,
              foregroundColor: Colors.white,
            ),
            onPressed: () {
              Navigator.pop(ctx);
              _returnToSeatSelection();
            },
            child: const Text('Select Seats Again'),
          ),
        ],
      ),
    );
  }

  Future<void> _proceedToPayment() async {
    FocusScope.of(context).unfocus();
    final seatState = ref.read(seatSelectionProvider);
    var reservationId = seatState.reservationId;
    final locallyExpired =
        seatState.expiresAt != null && !seatState.expiresAt!.isAfter(DateTime.now());

    if (reservationId == null || locallyExpired) {
      reservationId = await _renewSeatHold(showFeedback: false);
      if (!mounted) return;
      if (reservationId == null) {
        await _showExpiredSeatDialog(
          ref.read(seatSelectionProvider).errorMessage ??
              'Your seat hold expired and the selected seats are no longer available.',
        );
        return;
      }
      ShowSnackBar.info('Seat hold renewed for 10 minutes');
    }

    var ok = await ref.read(checkoutProvider.notifier).initializeBookingAndPayment(reservationId);
    if (!mounted) return;

    if (!ok && ref.read(checkoutProvider).isReservationExpired) {
      final renewedId = await _renewSeatHold(showFeedback: false);
      if (!mounted) return;
      if (renewedId != null) {
        ShowSnackBar.info('Seat hold renewed for 10 minutes');
        ok = await ref.read(checkoutProvider.notifier).initializeBookingAndPayment(renewedId);
        if (!mounted) return;
      } else {
        await _showExpiredSeatDialog(
          ref.read(seatSelectionProvider).errorMessage ??
              'Seat reservation expired. Please choose available seats again.',
        );
        return;
      }
    }

    if (ok) {
      AppNavigator.push(context, AppRoutes.payment);
    } else {
      final errState = ref.read(checkoutProvider);
      if (errState.isWomenSafetyConflict) {
        await showDialog<void>(
          context: context,
          builder: (ctx) => AlertDialog(
            title: const Text('Seat Revalidation Alert'),
            content: Text(
              errState.errorMessage ??
                  'Seat availability or Women Safety adjacency changed before payment. Please pick an eligible seat.',
            ),
            actions: [
              TextButton(
                onPressed: () => Navigator.pop(ctx),
                child: const Text('Stay Here'),
              ),
              ElevatedButton(
                style: ElevatedButton.styleFrom(
                  backgroundColor: AppColors.accentRed,
                  foregroundColor: Colors.white,
                ),
                onPressed: () {
                  Navigator.pop(ctx);
                  final schId = ref.read(seatSelectionProvider).scheduleId;
                  if (schId.isNotEmpty) {
                    ref
                        .read(seatSelectionProvider.notifier)
                        .loadSeats(schId, silent: true);
                  }
                  _returnToSeatSelection();
                },
                child: const Text('Choose Eligible Seat'),
              ),
            ],
          ),
        );
      } else {
        ShowSnackBar.error(errState.errorMessage ?? 'Could not create booking');
      }
    }
  }

  @override
  void dispose() {
    _couponCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final checkout = ref.watch(checkoutProvider);
    final seatState = ref.watch(seatSelectionProvider);
    final seatNotifier = ref.read(seatSelectionProvider.notifier);
    final seats = seatNotifier.selectedSeats;
    final breakdown = _fareService.compute(
      baseFare: seatNotifier.totalFare,
      seatCount: seats.length,
      insuranceOpted: checkout.insuranceOpted,
      discountAmount: checkout.discountAmount,
    );

    return CommonScaffold(
      resizeToAvoidBottomInset: false,
      appBar: const CommonAppBar(title: 'Booking Summary'),
      body: GestureDetector(
        behavior: HitTestBehavior.translucent,
        onTap: () => FocusScope.of(context).unfocus(),
        child: Stack(
          children: [
            ListView(
              keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
              padding: const EdgeInsets.fromLTRB(16, 14, 16, 0),
              children: [
                if (seatState.expiresAt != null) ...[
                  _SeatHoldTimerBanner(
                    expiresAt: seatState.expiresAt!,
                    renewing: _renewingLock,
                    onRenew: () => _renewSeatHold(showFeedback: true),
                  ),
                  const SizedBox(height: 12),
                ],
                AnimatedStaggerItem(
                  index: 0,
                  child: SummaryJourneyCard(checkout: checkout, seats: seats),
                ),
                const SizedBox(height: 14),
                AnimatedStaggerItem(
                  index: 1,
                  child: SummaryCouponSection(
                    controller: _couponCtrl,
                    appliedCode: checkout.couponCode,
                    discountAmount: breakdown.discountAmount,
                    baseFare: breakdown.baseFare,
                    coupons: _coupons,
                    isValidating: _validatingCoupon,
                    couponError: _couponError,
                    onClearError: () => setState(() => _couponError = null),
                    onApplyCode: (code) => _applyCoupon(code, breakdown.baseFare),
                    onRemoveCoupon: () {
                      ref.read(checkoutProvider.notifier).removeCoupon();
                      _couponCtrl.clear();
                      setState(() => _couponError = null);
                    },
                  ),
                ),
                const SizedBox(height: 14),
                AnimatedStaggerItem(
                  index: 2,
                  child: Material(
                    color: scheme.surface,
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(18),
                      side: BorderSide(
                        color: checkout.insuranceOpted
                            ? AppColors.success
                            : scheme.outline,
                      ),
                    ),
                    clipBehavior: Clip.antiAlias,
                    child: CheckboxListTile(
                      value: checkout.insuranceOpted,
                      activeColor: AppColors.success,
                      onChanged: (v) => ref
                          .read(checkoutProvider.notifier)
                          .setInsuranceOpted(v ?? false),
                      title: const Text(
                        'Travel Protection Cover (₹15 / seat)',
                        style: TextStyle(fontWeight: FontWeight.w700, fontSize: 14),
                      ),
                      subtitle: const Text(
                        'Instant policy cover up to ₹2,00,000 for baggage loss & trip delays',
                        style: TextStyle(fontSize: 12),
                      ),
                    ),
                  ),
                ),
                const SizedBox(height: 14),
                AnimatedStaggerItem(
                  index: 2,
                  child: SummaryFareCard(
                    breakdown: breakdown,
                    couponCode: checkout.couponCode,
                  ),
                ),
                const KeyboardInsetSpacer(closedHeight: 112, openExtra: 24),
              ],
            ),
            Align(
              alignment: Alignment.bottomCenter,
              child: KeyboardVisibilityBuilder(
                builder: (context, keyboardOpen) => AnimatedKeyboardBottomBar(
                  visible: !keyboardOpen,
                  child: Container(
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
                            flex: 2,
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                Text(
                                  'Total Payable',
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: TextStyle(fontSize: 12, color: scheme.onSurfaceVariant),
                                ),
                                FittedBox(
                                  fit: BoxFit.scaleDown,
                                  alignment: Alignment.centerLeft,
                                  child: Text(
                                    AppFormatters.currencyExact(breakdown.totalAmount),
                                    style: const TextStyle(
                                      fontSize: 20,
                                      fontWeight: FontWeight.w800,
                                      color: AppColors.accentRed,
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          ),
                          const SizedBox(width: 10),
                          Expanded(
                            flex: 3,
                            child: AppButton(
                              label: 'Proceed to Pay',
                              isLoading: checkout.isSubmitting || _renewingLock,
                              onPressed: _proceedToPayment,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _SeatHoldTimerBanner extends StatefulWidget {
  const _SeatHoldTimerBanner({
    required this.expiresAt,
    required this.renewing,
    required this.onRenew,
  });

  final DateTime expiresAt;
  final bool renewing;
  final VoidCallback onRenew;

  @override
  State<_SeatHoldTimerBanner> createState() => _SeatHoldTimerBannerState();
}

class _SeatHoldTimerBannerState extends State<_SeatHoldTimerBanner> {
  Timer? _timer;
  int _secondsLeft = 0;

  @override
  void initState() {
    super.initState();
    _recompute(initial: true);
    _startTimer();
  }

  @override
  void didUpdateWidget(covariant _SeatHoldTimerBanner oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.expiresAt != widget.expiresAt) {
      _recompute(initial: true);
      _startTimer();
    }
  }

  void _startTimer() {
    _timer?.cancel();
    _timer = Timer.periodic(const Duration(milliseconds: 500), (_) => _recompute());
  }

  void _recompute({bool initial = false}) {
    final diffMs = widget.expiresAt.difference(DateTime.now()).inMilliseconds;
    final nextSeconds = diffMs <= 0 ? 0 : (diffMs / 1000).ceil();
    if (nextSeconds <= 0) {
      _timer?.cancel();
    }
    if (initial) {
      _secondsLeft = nextSeconds;
      return;
    }
    if (mounted && nextSeconds != _secondsLeft) {
      setState(() => _secondsLeft = nextSeconds);
    }
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final expired = _secondsLeft <= 0;
    final warning = !expired && _secondsLeft <= 120;
    final accent = expired
        ? AppColors.error
        : warning
            ? AppColors.warning
            : AppColors.success;

    final mins = (_secondsLeft ~/ 60).toString().padLeft(2, '0');
    final secs = (_secondsLeft % 60).toString().padLeft(2, '0');

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
      decoration: BoxDecoration(
        color: accent.withValues(alpha: 0.1),
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: accent.withValues(alpha: 0.35)),
      ),
      child: Row(
        children: [
          Icon(
            expired ? Icons.timer_off_outlined : Icons.timer_outlined,
            size: 18,
            color: accent,
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Text(
              expired
                  ? 'Seat hold expired — tap Renew or Proceed to re-lock seats'
                  : 'Seats held for $mins:$secs',
              style: TextStyle(
                color: Theme.of(context).colorScheme.onSurface,
                fontSize: 12.5,
                fontWeight: FontWeight.w600,
              ),
            ),
          ),
          if (expired || warning)
            TextButton(
              onPressed: widget.renewing ? null : widget.onRenew,
              style: TextButton.styleFrom(
                visualDensity: VisualDensity.compact,
                foregroundColor: accent,
              ),
              child: Text(
                widget.renewing ? 'Renewing...' : 'Renew Hold',
                style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 12),
              ),
            ),
        ],
      ),
    );
  }
}
