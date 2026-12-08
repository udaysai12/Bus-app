import 'dart:async';
import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import '../../../../core/di/injection_container.dart';
import '../../../../core/network/api_endpoints.dart';
import '../../../../core/network/dio_client.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/utils/formatters.dart';
import '../../../../core/utils/screen_adapter.dart';
import '../../../../core/widgets/app_button.dart';
import '../../../../core/widgets/common_app_bar.dart';
import '../../../../core/widgets/common_scaffold.dart';
import '../../../../core/widgets/motion_widgets.dart';
import '../../../../core/widgets/show_snack_bar.dart';
import '../../../../core/widgets/state_views.dart';
import '../widgets/cancellation_widgets.dart';

class CancellationScreen extends StatefulWidget {
  const CancellationScreen({super.key, required this.booking});

  final Map<String, dynamic> booking;

  @override
  State<CancellationScreen> createState() => _CancellationScreenState();
}

class _CancellationScreenState extends State<CancellationScreen> {
  static const List<String> _quickReasons = [
    'Change of travel plans',
    'Emergency / schedule delay',
    'Booked wrong date or route',
    'Found alternative transport',
  ];

  final _reasonCtrl = TextEditingController(text: _quickReasons.first);
  final _reasonFocus = FocusNode();
  final _reasonFieldKey = GlobalKey();
  final _scrollCtrl = ScrollController();
  final List<Timer> _scrollTimers = [];
  final Set<String> _selectedSeatIds = {};
  bool _submitting = false;

  List<Map<String, dynamic>> get _allSeats =>
      (widget.booking['seats'] as List<dynamic>? ?? const [])
          .whereType<Map>()
          .map((e) => Map<String, dynamic>.from(e))
          .toList();

  List<Map<String, dynamic>> get _activeSeats => _allSeats
      .where((s) => s['status']?.toString().toUpperCase() == 'CONFIRMED')
      .toList();

  @override
  void initState() {
    super.initState();
    for (final s in _activeSeats) {
      _selectedSeatIds.add(s['seatId'].toString());
    }
    _reasonFocus.addListener(_onReasonFocusChanged);
  }

  void _onReasonFocusChanged() {
    for (final t in _scrollTimers) {
      t.cancel();
    }
    _scrollTimers.clear();
    if (!_reasonFocus.hasFocus) return;
    for (final delayMs in const [80, 260, 420]) {
      _scrollTimers.add(
        Timer(Duration(milliseconds: delayMs), () {
          final ctx = _reasonFieldKey.currentContext;
          if (!mounted || !_reasonFocus.hasFocus || ctx == null || !ctx.mounted) return;
          Scrollable.ensureVisible(
            ctx,
            alignment: 0.22,
            duration: const Duration(milliseconds: 220),
            curve: Curves.easeOutCubic,
          );
        }),
      );
    }
  }

  @override
  void dispose() {
    for (final t in _scrollTimers) {
      t.cancel();
    }
    _reasonFocus.removeListener(_onReasonFocusChanged);
    _reasonFocus.dispose();
    _scrollCtrl.dispose();
    _reasonCtrl.dispose();
    super.dispose();
  }

  String _resolvePassengerName(Map<String, dynamic> seatEntry) {
    final paxMap = seatEntry['passenger'];
    if (paxMap is Map && (paxMap['fullName']?.toString().trim().isNotEmpty ?? false)) {
      return paxMap['fullName'].toString().trim();
    }
    final passengerId = seatEntry['passengerId']?.toString();
    final passengers = (widget.booking['passengers'] as List<dynamic>? ?? const []);
    if (passengerId != null && passengerId.isNotEmpty) {
      for (final p in passengers.whereType<Map>()) {
        if (p['id']?.toString() == passengerId &&
            (p['fullName']?.toString().trim().isNotEmpty ?? false)) {
          return p['fullName'].toString().trim();
        }
      }
    }
    return 'Traveler';
  }

  ({int feePct, double fee, double refund, double selectedFare}) _computeEstimate() {
    final selectedFare = _activeSeats
        .where((s) => _selectedSeatIds.contains(s['seatId'].toString()))
        .fold<double>(0, (sum, s) => sum + ((s['fare'] as num?)?.toDouble() ?? 0));

    final schedule = widget.booking['schedule'] as Map<String, dynamic>? ?? const {};
    final dep = DateTime.tryParse(schedule['departureTime']?.toString() ?? '')?.toLocal();
    final hoursUntilDep =
        dep == null ? 0.0 : dep.difference(DateTime.now()).inMinutes / 60.0;

    var feePct = 100;
    if (hoursUntilDep >= 24) {
      feePct = 10;
    } else if (hoursUntilDep >= 12) {
      feePct = 25;
    } else if (hoursUntilDep >= 4) {
      feePct = 50;
    }

    final fee = double.parse(((selectedFare * feePct) / 100).toStringAsFixed(2));
    final refund = (selectedFare - fee).clamp(0.0, selectedFare);
    return (feePct: feePct, fee: fee, refund: refund, selectedFare: selectedFare);
  }

  Future<void> _confirmCancel() async {
    if (_selectedSeatIds.isEmpty) {
      ShowSnackBar.error('Select at least one active seat to cancel');
      return;
    }
    final reason = _reasonCtrl.text.trim();
    if (reason.length < 3) {
      ShowSnackBar.error('Enter a cancellation reason (at least 3 characters)');
      return;
    }

    setState(() => _submitting = true);
    try {
      final res = await sl<DioClient>().post(
        ApiEndpoints.cancelBooking(widget.booking['id'].toString()),
        data: {
          'reason': reason,
          'seatIds': _selectedSeatIds.toList(),
        },
      );
      if (!mounted) return;
      await sl<DioClient>().invalidateCachePrefix('bookings_');
      final refund = (res['data'] as Map<String, dynamic>)['refund'] as Map<String, dynamic>?;
      ShowSnackBar.success(
        'Cancelled! Refund ₹${refund?['amount'] ?? 0} initiated (${refund?['refundRef'] ?? ''})',
      );
      context.pop(true);
    } catch (e) {
      ShowSnackBar.error(e.toString());
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final allSeats = _allSeats;
    final activeSeats = _activeSeats;
    final estimate = _computeEstimate();
    final allSelected =
        activeSeats.isNotEmpty && _selectedSeatIds.length == activeSeats.length;

    return CommonScaffold(
      resizeToAvoidBottomInset: false,
      appBar: CommonAppBar(title: 'Cancel ${widget.booking['pnr'] ?? 'Booking'}'),
      body: GestureDetector(
        behavior: HitTestBehavior.translucent,
        onTap: () => FocusScope.of(context).unfocus(),
        child: activeSeats.isEmpty
            ? EmptyStateView(
                icon: Icons.cancel_outlined,
                title: 'No Active Seats to Cancel',
                subtitle: 'All seats on this ticket have already been cancelled.',
                actionLabel: 'Go Back',
                onAction: () => context.pop(false),
              )
            : Stack(
                children: [
                  ListView(
                    controller: _scrollCtrl,
                    keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
                    padding: EdgeInsets.fromLTRB(context.rw(16), 14, context.rw(16), 0),
                    children: [
                      AnimatedStaggerItem(
                        index: 0,
                        child: CancellationHeaderCard(
                          booking: widget.booking,
                          activeCount: activeSeats.length,
                          totalCount: allSeats.length,
                        ),
                      ),
                      const SizedBox(height: 18),
                      Row(
                        children: [
                          Expanded(
                            child: Text(
                              'Select Seats to Cancel',
                              style: Theme.of(context).textTheme.titleMedium?.copyWith(
                                    fontWeight: FontWeight.w800,
                                    fontSize: context.rsp(15.5),
                                  ),
                            ),
                          ),
                          if (activeSeats.length > 1)
                            TextButton(
                              onPressed: () {
                                setState(() {
                                  if (allSelected) {
                                    _selectedSeatIds.clear();
                                  } else {
                                    for (final s in activeSeats) {
                                      _selectedSeatIds.add(s['seatId'].toString());
                                    }
                                  }
                                });
                              },
                              child: Text(allSelected ? 'Clear All' : 'Select All'),
                            ),
                        ],
                      ),
                      const SizedBox(height: 8),
                      ...allSeats.map((m) {
                        final seatId = m['seatId'].toString();
                        final seatNo =
                            (m['seat'] as Map<String, dynamic>?)?['seatNumber']?.toString() ?? '-';
                        final pax = _resolvePassengerName(m);
                        final fare = (m['fare'] as num?)?.toDouble() ?? 0;
                        final alreadyCancelled =
                            m['status']?.toString().toUpperCase() != 'CONFIRMED';
                        final selected = _selectedSeatIds.contains(seatId);

                        return CancellationSeatTile(
                          seatNumber: seatNo,
                          passengerName: pax,
                          fare: fare,
                          selected: selected,
                          alreadyCancelled: alreadyCancelled,
                          onTap: () {
                            setState(() {
                              if (selected) {
                                _selectedSeatIds.remove(seatId);
                              } else {
                                _selectedSeatIds.add(seatId);
                              }
                            });
                          },
                        );
                      }),
                      const SizedBox(height: 8),
                      AnimatedStaggerItem(
                        index: 1,
                        child: CancellationRefundCard(
                          selectedFare: estimate.selectedFare,
                          feePercentage: estimate.feePct,
                          cancellationFee: estimate.fee,
                          estimatedRefund: estimate.refund,
                        ),
                      ),
                      const SizedBox(height: 14),
                      AnimatedStaggerItem(
                        index: 2,
                        child: CancellationReasonCard(
                          controller: _reasonCtrl,
                          focusNode: _reasonFocus,
                          fieldKey: _reasonFieldKey,
                          quickReasons: _quickReasons,
                          selectedReason: _reasonCtrl.text.trim(),
                          onReasonPick: (reason) {
                            setState(() => _reasonCtrl.text = reason);
                          },
                        ),
                      ),
                      const KeyboardInsetSpacer(closedHeight: 112, openExtra: 32),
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
                                        'Est. Refund (${_selectedSeatIds.length})',
                                        maxLines: 1,
                                        overflow: TextOverflow.ellipsis,
                                        style: TextStyle(
                                          fontSize: 11.5,
                                          color: scheme.onSurfaceVariant,
                                        ),
                                      ),
                                      FittedBox(
                                        fit: BoxFit.scaleDown,
                                        alignment: Alignment.centerLeft,
                                        child: Text(
                                          AppFormatters.currencyExact(estimate.refund),
                                          style: const TextStyle(
                                            fontSize: 19,
                                            fontWeight: FontWeight.w800,
                                            color: AppColors.success,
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
                                    label: 'Confirm Cancel',
                                    icon: Icons.cancel_outlined,
                                    isLoading: _submitting,
                                    onPressed:
                                        _selectedSeatIds.isEmpty ? null : _confirmCancel,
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
