import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../app/routes/app_navigator.dart';
import '../../../../app/routes/route_names.dart';
import '../../../../core/extensions/datetime_extension.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/app_button.dart';
import '../../../../core/widgets/show_snack_bar.dart';
import '../../../locations/locations.dart';
import '../../../search/providers/search_provider.dart';

class SearchCardWidget extends ConsumerStatefulWidget {
  const SearchCardWidget({super.key});

  @override
  ConsumerState<SearchCardWidget> createState() => _SearchCardWidgetState();
}

class _SearchCardWidgetState extends ConsumerState<SearchCardWidget> {
  double _swapTurns = 0.0;

  Future<void> _pickCity(BuildContext context, bool isOrigin) async {
    final picked =
        await AppNavigator.push<CityModel>(context, AppRoutes.locationPicker, extra: isOrigin);
    if (picked == null) return;
    if (isOrigin) {
      ref.read(tripQueryProvider.notifier).setOrigin(picked);
    } else {
      ref.read(tripQueryProvider.notifier).setDestination(picked);
    }
  }

  Future<void> _pickDate(BuildContext context, DateTime current) async {
    final now = DateTime.now().normalize;
    final picked = await showDatePicker(
      context: context,
      initialDate: current.isBefore(now) ? now : current,
      firstDate: now,
      lastDate: now.add(const Duration(days: 90)),
    );
    if (picked != null) {
      ref.read(tripQueryProvider.notifier).setJourneyDate(picked);
    }
  }

  void _searchBuses(BuildContext context) {
    final trip = ref.read(tripQueryProvider);
    if (trip.origin == null || trip.destination == null) {
      ShowSnackBar.error('Please select departure and destination cities');
      return;
    }
    if (trip.origin!.id == trip.destination!.id) {
      ShowSnackBar.error('Departure and destination cities cannot be identical');
      return;
    }
    ref.read(tripQueryProvider.notifier).recordSearch();
    ref.read(searchResultsProvider.notifier).resetFiltersState();
    AppNavigator.push(context, AppRoutes.searchResults);
  }

  @override
  Widget build(BuildContext context) {
    final trip = ref.watch(tripQueryProvider);
    final today = DateTime.now().normalize;
    final tomorrow = today.add(const Duration(days: 1));
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final fieldBg = isDark ? AppColors.darkBackground : AppColors.background;

    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: isDark ? AppColors.darkCard : Colors.white,
        borderRadius: BorderRadius.circular(22),
        border: Border.all(color: isDark ? AppColors.darkBorder : AppColors.border),
        boxShadow: isDark
            ? null
            : const [
                BoxShadow(
                  color: Color(0x14000000),
                  blurRadius: 20,
                  offset: Offset(0, 8),
                ),
              ],
      ),
      child: Column(
        children: [
          Stack(
            alignment: Alignment.centerRight,
            children: [
              Column(
                children: [
                  _CityTile(
                    label: 'FROM',
                    city: trip.origin?.name ?? 'Select Departure City',
                    subtext: trip.origin?.state ?? 'Choose boarding hub',
                    icon: Icons.trip_origin,
                    fillColor: fieldBg,
                    onTap: () => _pickCity(context, true),
                  ),
                  const SizedBox(height: 10),
                  _CityTile(
                    label: 'TO',
                    city: trip.destination?.name ?? 'Select Destination City',
                    subtext: trip.destination?.state ?? 'Choose arrival city',
                    icon: Icons.location_on_outlined,
                    fillColor: fieldBg,
                    onTap: () => _pickCity(context, false),
                  ),
                ],
              ),
              Positioned(
                right: 10,
                child: Material(
                  color: AppColors.accentRed,
                  elevation: 3,
                  shape: const CircleBorder(),
                  child: IconButton(
                    tooltip: 'Swap cities',
                    onPressed: () {
                      setState(() => _swapTurns += 0.5);
                      ref.read(tripQueryProvider.notifier).swapCities();
                    },
                    icon: AnimatedRotation(
                      turns: _swapTurns,
                      duration: const Duration(milliseconds: 260),
                      curve: Curves.easeOutCubic,
                      child: const Icon(Icons.swap_vert, color: Colors.white, size: 20),
                    ),
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
            decoration: BoxDecoration(
              color: fieldBg,
              borderRadius: BorderRadius.circular(16),
            ),
            child: Wrap(
              alignment: WrapAlignment.spaceBetween,
              crossAxisAlignment: WrapCrossAlignment.center,
              spacing: 8,
              runSpacing: 8,
              children: [
                InkWell(
                  onTap: () => _pickDate(context, trip.journeyDate),
                  borderRadius: BorderRadius.circular(10),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      const Icon(Icons.calendar_today_outlined,
                          size: 18, color: AppColors.accentRed),
                      const SizedBox(width: 10),
                      Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'JOURNEY DATE',
                            style: Theme.of(context)
                                .textTheme
                                .bodyMedium
                                ?.copyWith(fontSize: 10.5, fontWeight: FontWeight.w600),
                          ),
                          Text(
                            trip.journeyDate.formattedDayDate,
                            style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 14.5),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
                Wrap(
                  spacing: 6,
                  children: [
                    ChoiceChip(
                      label: const Text('Today'),
                      selected: trip.journeyDate == today,
                      onSelected: (_) => ref.read(tripQueryProvider.notifier).setJourneyDate(today),
                    ),
                    ChoiceChip(
                      label: const Text('Tomorrow'),
                      selected: trip.journeyDate == tomorrow,
                      onSelected: (_) =>
                          ref.read(tripQueryProvider.notifier).setJourneyDate(tomorrow),
                    ),
                  ],
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),
          AppButton(
            label: 'Search Luxury Buses',
            icon: Icons.search_rounded,
            onPressed: () => _searchBuses(context),
          ),
        ],
      ),
    );
  }
}

class _CityTile extends StatelessWidget {
  const _CityTile({
    required this.label,
    required this.city,
    required this.subtext,
    required this.icon,
    required this.fillColor,
    required this.onTap,
  });

  final String label;
  final String city;
  final String subtext;
  final IconData icon;
  final Color fillColor;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(16),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
        decoration: BoxDecoration(
          color: fillColor,
          borderRadius: BorderRadius.circular(16),
        ),
        child: Row(
          children: [
            Icon(icon, size: 20, color: AppColors.accentRed),
            const SizedBox(width: 12),
            Expanded(
              child: Padding(
                padding: const EdgeInsets.only(right: 44),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      label,
                      style: Theme.of(context)
                          .textTheme
                          .bodyMedium
                          ?.copyWith(fontSize: 10.5, fontWeight: FontWeight.w600),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      city,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(fontSize: 15.5, fontWeight: FontWeight.w700),
                    ),
                    Text(
                      subtext,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: Theme.of(context).textTheme.bodyMedium?.copyWith(fontSize: 11.5),
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
