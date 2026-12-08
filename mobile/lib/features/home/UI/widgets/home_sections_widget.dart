import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:lottie/lottie.dart';
import '../../../../app/routes/app_navigator.dart';
import '../../../../app/routes/route_names.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/utils/formatters.dart';
import '../../../../core/widgets/coach_illustration.dart';
import '../../../../core/widgets/motion_widgets.dart';
import '../../../locations/locations.dart';
import '../../../search/providers/search_provider.dart';

class HomeSectionsWidget extends ConsumerWidget {
  const HomeSectionsWidget({super.key});

  void _openCoachClass(
    BuildContext context,
    WidgetRef ref,
    BusFilterState filters,
  ) {
    final trip = ref.read(tripQueryProvider);
    if ((trip.origin == null ||
            trip.destination == null ||
            trip.origin!.id == trip.destination!.id) &&
        trip.popularRoutes.isNotEmpty) {
      final firstRoute = trip.popularRoutes.first;
      ref.read(tripQueryProvider.notifier).setOrigin(firstRoute.originCity);
      ref.read(tripQueryProvider.notifier).setDestination(firstRoute.destinationCity);
    }
    ref.read(searchResultsProvider.notifier).presetFilters(filters);
    AppNavigator.push(context, AppRoutes.searchResults);
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final trip = ref.watch(tripQueryProvider);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (trip.recentSearches.isNotEmpty) ...[
          Text('Recent Searches', style: Theme.of(context).textTheme.titleMedium),
          const SizedBox(height: 10),
          SizedBox(
            height: 76,
            child: ListView.separated(
              scrollDirection: Axis.horizontal,
              itemCount: trip.recentSearches.length,
              separatorBuilder: (_, __) => const SizedBox(width: 10),
              itemBuilder: (context, index) {
                final item = trip.recentSearches[index];
                return TactileTapScale(
                  child: InkWell(
                    onTap: () {
                      final cities = trip.popularCities;
                      final o = cities.where((c) => c.id == item['originCityId']).firstOrNull;
                      final d = cities.where((c) => c.id == item['destinationCityId']).firstOrNull;
                      if (o != null) ref.read(tripQueryProvider.notifier).setOrigin(o);
                      if (d != null) ref.read(tripQueryProvider.notifier).setDestination(d);
                      ref.read(searchResultsProvider.notifier).resetFiltersState();
                      AppNavigator.push(context, AppRoutes.searchResults);
                    },
                    borderRadius: BorderRadius.circular(16),
                    child: Container(
                      width: 200,
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        color: Theme.of(context).colorScheme.surface,
                        borderRadius: BorderRadius.circular(16),
                        border: Border.all(color: Theme.of(context).colorScheme.outline),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          Text(
                            '${item['originName']} → ${item['destinationName']}',
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13.5),
                          ),
                          const SizedBox(height: 4),
                          Text(
                            'Date: ${item['date'] ?? ''}',
                            style: Theme.of(context).textTheme.bodyMedium?.copyWith(fontSize: 12),
                          ),
                        ],
                      ),
                    ),
                  ),
                );
              },
            ),
          ),
          const SizedBox(height: 20),
        ],
        TactileTapScale(
          child: Material(
            color: AppColors.primaryCharcoal,
            borderRadius: BorderRadius.circular(20),
            child: InkWell(
              onTap: () => AppNavigator.push(context, AppRoutes.offers),
              borderRadius: BorderRadius.circular(20),
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Row(
                  children: [
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                            decoration: BoxDecoration(
                              color: AppColors.accentRed,
                              borderRadius: BorderRadius.circular(6),
                            ),
                            child: const Text(
                              'FIRST RIDE OFFER',
                              style: TextStyle(
                                color: Colors.white,
                                fontSize: 10,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                          ),
                          const SizedBox(height: 8),
                          const Text(
                            'Flat ₹200 Off',
                            style: TextStyle(
                              color: Colors.white,
                              fontSize: 20,
                              fontWeight: FontWeight.w800,
                            ),
                          ),
                          const SizedBox(height: 4),
                          const Text(
                            'Code: LSDWELCOME on AC Sleeper coaches',
                            style: TextStyle(color: AppColors.silverGrey, fontSize: 12),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(width: 8),
                    SizedBox(
                      width: 138,
                      height: 102,
                      child: ClipRect(
                        child: Transform.scale(
                          scale: 1.15,
                          child: Lottie.asset(
                            'assets/animations/bus_motion.json',
                            fit: BoxFit.contain,
                            repeat: true,
                            errorBuilder: (_, __, ___) => const CoachIllustration(height: 92),
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
        const SizedBox(height: 22),
        Text('Signature Coach Classes', style: Theme.of(context).textTheme.titleMedium),
        const SizedBox(height: 10),
        Row(
          children: [
            Expanded(
              child: _FleetClassCard(
                badge: 'AC SLEEPER',
                title: 'Imperial 2+1',
                subtitle: 'Upper & lower plush berths',
                icon: Icons.airline_seat_flat_rounded,
                onTap: () => _openCoachClass(
                  context,
                  ref,
                  const BusFilterState(
                    isAc: true,
                    sleeper: true,
                    category: 'AC_SLEEPER',
                  ),
                ),
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: _FleetClassCard(
                badge: 'MULTI-AXLE',
                title: 'Volvo 9600',
                subtitle: 'Executive recliner seats',
                icon: Icons.directions_bus_filled_rounded,
                onTap: () => _openCoachClass(
                  context,
                  ref,
                  const BusFilterState(
                    isAc: true,
                    category: 'VOLVO_MULTI_AXLE',
                  ),
                ),
              ),
            ),
          ],
        ),
        const SizedBox(height: 22),
        Text('Popular Corridors', style: Theme.of(context).textTheme.titleMedium),
        const SizedBox(height: 10),
        if (trip.popularRoutes.isEmpty)
          Text(
            'Pull down to refresh live routes.',
            style: Theme.of(context).textTheme.bodyMedium,
          )
        else
          ...trip.popularRoutes.take(5).indexed.map(
                (entry) => AnimatedStaggerItem(
                  index: entry.$1,
                  child: TactileTapScale(
                    child: Card(
                      margin: const EdgeInsets.only(bottom: 10),
                      child: ListTile(
                        leading: CircleAvatar(
                          backgroundColor: AppColors.accentRed.withValues(alpha: 0.12),
                          child: const Icon(Icons.directions_bus, color: AppColors.accentRed),
                        ),
                        title: Text(
                          '${entry.$2.originCity.name} → ${entry.$2.destinationCity.name}',
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(fontWeight: FontWeight.w700),
                        ),
                        subtitle: Text(
                          '${entry.$2.distanceKm} km • ${AppFormatters.duration(entry.$2.durationMinutes)}',
                        ),
                        trailing: const Icon(Icons.arrow_forward_ios_rounded, size: 15),
                        onTap: () {
                          final notifier = ref.read(tripQueryProvider.notifier);
                          notifier.setOrigin(entry.$2.originCity);
                          notifier.setDestination(entry.$2.destinationCity);
                          ref.read(searchResultsProvider.notifier).resetFiltersState();
                          AppNavigator.push(context, AppRoutes.searchResults);
                        },
                      ),
                    ),
                  ),
                ),
              ),
        const SizedBox(height: 16),
        Text('Why Choose LSD Travels?', style: Theme.of(context).textTheme.titleMedium),
        const SizedBox(height: 10),
        const Row(
          children: [
            Expanded(
              child: _PerkCard(
                icon: Icons.lock_clock_outlined,
                title: '10-Min Lock',
                subtitle: 'Live server hold',
              ),
            ),
            SizedBox(width: 10),
            Expanded(
              child: _PerkCard(
                icon: Icons.verified_outlined,
                title: 'Luxury Fleet',
                subtitle: 'Volvo & Sleeper',
              ),
            ),
            SizedBox(width: 10),
            Expanded(
              child: _PerkCard(
                icon: Icons.support_agent_outlined,
                title: '24x7 Support',
                subtitle: 'Instant refunds',
              ),
            ),
          ],
        ),
      ],
    );
  }
}

class _FleetClassCard extends StatelessWidget {
  const _FleetClassCard({
    required this.badge,
    required this.title,
    required this.subtitle,
    required this.icon,
    required this.onTap,
  });

  final String badge;
  final String title;
  final String subtitle;
  final IconData icon;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return TactileTapScale(
      child: Material(
        color: scheme.surface,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(18),
          side: BorderSide(color: scheme.outline),
        ),
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(18),
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Flexible(
                      child: Container(
                        padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 3),
                        decoration: BoxDecoration(
                          color: AppColors.accentRed.withValues(alpha: 0.12),
                          borderRadius: BorderRadius.circular(6),
                        ),
                        child: Text(
                          badge,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(
                            color: AppColors.accentRed,
                            fontSize: 9.5,
                            fontWeight: FontWeight.w800,
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(width: 6),
                    Icon(icon, size: 20, color: scheme.onSurface),
                  ],
                ),
                const SizedBox(height: 10),
                Row(
                  children: [
                    Expanded(
                      child: Text(
                        title,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 14),
                      ),
                    ),
                    Icon(
                      Icons.arrow_forward_ios_rounded,
                      size: 12,
                      color: scheme.onSurfaceVariant,
                    ),
                  ],
                ),
                const SizedBox(height: 2),
                Text(
                  subtitle,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: Theme.of(context).textTheme.bodyMedium?.copyWith(fontSize: 11.5),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _PerkCard extends StatelessWidget {
  const _PerkCard({
    required this.icon,
    required this.title,
    required this.subtitle,
  });

  final IconData icon;
  final String title;
  final String subtitle;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: Theme.of(context).colorScheme.surface,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: Theme.of(context).colorScheme.outline),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon, color: AppColors.accentRed, size: 22),
          const SizedBox(height: 8),
          Text(
            title,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 12.5),
          ),
          const SizedBox(height: 2),
          Text(
            subtitle,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: Theme.of(context).textTheme.bodyMedium?.copyWith(fontSize: 11),
          ),
        ],
      ),
    );
  }
}
