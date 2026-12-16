import 'package:flutter/material.dart';
import '../../../../core/di/injection_container.dart';
import '../../../../core/network/api_endpoints.dart';
import '../../../../core/network/dio_client.dart';
import '../../../../core/theme/app_colors.dart';

class BusReliabilityBadge extends StatefulWidget {
  const BusReliabilityBadge({super.key, required this.busId});

  final String busId;

  @override
  State<BusReliabilityBadge> createState() => _BusReliabilityBadgeState();
}

class _BusReliabilityBadgeState extends State<BusReliabilityBadge> {
  Map<String, dynamic>? _data;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    if (widget.busId.isEmpty) return;
    try {
      final res = await sl<DioClient>().get(
        ApiEndpoints.busReliability(widget.busId),
        cacheKey: 'reliability_${widget.busId}',
        cacheTtl: const Duration(minutes: 5),
      );
      if (mounted) {
        setState(() => _data = res['data'] as Map<String, dynamic>?);
      }
    } catch (_) {}
  }

  @override
  Widget build(BuildContext context) {
    if (_data == null) return const SizedBox.shrink();
    final score = (_data!['compositeScore'] as num?)?.toInt() ?? 0;
    final grade = _data!['grade']?.toString() ?? 'A';
    final metrics = _data!['metrics'] as Map<String, dynamic>? ?? const {};
    final onTimePct = (metrics['onTimePct'] as num?)?.toInt() ?? 0;
    final avgRating = (metrics['avgRating'] as num?)?.toDouble() ?? 0;
    final scheme = Theme.of(context).colorScheme;

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
      decoration: BoxDecoration(
        color: scheme.surface,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: AppColors.success.withValues(alpha: 0.4)),
      ),
      child: Row(
        children: [
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
            decoration: BoxDecoration(
              color: AppColors.success.withValues(alpha: 0.14),
              borderRadius: BorderRadius.circular(12),
            ),
            child: Column(
              children: [
                Text(
                  '$score%',
                  style: const TextStyle(
                    fontWeight: FontWeight.w800,
                    fontSize: 16,
                    color: AppColors.success,
                  ),
                ),
                Text(
                  'Grade $grade',
                  style: const TextStyle(
                    fontSize: 10.5,
                    fontWeight: FontWeight.w700,
                    color: AppColors.success,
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
                const Text(
                  'Service Reliability Score',
                  style: TextStyle(fontWeight: FontWeight.w700, fontSize: 13.5),
                ),
                const SizedBox(height: 2),
                Text(
                  '$onTimePct% On-Time Departures • ★ ${avgRating.toStringAsFixed(1)} Verified Rating',
                  style: TextStyle(fontSize: 12, color: scheme.onSurfaceVariant),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
