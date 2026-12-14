import 'package:flutter/material.dart';
import 'package:lottie/lottie.dart';
import '../../../../core/extensions/datetime_extension.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/utils/formatters.dart';
import '../../../../core/widgets/coach_illustration.dart';
import '../../models/bus_schedule_model.dart';

class BusHeroShowcaseCard extends StatelessWidget {
  const BusHeroShowcaseCard({super.key, required this.schedule});

  final BusScheduleModel schedule;

  String _formatCategory(String raw) => raw.replaceAll('_', ' ');

  String _formatAxle(String raw) => raw.replaceAll('_', ' ');

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final lowSeats = schedule.availableSeats > 0 && schedule.availableSeats <= 6;

    return Container(
      padding: const EdgeInsets.fromLTRB(18, 18, 18, 18),
      decoration: BoxDecoration(
        color: scheme.surface,
        borderRadius: BorderRadius.circular(24),
        border: Border.all(color: scheme.outline),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Wrap(
                  spacing: 8,
                  runSpacing: 6,
                  children: [
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                      decoration: BoxDecoration(
                        color: AppColors.accentRed,
                        borderRadius: BorderRadius.circular(8),
                      ),
                      child: Text(
                        _formatCategory(schedule.category),
                        style: const TextStyle(
                          color: Colors.white,
                          fontSize: 10.5,
                          fontWeight: FontWeight.w800,
                          letterSpacing: 0.7,
                        ),
                      ),
                    ),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 5),
                      decoration: BoxDecoration(
                        color: scheme.onSurface.withValues(alpha: 0.08),
                        borderRadius: BorderRadius.circular(8),
                      ),
                      child: Text(
                        schedule.isAc ? 'AC COACH' : 'NON-AC',
                        style: TextStyle(
                          color: scheme.onSurface,
                          fontSize: 10.5,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 8),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 5),
                decoration: BoxDecoration(
                  color: AppColors.success.withValues(alpha: 0.14),
                  borderRadius: BorderRadius.circular(8),
                  border: Border.all(color: AppColors.success.withValues(alpha: 0.35)),
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const Icon(Icons.star_rounded, size: 14, color: AppColors.success),
                    const SizedBox(width: 4),
                    Text(
                      schedule.rating.toStringAsFixed(1),
                      style: const TextStyle(
                        color: AppColors.success,
                        fontSize: 12,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          LayoutBuilder(
            builder: (context, constraints) {
              final screenHeight = MediaQuery.sizeOf(context).height;
              final isCompact = constraints.maxWidth < 300 || screenHeight < 680;
              final mediaHeight = isCompact
                  ? (constraints.maxWidth * 0.56).clamp(150.0, 200.0)
                  : 245.0;
              final fallbackCoach = Center(
                child: CoachIllustration(
                  height: (mediaHeight * 0.72).clamp(115.0, 175.0),
                ),
              );

              return SizedBox(
                width: constraints.maxWidth,
                height: mediaHeight,
                child: ClipRect(
                  child: Transform.scale(
                    scale: isCompact ? 1.0 : 1.15,
                    child: Center(
                      child: FittedBox(
                        fit: BoxFit.contain,
                        child: SizedBox(
                          width: constraints.maxWidth,
                          height: mediaHeight,
                          child: Lottie.asset(
                            'assets/animations/bus.json',
                            fit: BoxFit.contain,
                            repeat: true,
                            frameBuilder: (context, child, composition) {
                              if (composition == null) return fallbackCoach;
                              return child;
                            },
                            errorBuilder: (_, __, ___) => fallbackCoach,
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
              );
            },
          ),
          const SizedBox(height: 14),
          Text(
            schedule.busName,
            style: TextStyle(
              color: scheme.onSurface,
              fontSize: 19,
              fontWeight: FontWeight.w800,
              height: 1.2,
            ),
          ),
          if (schedule.busModel != null && schedule.busModel!.isNotEmpty) ...[
            const SizedBox(height: 3),
            Text(
              schedule.busModel!,
              style: TextStyle(
                color: scheme.onSurfaceVariant,
                fontSize: 13,
                fontWeight: FontWeight.w600,
              ),
            ),
          ],
          const SizedBox(height: 8),
          Wrap(
            spacing: 8,
            runSpacing: 6,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
                decoration: BoxDecoration(
                  color: scheme.onSurface.withValues(alpha: 0.07),
                  borderRadius: BorderRadius.circular(8),
                ),
                child: Text(
                  schedule.busNumber,
                  style: TextStyle(
                    color: scheme.onSurface,
                    fontSize: 11.5,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
              if (schedule.serviceNumber != null &&
                  schedule.serviceNumber!.isNotEmpty)
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
                  decoration: BoxDecoration(
                    color: AppColors.accentRed.withValues(alpha: 0.1),
                    borderRadius: BorderRadius.circular(8),
                  ),
                  child: Text(
                    'Svc: ${schedule.serviceNumber!}',
                    style: const TextStyle(
                      color: AppColors.accentRed,
                      fontSize: 11.5,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ),
              Text(
                '${_formatAxle(schedule.axleType)}${schedule.seatLayoutName != null && schedule.seatLayoutName!.isNotEmpty ? " • ${schedule.seatLayoutName}" : ""}',
                style: TextStyle(
                  color: scheme.onSurfaceVariant,
                  fontSize: 12,
                  fontWeight: FontWeight.w500,
                ),
              ),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
                decoration: BoxDecoration(
                  color: (lowSeats ? AppColors.warning : AppColors.success)
                      .withValues(alpha: 0.14),
                  borderRadius: BorderRadius.circular(20),
                ),
                child: Text(
                  '${schedule.availableSeats} / ${schedule.totalSeats} seats left',
                  style: TextStyle(
                    color: lowSeats ? AppColors.warning : AppColors.success,
                    fontSize: 11.5,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
            ],
          ),
          if (schedule.description != null && schedule.description!.isNotEmpty) ...[
            const SizedBox(height: 10),
            Container(
              width: double.infinity,
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 9),
              decoration: BoxDecoration(
                color: scheme.onSurface.withValues(alpha: 0.04),
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: scheme.outline.withValues(alpha: 0.6)),
              ),
              child: Text(
                schedule.description!,
                style: TextStyle(
                  color: scheme.onSurfaceVariant,
                  fontSize: 12.5,
                  height: 1.35,
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }
}

class BusScheduleTimelineCard extends StatelessWidget {
  const BusScheduleTimelineCard({super.key, required this.schedule});

  final BusScheduleModel schedule;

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
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'DEPARTURE',
                  style: TextStyle(
                    color: scheme.onSurfaceVariant,
                    fontSize: 10,
                    fontWeight: FontWeight.w700,
                    letterSpacing: 1.0,
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  schedule.departureTime.formattedTime,
                  style: TextStyle(
                    color: scheme.onSurface,
                    fontSize: 18,
                    fontWeight: FontWeight.w800,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  schedule.originCityName,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    color: AppColors.accentRed,
                    fontSize: 13,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                Text(
                  schedule.departureTime.formattedDayDate,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(color: scheme.onSurfaceVariant, fontSize: 11.5),
                ),
              ],
            ),
          ),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 10),
            child: Column(
              children: [
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                  decoration: BoxDecoration(
                    color: AppColors.accentRed.withValues(alpha: 0.1),
                    borderRadius: BorderRadius.circular(20),
                  ),
                  child: Text(
                    AppFormatters.duration(schedule.durationMinutes),
                    style: const TextStyle(
                      color: AppColors.accentRed,
                      fontSize: 11,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ),
                const SizedBox(height: 6),
                Row(
                  children: [
                    Container(
                      width: 6,
                      height: 6,
                      decoration: const BoxDecoration(
                        shape: BoxShape.circle,
                        color: AppColors.accentRed,
                      ),
                    ),
                    Container(width: 44, height: 1.5, color: scheme.outlineVariant),
                    const Icon(Icons.directions_bus_filled_rounded,
                        size: 16, color: AppColors.accentRed),
                  ],
                ),
              ],
            ),
          ),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                Text(
                  'ARRIVAL',
                  style: TextStyle(
                    color: scheme.onSurfaceVariant,
                    fontSize: 10,
                    fontWeight: FontWeight.w700,
                    letterSpacing: 1.0,
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  schedule.arrivalTime.formattedTime,
                  style: TextStyle(
                    color: scheme.onSurface,
                    fontSize: 18,
                    fontWeight: FontWeight.w800,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  schedule.destinationCityName,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    color: scheme.onSurface,
                    fontSize: 13,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                Text(
                  schedule.arrivalTime.formattedDayDate,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(color: scheme.onSurfaceVariant, fontSize: 11.5),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class BusAmenitiesSection extends StatelessWidget {
  const BusAmenitiesSection({super.key, required this.amenities});

  final List<String> amenities;

  IconData _iconFor(String label) {
    final lower = label.toLowerCase();
    if (lower.contains('wifi') || lower.contains('wi-fi')) return Icons.wifi_rounded;
    if (lower.contains('charg') || lower.contains('usb') || lower.contains('power')) {
      return Icons.bolt_rounded;
    }
    if (lower.contains('water') || lower.contains('bottle')) return Icons.water_drop_outlined;
    if (lower.contains('gps') || lower.contains('track')) return Icons.gps_fixed_rounded;
    if (lower.contains('blanket') || lower.contains('pillow')) return Icons.bed_outlined;
    if (lower.contains('cctv')) return Icons.videocam_outlined;
    if (lower.contains('ac')) return Icons.ac_unit_rounded;
    return Icons.check_circle_outline_rounded;
  }

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final items = amenities.isEmpty
        ? const ['AC Cabin', 'Charging Port', 'Water Bottle', 'Live GPS']
        : amenities;

    return Wrap(
      spacing: 8,
      runSpacing: 8,
      children: items
          .map(
            (a) => Container(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
              decoration: BoxDecoration(
                color: scheme.surface,
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: scheme.outline),
              ),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Icon(_iconFor(a), size: 16, color: AppColors.accentRed),
                  const SizedBox(width: 6),
                  Text(
                    a,
                    style: TextStyle(
                      color: scheme.onSurface,
                      fontSize: 12.5,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ],
              ),
            ),
          )
          .toList(),
    );
  }
}

class BusPointsCard extends StatelessWidget {
  const BusPointsCard({
    super.key,
    required this.points,
    required this.baseTime,
    required this.dotColor,
    required this.emptyText,
  });

  final List<Map<String, dynamic>> points;
  final DateTime baseTime;
  final Color dotColor;
  final String emptyText;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;

    if (points.isEmpty) {
      return Container(
        width: double.infinity,
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
          color: scheme.surface,
          borderRadius: BorderRadius.circular(18),
          border: Border.all(color: scheme.outline),
        ),
        child: Text(emptyText, style: TextStyle(color: scheme.onSurfaceVariant, fontSize: 13)),
      );
    }

    return Container(
      decoration: BoxDecoration(
        color: scheme.surface,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: scheme.outline),
      ),
      child: Column(
        children: [
          for (var i = 0; i < points.length; i++) ...[
            if (i > 0) Divider(height: 1, indent: 46, color: scheme.outline),
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Container(
                    margin: const EdgeInsets.only(top: 4),
                    width: 10,
                    height: 10,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      color: dotColor,
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          points[i]['name']?.toString() ?? '',
                          style: TextStyle(
                            color: scheme.onSurface,
                            fontSize: 14,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                        if ((points[i]['address']?.toString() ?? '').isNotEmpty) ...[
                          const SizedBox(height: 2),
                          Text(
                            points[i]['address']?.toString() ?? '',
                            style: TextStyle(
                              color: scheme.onSurfaceVariant,
                              fontSize: 12,
                            ),
                          ),
                        ],
                      ],
                    ),
                  ),
                  if (points[i]['offsetMinutes'] is num) ...[
                    const SizedBox(width: 8),
                    Text(
                      baseTime
                          .add(Duration(minutes: (points[i]['offsetMinutes'] as num).toInt()))
                          .formattedTime,
                      style: TextStyle(
                        color: dotColor,
                        fontSize: 12.5,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ],
                ],
              ),
            ),
          ],
        ],
      ),
    );
  }
}
