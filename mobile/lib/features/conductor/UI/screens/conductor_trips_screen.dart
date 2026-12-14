import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../app/routes/app_navigator.dart';
import '../../../../app/routes/route_names.dart';
import '../../../../core/extensions/datetime_extension.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/common_app_bar.dart';
import '../../../../core/widgets/common_scaffold.dart';
import '../../../../core/widgets/state_views.dart';
import '../../../authentication/authentication.dart';
import '../../models/conductor_models.dart';
import '../../providers/conductor_provider.dart';

class ConductorTripsScreen extends ConsumerStatefulWidget {
  const ConductorTripsScreen({super.key, this.autoLoad = true});

  final bool autoLoad;

  @override
  ConsumerState<ConductorTripsScreen> createState() => _ConductorTripsScreenState();
}

class _ConductorTripsScreenState extends ConsumerState<ConductorTripsScreen> {
  @override
  void initState() {
    super.initState();
    if (widget.autoLoad) {
      Future.microtask(() => ref.read(conductorProvider.notifier).loadTrips());
    }
  }

  Future<void> _logout() async {
    await ref.read(authProvider.notifier).logout();
    if (mounted) {
      AppNavigator.resetRoot(context, AppRoutes.login);
    }
  }

  @override
  Widget build(BuildContext context) {
    final user = ref.watch(authProvider).user;
    final state = ref.watch(conductorProvider);
    final scheme = Theme.of(context).colorScheme;

    return CommonScaffold(
      enableGlobalPopScope: true,
      appBar: CommonAppBar(
        title: 'Conductor Duty',
        subtitle: user != null ? 'Logged in as ${user.fullName}' : 'Assigned Bus Trips',
        automaticallyImplyLeading: false,
        actions: [
          IconButton(
            tooltip: 'Refresh trips',
            onPressed: () => ref.read(conductorProvider.notifier).loadTrips(),
            icon: const Icon(Icons.refresh_rounded),
          ),
          IconButton(
            tooltip: 'Log out',
            onPressed: _logout,
            icon: const Icon(Icons.logout_rounded, color: AppColors.accentRed),
          ),
        ],
      ),
      body: SmoothBody(
        isLoading: state.isLoadingTrips && state.trips.isEmpty,
        errorMessage: state.trips.isEmpty ? state.errorMessage : null,
        onRetry: () => ref.read(conductorProvider.notifier).loadTrips(),
        isEmpty: state.trips.isEmpty,
        emptyTitle: 'No trips assigned yet',
        emptySubtitle: 'Ask your Admin to assign a bus schedule to your conductor account.',
        child: RefreshIndicator(
          onRefresh: () => ref.read(conductorProvider.notifier).loadTrips(),
          child: ListView.separated(
            padding: const EdgeInsets.all(16),
            itemCount: state.trips.length,
            separatorBuilder: (_, __) => const SizedBox(height: 12),
            itemBuilder: (context, idx) {
              final trip = state.trips[idx];
              return _ConductorTripCard(
                trip: trip,
                scheme: scheme,
                onTap: () => AppNavigator.push(
                  context,
                  AppRoutes.conductorTripDetail,
                  extra: trip.scheduleId,
                ),
              );
            },
          ),
        ),
      ),
    );
  }
}

class SmoothBody extends StatelessWidget {
  const SmoothBody({
    super.key,
    required this.isLoading,
    required this.errorMessage,
    required this.onRetry,
    required this.isEmpty,
    required this.emptyTitle,
    required this.emptySubtitle,
    required this.child,
  });

  final bool isLoading;
  final String? errorMessage;
  final VoidCallback onRetry;
  final bool isEmpty;
  final String emptyTitle;
  final String emptySubtitle;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    if (isLoading) {
      return const LoadingSkeletonList(itemCount: 3);
    }
    if (errorMessage != null) {
      return ErrorStateView(message: errorMessage!, onRetry: onRetry);
    }
    if (isEmpty) {
      return EmptyStateView(
        icon: Icons.directions_bus_outlined,
        lottieAsset: 'assets/animations/empty_box.json',
        title: emptyTitle,
        subtitle: emptySubtitle,
        actionLabel: 'Refresh',
        onAction: onRetry,
      );
    }
    return child;
  }
}

class _ConductorTripCard extends StatelessWidget {
  const _ConductorTripCard({
    required this.trip,
    required this.scheme,
    required this.onTap,
  });

  final ConductorAssignedTrip trip;
  final ColorScheme scheme;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: scheme.surface,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(20),
        side: BorderSide(color: scheme.outline),
      ),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(20),
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Expanded(
                    child: Text(
                      '${trip.originCity} → ${trip.destinationCity}',
                      style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 16),
                    ),
                  ),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                    decoration: BoxDecoration(
                      color: AppColors.primaryCharcoal,
                      borderRadius: BorderRadius.circular(999),
                    ),
                    child: Text(
                      trip.busNumber,
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 11,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 4),
              Text(
                '${trip.busName} • ${trip.departureTime.formattedDayDate}, ${trip.departureTime.formattedTime}',
                style: TextStyle(color: scheme.onSurfaceVariant, fontSize: 12.5),
              ),
              const SizedBox(height: 14),
              Row(
                children: [
                  _CountBadge(
                    label: 'Came',
                    value: trip.counts.boardedCount,
                    color: AppColors.success,
                  ),
                  const SizedBox(width: 8),
                  _CountBadge(
                    label: 'Remaining',
                    value: trip.counts.remainingCount,
                    color: AppColors.warning,
                  ),
                  const SizedBox(width: 8),
                  _CountBadge(
                    label: 'Available',
                    value: trip.counts.availableCount,
                    color: AppColors.primaryCharcoal,
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _CountBadge extends StatelessWidget {
  const _CountBadge({
    required this.label,
    required this.value,
    required this.color,
  });

  final String label;
  final int value;
  final Color color;

  @override
  Widget build(BuildContext context) {
    return Expanded(
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: 8, horizontal: 8),
        decoration: BoxDecoration(
          color: color.withValues(alpha: 0.12),
          borderRadius: BorderRadius.circular(12),
        ),
        child: Column(
          children: [
            Text(
              '$value',
              style: TextStyle(
                fontSize: 16,
                fontWeight: FontWeight.w800,
                color: color,
              ),
            ),
            Text(
              label,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                fontSize: 11,
                fontWeight: FontWeight.w600,
                color: color,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
