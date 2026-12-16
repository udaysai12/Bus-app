import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../app/routes/app_navigator.dart';
import '../../../../app/routes/route_names.dart';
import '../../../../core/extensions/datetime_extension.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/common_app_bar.dart';
import '../../../../core/widgets/common_scaffold.dart';
import '../../../../core/widgets/live_bus_osm_map.dart';
import '../../../../core/widgets/show_snack_bar.dart';
import '../../../../core/widgets/state_views.dart';
import '../../../authentication/authentication.dart';
import '../../models/driver_models.dart';
import '../../providers/driver_provider.dart';

class DriverTripsScreen extends ConsumerStatefulWidget {
  const DriverTripsScreen({super.key, this.autoLoad = true});

  final bool autoLoad;

  @override
  ConsumerState<DriverTripsScreen> createState() => _DriverTripsScreenState();
}

class _DriverTripsScreenState extends ConsumerState<DriverTripsScreen> {
  @override
  void initState() {
    super.initState();
    if (widget.autoLoad) {
      Future.microtask(() => ref.read(driverProvider.notifier).loadTrips());
    }
  }

  Future<void> _logout() async {
    await ref.read(authProvider.notifier).logout();
    if (mounted) {
      AppNavigator.resetRoot(context, AppRoutes.login);
    }
  }

  Future<void> _openInspectionDialog(DriverAssignedTrip trip) async {
    final odometerCtrl = TextEditingController(text: '42500');
    final notesCtrl = TextEditingController();
    var brakes = true;
    var tires = true;
    var lights = true;
    var firstAid = true;

    await showDialog<void>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) => AlertDialog(
          title: Text('Pre-Trip Check (${trip.busNumber})'),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                TextField(
                  controller: odometerCtrl,
                  keyboardType: TextInputType.number,
                  decoration: const InputDecoration(labelText: 'Odometer Reading (km)'),
                ),
                CheckboxListTile(
                  value: brakes,
                  onChanged: (v) => setDialogState(() => brakes = v ?? true),
                  title: const Text('Brakes & Air Pressure OK'),
                ),
                CheckboxListTile(
                  value: tires,
                  onChanged: (v) => setDialogState(() => tires = v ?? true),
                  title: const Text('Tires & Spare Wheel OK'),
                ),
                CheckboxListTile(
                  value: lights,
                  onChanged: (v) => setDialogState(() => lights = v ?? true),
                  title: const Text('Headlights & Emergency Exit OK'),
                ),
                CheckboxListTile(
                  value: firstAid,
                  onChanged: (v) => setDialogState(() => firstAid = v ?? true),
                  title: const Text('First Aid & Fire Extinguisher OK'),
                ),
                TextField(
                  controller: notesCtrl,
                  decoration: const InputDecoration(labelText: 'Inspection Notes (Optional)'),
                ),
              ],
            ),
          ),
          actions: [
            TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Cancel')),
            FilledButton(
              onPressed: () async {
                Navigator.pop(ctx);
                final ok = await ref.read(driverProvider.notifier).submitInspection(
                      scheduleId: trip.scheduleId,
                      odometerKm: int.tryParse(odometerCtrl.text.trim()) ?? 0,
                      checklist: {
                        'brakes': brakes,
                        'tires': tires,
                        'lights': lights,
                        'firstAid': firstAid,
                      },
                      notes: notesCtrl.text.trim(),
                    );
                if (ok) {
                  ShowSnackBar.success('Pre-trip inspection submitted');
                } else {
                  ShowSnackBar.error('Failed to submit inspection');
                }
              },
              child: const Text('Submit Check'),
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _openIncidentDialog(DriverAssignedTrip trip) async {
    final descCtrl = TextEditingController();
    final delayCtrl = TextEditingController(text: '20');
    var selectedType = 'DELAY';

    await showDialog<void>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) => AlertDialog(
          title: const Text('Report Delay / Breakdown / SOS'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              DropdownButtonFormField<String>(
                initialValue: selectedType,
                decoration: const InputDecoration(labelText: 'Incident Type'),
                items: const [
                  DropdownMenuItem(value: 'DELAY', child: Text('Traffic / Route Delay')),
                  DropdownMenuItem(value: 'BREAKDOWN', child: Text('Mechanical Breakdown')),
                  DropdownMenuItem(value: 'PASSENGER_ISSUE', child: Text('Passenger Emergency')),
                  DropdownMenuItem(value: 'ACCIDENT', child: Text('SOS / Accident Alert')),
                ],
                onChanged: (v) => setDialogState(() => selectedType = v ?? 'DELAY'),
              ),
              const SizedBox(height: 8),
              TextField(
                controller: delayCtrl,
                keyboardType: TextInputType.number,
                decoration: const InputDecoration(labelText: 'Estimated Delay (minutes)'),
              ),
              const SizedBox(height: 8),
              TextField(
                controller: descCtrl,
                maxLines: 2,
                decoration: const InputDecoration(labelText: 'Details'),
              ),
            ],
          ),
          actions: [
            TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Cancel')),
            FilledButton(
              style: FilledButton.styleFrom(backgroundColor: AppColors.accentRed),
              onPressed: () async {
                Navigator.pop(ctx);
                final ok = await ref.read(driverProvider.notifier).reportIncident(
                      scheduleId: trip.scheduleId,
                      type: selectedType,
                      description: descCtrl.text.trim().isEmpty
                          ? '$selectedType reported by driver'
                          : descCtrl.text.trim(),
                      delayMinutes: int.tryParse(delayCtrl.text.trim()),
                    );
                if (ok) {
                  ShowSnackBar.warning('Incident alert sent to Operations & Passengers');
                } else {
                  ShowSnackBar.error('Could not report incident');
                }
              },
              child: const Text('Send Alert'),
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _openDestinationAlertDialog(DriverAssignedTrip trip) async {
    final stopCtrl = TextEditingController(text: trip.destinationCity);
    final msgCtrl = TextEditingController();
    var mode = 'REACHED';

    await showDialog<void>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) => AlertDialog(
          title: const Text('Destination Alert (Vibration)'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              DropdownButtonFormField<String>(
                initialValue: mode,
                decoration: const InputDecoration(labelText: 'Alert Type'),
                items: const [
                  DropdownMenuItem(
                    value: 'REACHED',
                    child: Text('Destination Reached (Arrived)'),
                  ),
                  DropdownMenuItem(
                    value: 'APPROACHING',
                    child: Text('Approaching Stop (Wake-Up)'),
                  ),
                ],
                onChanged: (v) => setDialogState(() => mode = v ?? 'REACHED'),
              ),
              const SizedBox(height: 8),
              TextField(
                controller: stopCtrl,
                decoration: const InputDecoration(labelText: 'Stop / City Name'),
              ),
              const SizedBox(height: 8),
              TextField(
                controller: msgCtrl,
                maxLines: 2,
                decoration: const InputDecoration(
                  labelText: 'Custom Message (Optional)',
                ),
              ),
            ],
          ),
          actions: [
            TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Cancel')),
            FilledButton.icon(
              style: FilledButton.styleFrom(backgroundColor: AppColors.success),
              onPressed: () async {
                Navigator.pop(ctx);
                final count = await ref.read(driverProvider.notifier).sendDestinationAlert(
                      scheduleId: trip.scheduleId,
                      mode: mode,
                      stopName: stopCtrl.text.trim(),
                      message: msgCtrl.text.trim(),
                    );
                if (count != null) {
                  ShowSnackBar.success(
                    'Destination alert + vibration sent to $count passenger(s)',
                  );
                } else {
                  ShowSnackBar.error('Could not send destination alert');
                }
              },
              icon: const Icon(Icons.notifications_active_rounded, size: 17),
              label: const Text('Send Alert'),
            ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final user = ref.watch(authProvider).user;
    final state = ref.watch(driverProvider);
    final scheme = Theme.of(context).colorScheme;

    return CommonScaffold(
      enableGlobalPopScope: true,
      appBar: CommonAppBar(
        title: 'Driver Duty',
        subtitle: user != null ? 'Driver: ${user.fullName}' : 'Assigned Bus Trips',
        automaticallyImplyLeading: false,
        actions: [
          IconButton(
            tooltip: 'Refresh trips',
            onPressed: () => ref.read(driverProvider.notifier).loadTrips(),
            icon: const Icon(Icons.refresh_rounded),
          ),
          IconButton(
            tooltip: 'Log out',
            onPressed: _logout,
            icon: const Icon(Icons.logout_rounded, color: AppColors.accentRed),
          ),
        ],
      ),
      body: state.isLoading && state.trips.isEmpty
          ? const LoadingSkeletonList(itemCount: 3)
          : state.errorMessage != null && state.trips.isEmpty
              ? ErrorStateView(
                  message: state.errorMessage!,
                  onRetry: () => ref.read(driverProvider.notifier).loadTrips(),
                )
              : state.trips.isEmpty
                  ? EmptyStateView(
                      icon: Icons.directions_bus_outlined,
                      title: 'No Assigned Driver Trips',
                      subtitle: 'Ask Admin to assign you to a scheduled bus trip.',
                      actionLabel: 'Refresh',
                      onAction: () => ref.read(driverProvider.notifier).loadTrips(),
                    )
                  : ListView.separated(
                    padding: const EdgeInsets.all(16),
                    itemCount: state.trips.length,
                    separatorBuilder: (_, __) => const SizedBox(height: 12),
                    itemBuilder: (_, idx) {
                      final trip = state.trips[idx];
                      return Card(
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(20),
                          side: BorderSide(color: scheme.outline),
                        ),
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
                                      style: const TextStyle(
                                        fontWeight: FontWeight.w800,
                                        fontSize: 16,
                                      ),
                                    ),
                                  ),
                                  Container(
                                    padding: const EdgeInsets.symmetric(
                                      horizontal: 10,
                                      vertical: 4,
                                    ),
                                    decoration: BoxDecoration(
                                      color: AppColors.primaryCharcoal,
                                      borderRadius: BorderRadius.circular(999),
                                    ),
                                    child: Text(
                                      trip.status,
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
                                '${trip.busName} (${trip.busNumber}) • ${trip.departureTime.formattedDayDate} ${trip.departureTime.formattedTime}',
                                style: TextStyle(color: scheme.onSurfaceVariant, fontSize: 12.5),
                              ),
                              if (trip.latestInspectionPassed != null) ...[
                                const SizedBox(height: 6),
                                Text(
                                  trip.latestInspectionPassed!
                                      ? '✓ Pre-trip check passed'
                                      : '⚠ Pre-trip inspection flagged',
                                  style: TextStyle(
                                    fontSize: 12,
                                    fontWeight: FontWeight.w700,
                                    color: trip.latestInspectionPassed!
                                        ? AppColors.success
                                        : AppColors.warning,
                                  ),
                                ),
                              ],
                              const SizedBox(height: 12),
                              Wrap(
                                spacing: 8,
                                runSpacing: 8,
                                children: [
                                  OutlinedButton.icon(
                                    onPressed: () => _openInspectionDialog(trip),
                                    icon: const Icon(Icons.fact_check_outlined, size: 17),
                                    label: const Text('Pre-Trip Check'),
                                  ),
                                  if (trip.status == 'SCHEDULED')
                                    FilledButton.icon(
                                      onPressed: () => ref
                                          .read(driverProvider.notifier)
                                          .updateStatus(trip.scheduleId, 'IN_TRANSIT'),
                                      style: FilledButton.styleFrom(
                                        backgroundColor: AppColors.success,
                                      ),
                                      icon: const Icon(Icons.play_arrow_rounded, size: 17),
                                      label: const Text('Start Trip'),
                                    ),
                                  if (trip.status == 'IN_TRANSIT')
                                    FilledButton.icon(
                                      onPressed: () async {
                                        final ok = await ref
                                            .read(driverProvider.notifier)
                                            .sendDeviceGpsPing(trip.scheduleId);
                                        if (ok) {
                                          ShowSnackBar.success('Live GPS location broadcast');
                                        }
                                      },
                                      icon: const Icon(Icons.my_location_rounded, size: 17),
                                      label: const Text('Send GPS Ping'),
                                    ),
                                  if (trip.status == 'IN_TRANSIT')
                                    OutlinedButton.icon(
                                      onPressed: () async {
                                        final active = await ref
                                            .read(driverProvider.notifier)
                                            .toggleAutoGps(trip.scheduleId);
                                        if (active) {
                                          ShowSnackBar.success('Auto Live GPS stream enabled');
                                        } else {
                                          ShowSnackBar.info('Auto Live GPS stream paused');
                                        }
                                      },
                                      icon: Icon(
                                        state.autoGpsScheduleId == trip.scheduleId
                                            ? Icons.sensors_rounded
                                            : Icons.sensors_off_rounded,
                                        size: 17,
                                        color: state.autoGpsScheduleId == trip.scheduleId
                                            ? AppColors.success
                                            : AppColors.secondaryText,
                                      ),
                                      label: Text(
                                        state.autoGpsScheduleId == trip.scheduleId
                                            ? 'Auto GPS: ON'
                                            : 'Auto GPS: OFF',
                                      ),
                                    ),
                                  OutlinedButton.icon(
                                    onPressed: () => showModalBottomSheet<void>(
                                      context: context,
                                      showDragHandle: true,
                                      builder: (_) => Padding(
                                        padding: const EdgeInsets.fromLTRB(16, 4, 16, 20),
                                        child: LiveBusOsmMap(
                                          latitude: state.autoGpsScheduleId == trip.scheduleId
                                              ? state.lastLat ?? trip.latestLatitude
                                              : trip.latestLatitude,
                                          longitude: state.autoGpsScheduleId == trip.scheduleId
                                              ? state.lastLng ?? trip.latestLongitude
                                              : trip.latestLongitude,
                                          speedKmh: state.autoGpsScheduleId == trip.scheduleId
                                              ? state.lastSpeedKmh ?? trip.latestSpeedKmh
                                              : trip.latestSpeedKmh,
                                          nextStop: trip.latestStopName ?? trip.destinationCity,
                                          title: '${trip.originCity} → ${trip.destinationCity}',
                                          subtitle: '${trip.busName} • ${trip.busNumber}',
                                          height: 260,
                                        ),
                                      ),
                                    ),
                                    icon: const Icon(Icons.map_outlined, size: 17),
                                    label: const Text('Route Map'),
                                  ),
                                  if (trip.status == 'IN_TRANSIT')
                                    OutlinedButton.icon(
                                      onPressed: () => ref
                                          .read(driverProvider.notifier)
                                          .updateStatus(trip.scheduleId, 'COMPLETED'),
                                      icon: const Icon(Icons.flag_outlined, size: 17),
                                      label: const Text('Complete'),
                                    ),
                                  OutlinedButton.icon(
                                    onPressed: () => _openDestinationAlertDialog(trip),
                                    icon: const Icon(
                                      Icons.notifications_active_outlined,
                                      size: 17,
                                      color: AppColors.success,
                                    ),
                                    label: const Text('Destination Alert'),
                                  ),
                                  OutlinedButton.icon(
                                    onPressed: () => _openIncidentDialog(trip),
                                    icon: const Icon(
                                      Icons.warning_amber_rounded,
                                      size: 17,
                                      color: AppColors.accentRed,
                                    ),
                                    label: const Text('SOS / Delay'),
                                  ),
                                ],
                              ),
                            ],
                          ),
                        ),
                      );
                    },
                  ),
    );
  }
}
