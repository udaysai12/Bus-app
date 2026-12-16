import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../app/routes/app_navigator.dart';
import '../../../../app/routes/route_names.dart';
import '../../../../core/config/app_constants.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/utils/formatters.dart';
import '../../../../core/widgets/app_button.dart';
import '../../../../core/widgets/common_app_bar.dart';
import '../../../../core/widgets/common_scaffold.dart';
import '../../../../core/widgets/motion_widgets.dart';
import '../../../../core/widgets/show_snack_bar.dart';
import '../../../../core/widgets/state_views.dart';
import '../../../authentication/authentication.dart';
import '../../../search/search.dart';
import '../../providers/seat_selection_provider.dart';
import '../widgets/seat_fare_breakdown_sheet.dart';
import '../widgets/seat_map_2d_renderer.dart';
import '../widgets/women_safety_bar.dart';

class SeatSelectionScreen extends ConsumerStatefulWidget {
  const SeatSelectionScreen({super.key, required this.schedule});

  final BusScheduleModel schedule;

  @override
  ConsumerState<SeatSelectionScreen> createState() => _SeatSelectionScreenState();
}

class _SeatSelectionScreenState extends ConsumerState<SeatSelectionScreen> {
  bool _navigatedToCheckout = false;

  @override
  void initState() {
    super.initState();
    Future.microtask(() {
      ref.read(seatSelectionProvider.notifier).loadSeats(widget.schedule.id);
    });
  }

  String _formatHoldTimer(int totalSeconds) {
    final safe = totalSeconds < 0 ? 0 : totalSeconds;
    final mins = (safe ~/ 60).toString().padLeft(2, '0');
    final secs = (safe % 60).toString().padLeft(2, '0');
    return '$mins:$secs';
  }

  Future<void> _proceed() async {
    final auth = ref.read(authProvider);
    if (!auth.isAuthenticated) {
      ShowSnackBar.info('Please sign in to lock seats and continue booking');
      AppNavigator.push(context, AppRoutes.login);
      return;
    }

    final ok = await ref.read(seatSelectionProvider.notifier).lockSelectedSeats();
    if (!mounted) return;
    if (ok) {
      _navigatedToCheckout = true;
      AppNavigator.push(context, AppRoutes.boardingPoints, extra: widget.schedule);
    } else {
      ShowSnackBar.error(
        ref.read(seatSelectionProvider).errorMessage ?? 'Could not reserve selected seats',
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    ref.listen<String?>(
      seatSelectionProvider.select((s) => s.liveNotice),
      (_, next) {
        if (next != null && next.isNotEmpty) {
          ShowSnackBar.warning(next);
          ref.read(seatSelectionProvider.notifier).clearLiveNotice();
        }
      },
    );

    final state = ref.watch(seatSelectionProvider);
    final notifier = ref.read(seatSelectionProvider.notifier);
    final selectedSeats = notifier.selectedSeats;
    final totalFare = notifier.totalFare;
    final holdExpiringSoon = state.remainingSeconds > 0 && state.remainingSeconds <= 120;

    return PopScope(
      canPop: true,
      onPopInvokedWithResult: (didPop, _) {
        if (didPop && !_navigatedToCheckout) {
          unawaited(notifier.releaseAndLeave());
        }
      },
      child: CommonScaffold(
        enableGlobalPopScope: false,
        appBar: CommonAppBar(
          title: 'Select Seats',
          subtitle: '${widget.schedule.operatorName} • ${widget.schedule.busName}',
        ),
        body: state.isLoading
            ? const LoadingSkeletonList(itemCount: 3)
            : state.layout == null
                ? ErrorStateView(
                    message: state.errorMessage ?? 'Unable to load seat layout',
                    onRetry: () => notifier.loadSeats(widget.schedule.id),
                  )
                : Column(
                    children: [
                      if (state.layout!.totalDecks > 1)
                        Padding(
                          padding: const EdgeInsets.fromLTRB(16, 12, 16, 4),
                          child: SegmentedButton<String>(
                            segments: const [
                              ButtonSegment(value: 'LOWER', label: Text('Lower Deck')),
                              ButtonSegment(value: 'UPPER', label: Text('Upper Deck')),
                            ],
                            selected: {state.activeDeck},
                            onSelectionChanged: (val) => notifier.setDeck(val.first),
                          ),
                        ),
                      if (state.remainingSeconds > 0 && selectedSeats.isNotEmpty)
                        Padding(
                          padding: const EdgeInsets.fromLTRB(16, 10, 16, 2),
                          child: Align(
                            alignment: Alignment.center,
                            child: Container(
                              padding: const EdgeInsets.symmetric(
                                horizontal: 10,
                                vertical: 4,
                              ),
                              decoration: BoxDecoration(
                                color: (holdExpiringSoon
                                        ? AppColors.accentRed
                                        : AppColors.primaryCharcoal)
                                    .withValues(alpha: 0.1),
                                borderRadius: BorderRadius.circular(999),
                                border: Border.all(
                                  color: (holdExpiringSoon
                                          ? AppColors.accentRed
                                          : AppColors.primaryCharcoal)
                                      .withValues(alpha: 0.3),
                                ),
                              ),
                              child: Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  Icon(
                                    Icons.timer_outlined,
                                    size: 14,
                                    color: holdExpiringSoon
                                        ? AppColors.accentRed
                                        : AppColors.primaryCharcoal,
                                  ),
                                  const SizedBox(width: 4),
                                  Text(
                                    'Hold ${_formatHoldTimer(state.remainingSeconds)}',
                                    style: TextStyle(
                                      fontSize: 11.5,
                                      fontWeight: FontWeight.w700,
                                      color: holdExpiringSoon
                                          ? AppColors.accentRed
                                          : AppColors.primaryCharcoal,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ),
                        ),
                      WomenSafetyBar(
                        state: state,
                        onSelectGender: notifier.setPassengerGender,
                        onSelectPreference: notifier.setSafetyPreference,
                        onToggleCompanion: notifier.setCompanionBooking,
                        onSelectSuggestedSeat: notifier.selectSuggestedSeat,
                        onDismissWarning: notifier.clearSafetyWarning,
                      ),
                      const Padding(
                        padding: EdgeInsets.symmetric(horizontal: 16, vertical: 6),
                        child: SeatLegendBar(),
                      ),
                      Expanded(
                        child: RefreshIndicator(
                          onRefresh: () => notifier.loadSeats(widget.schedule.id),
                          child: SingleChildScrollView(
                            physics: const AlwaysScrollableScrollPhysics(),
                            padding: const EdgeInsets.fromLTRB(16, 4, 16, 20),
                            child: SmoothStateSwitcher(
                              child: SeatMap2DRenderer(
                                key: ValueKey(state.activeDeck),
                                layout: state.layout!,
                                seats: state.seats,
                                activeDeck: state.activeDeck,
                                selectedSeatIds: state.selectedSeatIds,
                                onSeatTap: (seat) {
                                  final ok = notifier.toggleSeat(seat);
                                  if (!ok) {
                                    final warning = ref
                                        .read(seatSelectionProvider)
                                        .activeSafetyWarning;
                                    if (warning != null && warning.isNotEmpty) {
                                      ShowSnackBar.warning(warning);
                                    } else {
                                      ShowSnackBar.error(
                                        seat.isSelectable
                                            ? 'Maximum ${AppConstants.maxSeatsPerBooking} seats per booking'
                                            : 'Seat ${seat.seatNumber} is currently unavailable',
                                      );
                                    }
                                  }
                                },
                              ),
                            ),
                          ),
                        ),
                      ),
                      Container(
                        padding: const EdgeInsets.fromLTRB(16, 12, 16, 20),
                        decoration: BoxDecoration(
                          color: Theme.of(context).colorScheme.surface,
                          border: Border(
                            top: BorderSide(color: Theme.of(context).colorScheme.outline),
                          ),
                        ),
                        child: Row(
                          children: [
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    selectedSeats.isEmpty
                                        ? 'No seats selected'
                                        : 'Seats: ${selectedSeats.map((s) => s.seatNumber).join(", ")}',
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: const TextStyle(fontWeight: FontWeight.w600),
                                  ),
                                  const SizedBox(height: 2),
                                  Row(
                                    children: [
                                      Text(
                                        AppFormatters.currency(totalFare),
                                        style: const TextStyle(
                                          fontSize: 20,
                                          fontWeight: FontWeight.w800,
                                          color: AppColors.accentRed,
                                        ),
                                      ),
                                      if (selectedSeats.isNotEmpty) ...[
                                        const SizedBox(width: 6),
                                        InkWell(
                                          onTap: () => showModalBottomSheet<void>(
                                            context: context,
                                            showDragHandle: true,
                                            builder: (_) => SeatFareBreakdownSheet(
                                              selectedSeats: selectedSeats,
                                            ),
                                          ),
                                          borderRadius: BorderRadius.circular(999),
                                          child: Container(
                                            padding: const EdgeInsets.symmetric(
                                              horizontal: 8,
                                              vertical: 3,
                                            ),
                                            decoration: BoxDecoration(
                                              color: AppColors.accentRed.withValues(alpha: 0.1),
                                              borderRadius: BorderRadius.circular(999),
                                            ),
                                            child: const Row(
                                              mainAxisSize: MainAxisSize.min,
                                              children: [
                                                Icon(
                                                  Icons.info_outline_rounded,
                                                  size: 13,
                                                  color: AppColors.accentRed,
                                                ),
                                                SizedBox(width: 3),
                                                Text(
                                                  'Why?',
                                                  style: TextStyle(
                                                    fontSize: 11,
                                                    fontWeight: FontWeight.w700,
                                                    color: AppColors.accentRed,
                                                  ),
                                                ),
                                              ],
                                            ),
                                          ),
                                        ),
                                      ],
                                    ],
                                  ),
                                ],
                              ),
                            ),
                            Expanded(
                              child: AppButton(
                                label: 'Continue',
                                isLoading: state.isReserving,
                                onPressed: selectedSeats.isEmpty ? null : _proceed,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
      ),
    );
  }
}
