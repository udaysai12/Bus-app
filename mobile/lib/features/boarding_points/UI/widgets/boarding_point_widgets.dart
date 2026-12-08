import 'package:flutter/material.dart';
import '../../../../core/extensions/datetime_extension.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/motion_widgets.dart';
import '../../models/route_point_model.dart';

class SelectedPointsBanner extends StatelessWidget {
  const SelectedPointsBanner({
    super.key,
    required this.boarding,
    required this.dropping,
    required this.activeTab,
    required this.onTapTab,
  });

  final RoutePointModel? boarding;
  final RoutePointModel? dropping;
  final int activeTab;
  final ValueChanged<int> onTapTab;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;

    return Container(
      margin: const EdgeInsets.fromLTRB(16, 12, 16, 0),
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
      decoration: BoxDecoration(
        color: scheme.surface,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: scheme.outline),
      ),
      child: Row(
        children: [
          Expanded(
            child: _BannerSlot(
              label: 'BOARDING',
              value: boarding?.name ?? 'Select point',
              time: boarding?.time.formattedTime,
              dotColor: AppColors.accentRed,
              active: activeTab == 0,
              onTap: () => onTapTab(0),
            ),
          ),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 8),
            child: Icon(
              Icons.arrow_forward_rounded,
              size: 16,
              color: scheme.onSurfaceVariant,
            ),
          ),
          Expanded(
            child: _BannerSlot(
              label: 'DROPPING',
              value: dropping?.name ?? 'Select point',
              time: dropping?.time.formattedTime,
              dotColor: AppColors.success,
              active: activeTab == 1,
              alignEnd: true,
              onTap: () => onTapTab(1),
            ),
          ),
        ],
      ),
    );
  }
}

class _BannerSlot extends StatelessWidget {
  const _BannerSlot({
    required this.label,
    required this.value,
    required this.time,
    required this.dotColor,
    required this.active,
    required this.onTap,
    this.alignEnd = false,
  });

  final String label;
  final String value;
  final String? time;
  final Color dotColor;
  final bool active;
  final bool alignEnd;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;

    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(10),
      child: Column(
        crossAxisAlignment: alignEnd ? CrossAxisAlignment.end : CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(
                width: 7,
                height: 7,
                decoration: BoxDecoration(shape: BoxShape.circle, color: dotColor),
              ),
              const SizedBox(width: 5),
              Text(
                label,
                style: TextStyle(
                  color: active ? dotColor : scheme.onSurfaceVariant,
                  fontSize: 10,
                  fontWeight: FontWeight.w800,
                  letterSpacing: 0.8,
                ),
              ),
            ],
          ),
          const SizedBox(height: 3),
          Text(
            value,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(
              color: scheme.onSurface,
              fontSize: 13,
              fontWeight: FontWeight.w700,
            ),
          ),
          if (time != null)
            Text(
              time!,
              style: TextStyle(
                color: dotColor,
                fontSize: 11.5,
                fontWeight: FontWeight.w600,
              ),
            ),
        ],
      ),
    );
  }
}

class BoardingSegmentedTabs extends StatelessWidget {
  const BoardingSegmentedTabs({
    super.key,
    required this.activeIndex,
    required this.hasBoarding,
    required this.hasDropping,
    required this.onSelect,
  });

  final int activeIndex;
  final bool hasBoarding;
  final bool hasDropping;
  final ValueChanged<int> onSelect;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final items = [
      ('Boarding Point', hasBoarding),
      ('Dropping Point', hasDropping),
    ];

    return Container(
      margin: const EdgeInsets.fromLTRB(16, 12, 16, 0),
      padding: const EdgeInsets.all(4),
      decoration: BoxDecoration(
        color: scheme.surface,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: scheme.outline),
      ),
      child: Row(
        children: List.generate(items.length, (idx) {
          final active = activeIndex == idx;
          final (label, done) = items[idx];
          return Expanded(
            child: GestureDetector(
              onTap: () => onSelect(idx),
              child: AnimatedContainer(
                duration: const Duration(milliseconds: 220),
                curve: Curves.easeOutCubic,
                padding: const EdgeInsets.symmetric(vertical: 10, horizontal: 8),
                decoration: BoxDecoration(
                  color: active ? AppColors.primaryCharcoal : Colors.transparent,
                  borderRadius: BorderRadius.circular(14),
                ),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    if (done) ...[
                      Icon(
                        Icons.check_circle_rounded,
                        size: 14,
                        color: active ? const Color(0xFF7BE8B0) : AppColors.success,
                      ),
                      const SizedBox(width: 6),
                    ],
                    Flexible(
                      child: Text(
                        label,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(
                          fontSize: 13,
                          fontWeight: FontWeight.w600,
                          color: active ? Colors.white : scheme.onSurfaceVariant,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          );
        }),
      ),
    );
  }
}

class RoutePointCard extends StatelessWidget {
  const RoutePointCard({
    super.key,
    required this.point,
    required this.selected,
    required this.isBoarding,
    required this.onTap,
  });

  final RoutePointModel point;
  final bool selected;
  final bool isBoarding;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final accent = isBoarding ? AppColors.accentRed : AppColors.success;

    return TactileTapScale(
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 200),
        curve: Curves.easeOutCubic,
        decoration: BoxDecoration(
          color: selected ? accent.withValues(alpha: 0.06) : scheme.surface,
          borderRadius: BorderRadius.circular(18),
          border: Border.all(
            color: selected ? accent : scheme.outline,
            width: selected ? 1.7 : 1,
          ),
        ),
        child: Material(
          color: Colors.transparent,
          child: InkWell(
            onTap: onTap,
            borderRadius: BorderRadius.circular(18),
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
                    decoration: BoxDecoration(
                      color: accent.withValues(alpha: 0.11),
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: Column(
                      children: [
                        Text(
                          point.time.formattedTime,
                          style: TextStyle(
                            color: accent,
                            fontSize: 13,
                            fontWeight: FontWeight.w800,
                          ),
                        ),
                        Text(
                          point.time.formattedDayDate,
                          style: TextStyle(
                            color: scheme.onSurfaceVariant,
                            fontSize: 10,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          point.name,
                          style: TextStyle(
                            color: scheme.onSurface,
                            fontSize: 15,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                        if (point.address.isNotEmpty) ...[
                          const SizedBox(height: 3),
                          Text(
                            point.address,
                            style: TextStyle(
                              color: scheme.onSurfaceVariant,
                              fontSize: 12.5,
                              height: 1.35,
                            ),
                          ),
                        ],
                        if ((point.landmark?.isNotEmpty ?? false) ||
                            point.reportingTime != null) ...[
                          const SizedBox(height: 8),
                          Wrap(
                            spacing: 6,
                            runSpacing: 6,
                            children: [
                              if (point.landmark != null && point.landmark!.isNotEmpty)
                                _PointChip(
                                  icon: Icons.near_me_outlined,
                                  text: point.landmark!,
                                  color: scheme.onSurfaceVariant,
                                ),
                              if (point.reportingTime != null)
                                _PointChip(
                                  icon: Icons.schedule_rounded,
                                  text: 'Report by ${point.reportingTime!.formattedTime}',
                                  color: AppColors.warning,
                                ),
                            ],
                          ),
                        ],
                      ],
                    ),
                  ),
                  const SizedBox(width: 10),
                  Padding(
                    padding: const EdgeInsets.only(top: 4),
                    child: AnimatedContainer(
                      duration: const Duration(milliseconds: 180),
                      width: 22,
                      height: 22,
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        color: selected ? accent : Colors.transparent,
                        border: Border.all(
                          color: selected ? accent : scheme.outlineVariant,
                          width: 2,
                        ),
                      ),
                      child: selected
                          ? const Icon(Icons.check_rounded, size: 14, color: Colors.white)
                          : null,
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _PointChip extends StatelessWidget {
  const _PointChip({
    required this.icon,
    required this.text,
    required this.color,
  });

  final IconData icon;
  final String text;
  final Color color;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.1),
        borderRadius: BorderRadius.circular(8),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 12, color: color),
          const SizedBox(width: 4),
          Flexible(
            child: Text(
              text,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                color: color,
                fontSize: 11,
                fontWeight: FontWeight.w600,
              ),
            ),
          ),
        ],
      ),
    );
  }
}
