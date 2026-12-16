import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../app/routes/app_navigator.dart';
import '../../../../app/routes/route_names.dart';
import '../../../../core/di/injection_container.dart';
import '../../../../core/extensions/datetime_extension.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/common_app_bar.dart';
import '../../../../core/widgets/common_scaffold.dart';
import '../../../../core/widgets/motion_widgets.dart';
import '../../../../core/widgets/show_snack_bar.dart';
import '../../../../core/widgets/state_views.dart';
import '../../../locations/locations.dart';
import '../../providers/search_provider.dart';
import '../../repository/search_repository.dart';
import '../widgets/bus_card_widget.dart';
import '../widgets/filter_sheet_widget.dart';

class SearchResultsScreen extends ConsumerStatefulWidget {
  const SearchResultsScreen({super.key});

  @override
  ConsumerState<SearchResultsScreen> createState() => _SearchResultsScreenState();
}

class _SearchResultsScreenState extends ConsumerState<SearchResultsScreen> {
  @override
  void initState() {
    super.initState();
    Future.microtask(() => ref.read(searchResultsProvider.notifier).search());
  }

  Future<void> _openReturnOptions(TripQueryState trip) async {
    if (trip.origin == null || trip.destination == null) return;
    try {
      final options = await sl<SearchRepository>().getReturnOptions(
        originCityId: trip.origin!.id,
        destinationCityId: trip.destination!.id,
        returnDate: trip.returnDate?.toIso8601String().split('T').first,
      );
      if (!mounted) return;
      if (options.isEmpty) {
        ShowSnackBar.info('No return buses found for the chosen return date.');
        return;
      }
      await showModalBottomSheet<void>(
        context: context,
        showDragHandle: true,
        builder: (ctx) => ListView(
          shrinkWrap: true,
          padding: const EdgeInsets.fromLTRB(16, 4, 16, 20),
          children: [
            Text(
              'Return Coaches (${trip.destination!.name} → ${trip.origin!.name})',
              style: Theme.of(ctx).textTheme.titleMedium,
            ),
            const SizedBox(height: 10),
            ...options.map(
              (s) => Padding(
                padding: const EdgeInsets.only(bottom: 10),
                child: BusCardWidget(
                  schedule: s,
                  onTap: () {
                    Navigator.pop(ctx);
                    AppNavigator.push(context, AppRoutes.busDetails, extra: s);
                  },
                ),
              ),
            ),
          ],
        ),
      );
    } catch (e) {
      ShowSnackBar.error(e.toString());
    }
  }

  Future<void> _openFilters() async {
    final current = ref.read(searchResultsProvider).filters;
    final updated = await showModalBottomSheet<BusFilterState>(
      context: context,
      isScrollControlled: true,
      builder: (_) => FilterSheetWidget(initial: current),
    );
    if (updated != null) {
      ref.read(searchResultsProvider.notifier).applyFilters(updated);
    }
  }

  @override
  Widget build(BuildContext context) {
    final trip = ref.watch(tripQueryProvider);
    final results = ref.watch(searchResultsProvider);

    const sortOptions = [
      ('recommended', 'Recommended'),
      ('price_asc', 'Cheapest'),
      ('duration_asc', 'Fastest'),
      ('rating_desc', 'Top Rated'),
      ('departure_asc', 'Earliest'),
    ];

    return CommonScaffold(
      appBar: CommonAppBar(
        title: '${trip.origin?.name ?? "Origin"} → ${trip.destination?.name ?? "Destination"}',
        subtitle: trip.journeyDate.formattedDayDate,
        actions: [
          IconButton(
            tooltip: 'Filter coaches',
            onPressed: _openFilters,
            icon: const Icon(Icons.tune_rounded),
          ),
        ],
      ),
      body: Column(
        children: [
          if (trip.returnDate != null)
            Container(
              width: double.infinity,
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
              color: AppColors.accentRed.withValues(alpha: 0.08),
              child: Row(
                children: [
                  const Icon(Icons.swap_horiz_rounded, size: 18, color: AppColors.accentRed),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      'Round-Trip: Return ${trip.returnDate!.formattedDayDate}',
                      style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700),
                    ),
                  ),
                  TextButton(
                    onPressed: () => _openReturnOptions(trip),
                    child: const Text('Return Buses'),
                  ),
                ],
              ),
            ),
          Container(
            height: 52,
            padding: const EdgeInsets.symmetric(vertical: 8),
            child: ListView.separated(
              padding: const EdgeInsets.symmetric(horizontal: 16),
              scrollDirection: Axis.horizontal,
              itemCount: sortOptions.length,
              separatorBuilder: (_, __) => const SizedBox(width: 8),
              itemBuilder: (context, idx) {
                final (key, label) = sortOptions[idx];
                final active = results.filters.sortBy == key;
                return ChoiceChip(
                  label: Text(label),
                  selected: active,
                  selectedColor: AppColors.primaryCharcoal,
                  labelStyle: TextStyle(color: active ? Colors.white : null, fontSize: 12.5),
                  onSelected: (_) => ref.read(searchResultsProvider.notifier).updateSort(key),
                );
              },
            ),
          ),
          Expanded(
            child: SmoothStateSwitcher(
              child: results.isLoading
                  ? const LoadingSkeletonList(key: ValueKey('search_loading'))
                  : results.errorMessage != null
                      ? ErrorStateView(
                          key: const ValueKey('search_error'),
                          message: results.errorMessage!,
                          onRetry: () => ref.read(searchResultsProvider.notifier).search(),
                        )
                      : results.buses.isEmpty
                          ? EmptyStateView(
                              key: const ValueKey('search_empty'),
                              icon: Icons.directions_bus_outlined,
                              title: 'No buses found for this filter',
                              subtitle: 'Try clearing filters or selecting another travel date.',
                              actionLabel: 'Reset Filters',
                              onAction: () => ref.read(searchResultsProvider.notifier).resetFilters(),
                            )
                          : RefreshIndicator(
                              key: const ValueKey('search_list'),
                              onRefresh: () => ref.read(searchResultsProvider.notifier).search(),
                              child: ListView.separated(
                                padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
                                itemCount: results.buses.length,
                                separatorBuilder: (_, __) => const SizedBox(height: 12),
                                itemBuilder: (context, index) {
                                  final schedule = results.buses[index];
                                  return AnimatedStaggerItem(
                                    index: index,
                                    child: BusCardWidget(
                                      schedule: schedule,
                                      onTap: () => AppNavigator.push(
                                        context,
                                        AppRoutes.busDetails,
                                        extra: schedule,
                                      ),
                                    ),
                                  );
                                },
                              ),
                            ),
            ),
          ),
        ],
      ),
    );
  }
}
