import 'package:flutter/material.dart';
import '../../../../app/routes/app_navigator.dart';
import '../../../../app/routes/route_names.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/utils/formatters.dart';
import '../../../../core/widgets/app_button.dart';
import '../../../../core/widgets/common_app_bar.dart';
import '../../../../core/widgets/common_scaffold.dart';
import '../../../../core/widgets/motion_widgets.dart';
import '../../models/bus_schedule_model.dart';
import '../widgets/bus_details_widgets.dart';
import '../widgets/bus_reliability_badge.dart';

class BusDetailsScreen extends StatelessWidget {
  const BusDetailsScreen({super.key, required this.schedule});

  final BusScheduleModel schedule;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;

    return CommonScaffold(
      appBar: CommonAppBar(
        title: schedule.operatorName,
        subtitle: '${schedule.originCityName} → ${schedule.destinationCityName}',
      ),
      body: Column(
        children: [
          Expanded(
            child: ListView(
              padding: const EdgeInsets.fromLTRB(16, 16, 16, 24),
              children: [
                AnimatedStaggerItem(
                  index: 0,
                  child: BusHeroShowcaseCard(schedule: schedule),
                ),
                const SizedBox(height: 12),
                AnimatedStaggerItem(
                  index: 1,
                  child: BusReliabilityBadge(busId: schedule.busId),
                ),
                const SizedBox(height: 14),
                AnimatedStaggerItem(
                  index: 1,
                  child: BusScheduleTimelineCard(schedule: schedule),
                ),
                if (schedule.photoManifest.isNotEmpty) ...[
                  const SizedBox(height: 18),
                  AnimatedStaggerItem(
                    index: 1,
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const _SectionTitle('Coach Pictures'),
                        const SizedBox(height: 10),
                        SizedBox(
                          height: 132,
                          child: ListView.separated(
                            scrollDirection: Axis.horizontal,
                            itemCount: schedule.photoManifest.length,
                            separatorBuilder: (_, __) => const SizedBox(width: 10),
                            itemBuilder: (_, idx) {
                              final item = schedule.photoManifest[idx];
                              final url = item['url']?.toString() ?? '';
                              final category = item['category']?.toString() ?? 'COACH';
                              final isActual = item['isActual'] == true;
                              return Container(
                                width: 190,
                                clipBehavior: Clip.antiAlias,
                                decoration: BoxDecoration(
                                  borderRadius: BorderRadius.circular(16),
                                  border: Border.all(color: scheme.outline),
                                  color: scheme.surface,
                                ),
                                child: Stack(
                                  fit: StackFit.expand,
                                  children: [
                                    if (url.isNotEmpty)
                                      Image.network(
                                        url,
                                        fit: BoxFit.cover,
                                        errorBuilder: (_, __, ___) => Center(
                                          child: Icon(
                                            Icons.directions_bus_rounded,
                                            color: scheme.onSurfaceVariant,
                                          ),
                                        ),
                                      ),
                                    Positioned(
                                      left: 8,
                                      bottom: 8,
                                      child: Container(
                                        padding: const EdgeInsets.symmetric(
                                          horizontal: 8,
                                          vertical: 4,
                                        ),
                                        decoration: BoxDecoration(
                                          color: Colors.black.withValues(alpha: 0.68),
                                          borderRadius: BorderRadius.circular(8),
                                        ),
                                        child: Text(
                                          isActual ? '$category • ACTUAL' : category,
                                          style: const TextStyle(
                                            color: Colors.white,
                                            fontSize: 10,
                                            fontWeight: FontWeight.w700,
                                          ),
                                        ),
                                      ),
                                    ),
                                  ],
                                ),
                              );
                            },
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
                if (schedule.routeStops.isNotEmpty) ...[
                  const SizedBox(height: 18),
                  AnimatedStaggerItem(
                    index: 2,
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const _SectionTitle('Route Timeline Stops'),
                        const SizedBox(height: 8),
                        BusPointsCard(
                          points: schedule.routeStops
                              .map((s) => <String, dynamic>{
                                    'name': (s['station'] as Map<String, dynamic>?)?['name'] ??
                                        s['landmark'] ??
                                        'Stop',
                                    'address': (s['station'] as Map<String, dynamic>?)?['address'] ??
                                        s['landmark'] ??
                                        '',
                                    'offsetMinutes': s['offsetMinutes'] ?? 0,
                                  })
                              .toList(),
                          baseTime: schedule.departureTime,
                          dotColor: scheme.onSurface,
                          emptyText: '',
                        ),
                      ],
                    ),
                  ),
                ],
                const SizedBox(height: 18),
                AnimatedStaggerItem(
                  index: 2,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const _SectionTitle('Onboard Amenities'),
                      const SizedBox(height: 10),
                      BusAmenitiesSection(amenities: schedule.amenities),
                    ],
                  ),
                ),
                const SizedBox(height: 18),
                AnimatedStaggerItem(
                  index: 3,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const _SectionTitle('Boarding Points'),
                      const SizedBox(height: 8),
                      BusPointsCard(
                        points: schedule.boardingPoints,
                        baseTime: schedule.departureTime,
                        dotColor: AppColors.accentRed,
                        emptyText: 'Boarding points will be shown during seat selection.',
                      ),
                    ],
                  ),
                ),
                if (schedule.droppingPoints.isNotEmpty) ...[
                  const SizedBox(height: 18),
                  AnimatedStaggerItem(
                    index: 4,
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const _SectionTitle('Dropping Points'),
                        const SizedBox(height: 8),
                        BusPointsCard(
                          points: schedule.droppingPoints,
                          baseTime: schedule.departureTime,
                          dotColor: AppColors.success,
                          emptyText: '',
                        ),
                      ],
                    ),
                  ),
                ],
                const SizedBox(height: 18),
                AnimatedStaggerItem(
                  index: 5,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const _SectionTitle('Cancellation Policy'),
                      const SizedBox(height: 8),
                      Container(
                        padding: const EdgeInsets.all(14),
                        decoration: BoxDecoration(
                          color: scheme.surface,
                          borderRadius: BorderRadius.circular(18),
                          border: Border.all(color: scheme.outline),
                        ),
                        child: Row(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Container(
                              padding: const EdgeInsets.all(8),
                              decoration: BoxDecoration(
                                color: AppColors.accentRed.withValues(alpha: 0.1),
                                borderRadius: BorderRadius.circular(10),
                              ),
                              child: const Icon(
                                Icons.policy_outlined,
                                size: 18,
                                color: AppColors.accentRed,
                              ),
                            ),
                            const SizedBox(width: 12),
                            Expanded(
                              child: Text(
                                schedule.cancellationPolicy ??
                                    '90% refund 24+ hrs before departure • 75% (12–24 hrs) • 50% (4–12 hrs) • No refund under 4 hrs.',
                                style: TextStyle(
                                  color: scheme.onSurfaceVariant,
                                  fontSize: 13,
                                  height: 1.4,
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                      if ((schedule.passengerPolicy != null &&
                              schedule.passengerPolicy!.isNotEmpty) ||
                          (schedule.luggagePolicy != null &&
                              schedule.luggagePolicy!.isNotEmpty)) ...[
                        const SizedBox(height: 12),
                        Container(
                          padding: const EdgeInsets.all(14),
                          decoration: BoxDecoration(
                            color: scheme.surface,
                            borderRadius: BorderRadius.circular(18),
                            border: Border.all(color: scheme.outline),
                          ),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              if (schedule.passengerPolicy != null &&
                                  schedule.passengerPolicy!.isNotEmpty)
                                Row(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Icon(
                                      Icons.badge_outlined,
                                      size: 17,
                                      color: scheme.onSurfaceVariant,
                                    ),
                                    const SizedBox(width: 10),
                                    Expanded(
                                      child: Text(
                                        schedule.passengerPolicy!,
                                        style: TextStyle(
                                          color: scheme.onSurfaceVariant,
                                          fontSize: 12.5,
                                          height: 1.35,
                                        ),
                                      ),
                                    ),
                                  ],
                                ),
                              if (schedule.passengerPolicy != null &&
                                  schedule.passengerPolicy!.isNotEmpty &&
                                  schedule.luggagePolicy != null &&
                                  schedule.luggagePolicy!.isNotEmpty)
                                const SizedBox(height: 10),
                              if (schedule.luggagePolicy != null &&
                                  schedule.luggagePolicy!.isNotEmpty)
                                Row(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Icon(
                                      Icons.luggage_outlined,
                                      size: 17,
                                      color: scheme.onSurfaceVariant,
                                    ),
                                    const SizedBox(width: 10),
                                    Expanded(
                                      child: Text(
                                        schedule.luggagePolicy!,
                                        style: TextStyle(
                                          color: scheme.onSurfaceVariant,
                                          fontSize: 12.5,
                                          height: 1.35,
                                        ),
                                      ),
                                    ),
                                  ],
                                ),
                            ],
                          ),
                        ),
                      ],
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
                          'Starts at',
                          style: TextStyle(fontSize: 12, color: scheme.onSurfaceVariant),
                        ),
                        FittedBox(
                          fit: BoxFit.scaleDown,
                          alignment: Alignment.centerLeft,
                          child: Text(
                            AppFormatters.currency(schedule.startingFare),
                            maxLines: 1,
                            style: const TextStyle(
                              fontSize: 21,
                              fontWeight: FontWeight.w800,
                              color: AppColors.accentRed,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                  Expanded(
                    child: AppButton(
                      label: 'Select Seats',
                      onPressed: () =>
                          AppNavigator.push(context, AppRoutes.seatSelection, extra: schedule),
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

class _SectionTitle extends StatelessWidget {
  const _SectionTitle(this.text);

  final String text;

  @override
  Widget build(BuildContext context) {
    return Text(
      text.toUpperCase(),
      style: TextStyle(
        color: Theme.of(context).colorScheme.onSurfaceVariant,
        fontSize: 11.5,
        fontWeight: FontWeight.w700,
        letterSpacing: 1.2,
      ),
    );
  }
}
