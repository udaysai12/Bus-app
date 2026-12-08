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
import '../widgets/seat_map_2d_renderer.dart';

class SeatSelectionScreen extends ConsumerStatefulWidget {
  const SeatSelectionScreen({super.key, required this.schedule});

  final BusScheduleModel schedule;

  @override
  ConsumerState<SeatSelectionScreen> createState() => _SeatSelectionScreenState();
}

class _SeatSelectionScreenState extends ConsumerState<SeatSelectionScreen> {
  @override
  void initState() {
    super.initState();
    Future.microtask(() {
      ref.read(seatSelectionProvider.notifier).loadSeats(widget.schedule.id);
    });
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
      ShowSnackBar.success('Seats locked for 10 minutes');
      AppNavigator.push(context, AppRoutes.boardingPoints, extra: widget.schedule);
    } else {
      ShowSnackBar.error(
        ref.read(seatSelectionProvider).errorMessage ?? 'Could not reserve selected seats',
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(seatSelectionProvider);
    final notifier = ref.read(seatSelectionProvider.notifier);
    final selectedSeats = notifier.selectedSeats;
    final totalFare = notifier.totalFare;

    return CommonScaffold(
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
                    const Padding(
                      padding: EdgeInsets.symmetric(horizontal: 16, vertical: 10),
                      child: SeatLegendBar(),
                    ),
                    Expanded(
                      child: SingleChildScrollView(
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
                                ShowSnackBar.error(
                                  'Maximum ${AppConstants.maxSeatsPerBooking} seats per booking',
                                );
                              }
                            },
                          ),
                        ),
                      ),
                    ),
                    Container(
                      padding: const EdgeInsets.fromLTRB(16, 12, 16, 20),
                      decoration: BoxDecoration(
                        color: Theme.of(context).colorScheme.surface,
                        border: Border(top: BorderSide(color: Theme.of(context).colorScheme.outline)),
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
                                Text(
                                  AppFormatters.currency(totalFare),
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
    );
  }
}
