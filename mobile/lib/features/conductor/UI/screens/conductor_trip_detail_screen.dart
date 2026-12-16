import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile_scanner/mobile_scanner.dart';
import 'package:url_launcher/url_launcher.dart';
import '../../../../app/routes/app_navigator.dart';
import '../../../../app/routes/route_names.dart';
import '../../../../core/di/injection_container.dart';
import '../../../../core/extensions/datetime_extension.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/widgets/common_app_bar.dart';
import '../../../../core/widgets/common_scaffold.dart';
import '../../../../core/widgets/show_snack_bar.dart';
import '../../../../core/widgets/state_views.dart';
import '../../models/conductor_models.dart';
import '../../providers/conductor_provider.dart';
import '../../repository/conductor_repository.dart';
import 'ticket_scan_confirm_screen.dart';

class ConductorTripDetailScreen extends ConsumerStatefulWidget {
  const ConductorTripDetailScreen({
    super.key,
    required this.scheduleId,
    this.enableCameraScanner = true,
  });

  final String scheduleId;
  final bool enableCameraScanner;

  @override
  ConsumerState<ConductorTripDetailScreen> createState() =>
      _ConductorTripDetailScreenState();
}

class _ConductorTripDetailScreenState
    extends ConsumerState<ConductorTripDetailScreen> {
  final _manualCodeCtrl = TextEditingController();
  late final ConductorNotifier _conductorNotifier;
  MobileScannerController? _scannerCtrl;
  String _manifestFilter = 'REMAINING'; // REMAINING | BOARDED | ALL
  String _luggageFilter = 'ALL'; // ALL | CHECKED_IN | LOADED | CLAIMED | LOST_FOUND
  String? _lastScannedRaw;
  DateTime? _lastScanAt;
  bool _showingVerifyOverlay = false;
  bool _isScanLocked = false;
  Timer? _resumeScanTimer;

  @override
  void initState() {
    super.initState();
    _conductorNotifier = ref.read(conductorProvider.notifier);
    if (widget.enableCameraScanner) {
      _scannerCtrl = MobileScannerController(
        detectionSpeed: DetectionSpeed.noDuplicates,
      );
    }
    Future.microtask(() {
      if (mounted) {
        _conductorNotifier.loadOverview(widget.scheduleId);
      }
    });
  }

  @override
  void dispose() {
    _resumeScanTimer?.cancel();
    _conductorNotifier.leaveOverview(widget.scheduleId);
    _scannerCtrl?.dispose();
    _manualCodeCtrl.dispose();
    super.dispose();
  }

  Future<void> _submitCode(String rawCode, {bool fromScanner = false}) async {
    final code = rawCode.trim();
    if (code.isEmpty ||
        _showingVerifyOverlay ||
        (!fromScanner && _isScanLocked) ||
        ref.read(conductorProvider).isVerifying) {
      if (fromScanner) _isScanLocked = false;
      return;
    }

    _isScanLocked = true;
    if (widget.enableCameraScanner && _scannerCtrl != null) {
      unawaited(_scannerCtrl!.pause());
    }

    try {
      if (code.toUpperCase().startsWith('LUG-')) {
        final tag = await ref.read(conductorProvider.notifier).verifyLuggageQr(
              scheduleId: widget.scheduleId,
              tagCode: code,
            );
        if (!mounted) return;
        if (tag != null) {
          _manualCodeCtrl.clear();
          _showingVerifyOverlay = true;
          try {
            await _showLuggageVerificationDialog(tag);
          } finally {
            _lastScanAt = DateTime.now();
            _showingVerifyOverlay = false;
          }
          _isScanLocked = false;
          if (mounted && widget.enableCameraScanner && _scannerCtrl != null) {
            unawaited(_scannerCtrl!.start());
          }
        } else {
          ShowSnackBar.error(
            ref.read(conductorProvider).verifyError ?? 'Invalid luggage tag code',
          );
          _resumeScanTimer?.cancel();
          _resumeScanTimer = Timer(const Duration(milliseconds: 1400), () {
            if (!mounted) return;
            _isScanLocked = false;
            if (widget.enableCameraScanner && _scannerCtrl != null) {
              unawaited(_scannerCtrl!.start());
            }
          });
        }
        return;
      }

      final ok = await ref.read(conductorProvider.notifier).verifyQr(
            scheduleId: widget.scheduleId,
            code: code,
          );
      if (!mounted) return;
      if (ok) {
        _manualCodeCtrl.clear();
        final res = ref.read(conductorProvider).lastVerifyResult;
        if (res != null) {
          _showingVerifyOverlay = true;
          try {
            await Navigator.of(context, rootNavigator: true).push<void>(
              PageRouteBuilder<void>(
                opaque: false,
                transitionDuration: const Duration(milliseconds: 240),
                reverseTransitionDuration: const Duration(milliseconds: 200),
                pageBuilder: (_, __, ___) => TicketScanConfirmScreen(
                  result: res,
                  onCallPassenger: _callPassenger,
                ),
                transitionsBuilder: (_, anim, __, child) => FadeTransition(
                  opacity: CurvedAnimation(parent: anim, curve: Curves.easeOut),
                  child: child,
                ),
              ),
            );
          } finally {
            _lastScanAt = DateTime.now();
            _showingVerifyOverlay = false;
          }
        }
        _isScanLocked = false;
        if (mounted && widget.enableCameraScanner && _scannerCtrl != null) {
          unawaited(_scannerCtrl!.start());
        }
      } else {
        ShowSnackBar.error(
          ref.read(conductorProvider).verifyError ?? 'Invalid ticket code',
        );
        _resumeScanTimer?.cancel();
        _resumeScanTimer = Timer(const Duration(milliseconds: 1400), () {
          if (!mounted) return;
          _isScanLocked = false;
          if (widget.enableCameraScanner && _scannerCtrl != null) {
            unawaited(_scannerCtrl!.start());
          }
        });
      }
    } catch (_) {
      _isScanLocked = false;
      if (mounted && widget.enableCameraScanner && _scannerCtrl != null) {
        unawaited(_scannerCtrl!.start());
      }
    }
  }

  Future<void> _callPassenger(String phone) async {
    final clean = phone.trim();
    if (clean.isEmpty) return;
    final uri = Uri(scheme: 'tel', path: clean);
    if (await canLaunchUrl(uri)) {
      await launchUrl(uri);
    } else {
      ShowSnackBar.info('Contact number: $clean');
    }
  }

  void _openChat({
    required String bookingId,
    required String pnr,
    required String passengerName,
  }) {
    AppNavigator.push(
      context,
      AppRoutes.tripChat,
      extra: {
        'bookingId': bookingId,
        'pnr': pnr,
        'peerName': passengerName,
      },
    );
  }

  Future<void> _openOnboardSaleDialog(ConductorSeatItem seat) async {
    final nameCtrl = TextEditingController();
    final phoneCtrl = TextEditingController();
    final ageCtrl = TextEditingController(text: '28');
    var payMethod = 'CASH';
    var gender = 'MALE';

    await showDialog<void>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) => AlertDialog(
          title: Text('Onboard Ticket • Seat ${seat.seatNumber}'),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                TextField(
                  controller: nameCtrl,
                  decoration: const InputDecoration(labelText: 'Passenger Name'),
                ),
                const SizedBox(height: 8),
                TextField(
                  controller: phoneCtrl,
                  keyboardType: TextInputType.phone,
                  decoration: const InputDecoration(labelText: 'Mobile Number'),
                ),
                const SizedBox(height: 8),
                Row(
                  children: [
                    Expanded(
                      child: TextField(
                        controller: ageCtrl,
                        keyboardType: TextInputType.number,
                        decoration: const InputDecoration(labelText: 'Age'),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: DropdownButtonFormField<String>(
                        initialValue: gender,
                        decoration: const InputDecoration(labelText: 'Gender'),
                        items: const [
                          DropdownMenuItem(value: 'MALE', child: Text('Male')),
                          DropdownMenuItem(value: 'FEMALE', child: Text('Female')),
                          DropdownMenuItem(value: 'OTHER', child: Text('Other')),
                        ],
                        onChanged: (v) => setDialogState(() => gender = v ?? 'MALE'),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 8),
                DropdownButtonFormField<String>(
                  initialValue: payMethod,
                  decoration: const InputDecoration(labelText: 'Collection Method'),
                  items: const [
                    DropdownMenuItem(value: 'CASH', child: Text('Cash')),
                    DropdownMenuItem(value: 'UPI', child: Text('UPI')),
                  ],
                  onChanged: (v) => setDialogState(() => payMethod = v ?? 'CASH'),
                ),
              ],
            ),
          ),
          actions: [
            TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Cancel')),
            FilledButton(
              style: FilledButton.styleFrom(backgroundColor: AppColors.accentRed),
              onPressed: () async {
                if (nameCtrl.text.trim().length < 2 || phoneCtrl.text.trim().length < 8) {
                  ShowSnackBar.error('Enter valid passenger name & mobile number');
                  return;
                }
                Navigator.pop(ctx);
                try {
                  final created = await sl<ConductorRepository>().createOnboardBooking(
                    scheduleId: widget.scheduleId,
                    seatIds: [seat.id],
                    passengerName: nameCtrl.text.trim(),
                    passengerAge: int.tryParse(ageCtrl.text.trim()) ?? 28,
                    passengerGender: gender,
                    contactPhone: phoneCtrl.text.trim(),
                    paymentMethod: payMethod,
                  );
                  await _conductorNotifier.loadOverview(widget.scheduleId, showSpinner: false);
                  ShowSnackBar.success(
                    'Booked onboard PNR ${created['pnr'] ?? ''} ($payMethod)',
                  );
                } catch (e) {
                  ShowSnackBar.error(e.toString());
                }
              },
              child: Text('Collect ₹${seat.price.round()} & Book'),
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _showShiftCloseSummary() async {
    try {
      final summary = await sl<ConductorRepository>().fetchShiftClose(widget.scheduleId);
      if (!mounted) return;
      await showDialog<void>(
        context: context,
        builder: (ctx) => AlertDialog(
          title: const Text('Conductor Onboard Shift Summary'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('Walk-in Tickets: ${summary['onboardTicketsCount'] ?? 0}'),
              const SizedBox(height: 6),
              Text('Cash Collected: ₹${summary['cashCollected'] ?? 0}'),
              Text('UPI Collected: ₹${summary['upiCollected'] ?? 0}'),
              const Divider(height: 18),
              Text(
                'Total Handover: ₹${summary['totalCollected'] ?? 0}',
                style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 16),
              ),
            ],
          ),
          actions: [
            FilledButton(onPressed: () => Navigator.pop(ctx), child: const Text('Done')),
          ],
        ),
      );
    } catch (e) {
      ShowSnackBar.error(e.toString());
    }
  }

  void _openSeatSheet(ConductorSeatItem seat) {
    showModalBottomSheet<void>(
      context: context,
      showDragHandle: true,
      builder: (ctx) {
        final hasBooking = seat.bookingSeatId != null && seat.bookingId != null;
        return Padding(
          padding: const EdgeInsets.fromLTRB(20, 4, 20, 24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'Seat ${seat.seatNumber} (${seat.deck})',
                style: Theme.of(ctx).textTheme.titleLarge,
              ),
              const SizedBox(height: 6),
              if (!hasBooking) ...[
                Text(
                  seat.conductorStatus == 'LOCKED'
                      ? 'Temporarily held by a passenger checking out.'
                      : 'Seat is vacant (Fare ₹${seat.price.round()}). Book walk-in passenger onboard?',
                  style: TextStyle(color: Theme.of(ctx).colorScheme.onSurfaceVariant),
                ),
                if (seat.conductorStatus == 'AVAILABLE') ...[
                  const SizedBox(height: 14),
                  FilledButton.icon(
                    onPressed: () {
                      Navigator.pop(ctx);
                      _openOnboardSaleDialog(seat);
                    },
                    style: FilledButton.styleFrom(backgroundColor: AppColors.accentRed),
                    icon: const Icon(Icons.point_of_sale_rounded, size: 18),
                    label: Text('Book Seat ${seat.seatNumber} Onboard'),
                  ),
                ],
              ] else ...[
                Text(
                  '${seat.passengerName ?? 'Traveler'} • PNR ${seat.pnr ?? ''}',
                  style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 15),
                ),
                const SizedBox(height: 4),
                Text(
                  'Boarding: ${seat.boardingPointName ?? '-'}'
                  '${seat.boardingTime != null ? ' (${seat.boardingTime!.formattedTime})' : ''}',
                ),
                if (seat.contactPhone != null && seat.contactPhone!.isNotEmpty)
                  Text('Phone: ${seat.contactPhone}'),
                const SizedBox(height: 16),
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: [
                    if (seat.boardingStatus != 'BOARDED')
                      FilledButton.icon(
                        onPressed: () async {
                          Navigator.pop(ctx);
                          await ref.read(conductorProvider.notifier).markBoarding(
                                scheduleId: widget.scheduleId,
                                bookingSeatIds: [seat.bookingSeatId!],
                                status: 'BOARDED',
                              );
                        },
                        style: FilledButton.styleFrom(backgroundColor: AppColors.success),
                        icon: const Icon(Icons.check_circle_outline, size: 18),
                        label: const Text('Mark Came'),
                      ),
                    if (seat.boardingStatus != 'NO_SHOW')
                      OutlinedButton.icon(
                        onPressed: () async {
                          Navigator.pop(ctx);
                          await ref.read(conductorProvider.notifier).markBoarding(
                                scheduleId: widget.scheduleId,
                                bookingSeatIds: [seat.bookingSeatId!],
                                status: 'NO_SHOW',
                              );
                        },
                        icon: const Icon(Icons.person_off_outlined, size: 18),
                        label: const Text('Did Not Come'),
                      ),
                    if (seat.contactPhone != null && seat.contactPhone!.isNotEmpty)
                      OutlinedButton.icon(
                        onPressed: () {
                          Navigator.pop(ctx);
                          _callPassenger(seat.contactPhone!);
                        },
                        icon: const Icon(Icons.call_outlined, size: 18),
                        label: const Text('Call'),
                      ),
                    OutlinedButton.icon(
                      onPressed: () {
                        Navigator.pop(ctx);
                        _openChat(
                          bookingId: seat.bookingId!,
                          pnr: seat.pnr ?? '',
                          passengerName: seat.passengerName ?? 'Passenger',
                        );
                      },
                      icon: const Icon(Icons.chat_bubble_outline_rounded, size: 18),
                      label: const Text('Chat'),
                    ),
                  ],
                ),
              ],
            ],
          ),
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(conductorProvider);
    final overview = state.overview;
    final scheme = Theme.of(context).colorScheme;

    return DefaultTabController(
      length: 4,
      child: CommonScaffold(
        appBar: CommonAppBar(
          title: overview != null
              ? '${overview.originCity} → ${overview.destinationCity}'
              : 'Trip Operations',
          subtitle: overview != null
              ? '${overview.busName} (${overview.busNumber})'
              : null,
          actions: [
            if (overview != null)
              IconButton(
                tooltip: 'Destination Alert',
                onPressed: () => _openDestinationAlertDialog(overview),
                icon: const Icon(Icons.notifications_active_outlined),
              ),
            IconButton(
              tooltip: 'Shift Cash Summary',
              onPressed: _showShiftCloseSummary,
              icon: const Icon(Icons.payments_outlined),
            ),
            IconButton(
              tooltip: 'Refresh overview',
              onPressed: () =>
                  ref.read(conductorProvider.notifier).loadOverview(widget.scheduleId),
              icon: const Icon(Icons.refresh_rounded),
            ),
          ],
        ),
        body: state.isLoadingOverview && overview == null
            ? const LoadingSkeletonList(itemCount: 3)
            : overview == null
                ? ErrorStateView(
                    message: state.errorMessage ?? 'Unable to load trip overview',
                    onRetry: () => ref
                        .read(conductorProvider.notifier)
                        .loadOverview(widget.scheduleId),
                  )
                : Column(
                    children: [
                      _OverviewCountsBar(counts: overview.counts),
                      if (state.isOfflineMode || state.pendingSyncCount > 0)
                        Container(
                          width: double.infinity,
                          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
                          color: AppColors.warning.withValues(alpha: 0.14),
                          child: Row(
                            children: [
                              const Icon(
                                Icons.offline_bolt_rounded,
                                size: 17,
                                color: AppColors.warning,
                              ),
                              const SizedBox(width: 8),
                              Expanded(
                                child: Text(
                                  state.isOfflineMode
                                      ? 'Encrypted Offline Manifest Active (${state.pendingSyncCount} queued)'
                                      : '${state.pendingSyncCount} offline action(s) pending sync',
                                  style: const TextStyle(
                                    fontSize: 12,
                                    fontWeight: FontWeight.w700,
                                  ),
                                ),
                              ),
                              TextButton(
                                onPressed: state.isSyncingOffline
                                    ? null
                                    : () async {
                                        final synced = await ref
                                            .read(conductorProvider.notifier)
                                            .syncOfflineEvents(widget.scheduleId);
                                        if (synced > 0) {
                                          ShowSnackBar.success('Synced $synced offline event(s)');
                                        }
                                      },
                                child: Text(state.isSyncingOffline ? 'Syncing...' : 'Sync Now'),
                              ),
                            ],
                          ),
                        ),
                      Material(
                        color: scheme.surface,
                        child: const TabBar(
                          indicatorColor: AppColors.accentRed,
                          labelColor: AppColors.accentRed,
                          labelPadding: EdgeInsets.symmetric(horizontal: 4),
                          labelStyle: TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
                          tabs: [
                            Tab(icon: Icon(Icons.qr_code_scanner_rounded, size: 18), text: 'QR Verify'),
                            Tab(icon: Icon(Icons.event_seat_rounded, size: 18), text: 'Seat Map'),
                            Tab(icon: Icon(Icons.people_alt_outlined, size: 18), text: 'People'),
                            Tab(icon: Icon(Icons.luggage_outlined, size: 18), text: 'Luggage'),
                          ],
                        ),
                      ),
                      Expanded(
                        child: TabBarView(
                          children: [
                            _buildQrVerifyTab(state, scheme),
                            _buildSeatMapTab(overview, state.activeDeck, scheme),
                            _buildManifestTab(overview, scheme),
                            _buildLuggageTab(overview, scheme),
                          ],
                        ),
                      ),
                    ],
                  ),
      ),
    );
  }

  Widget _buildQrVerifyTab(ConductorState state, ColorScheme scheme) {
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        if (widget.enableCameraScanner && _scannerCtrl != null)
          ClipRRect(
            borderRadius: BorderRadius.circular(20),
            child: SizedBox(
              height: 230,
              child: Stack(
                children: [
                  MobileScanner(
                    controller: _scannerCtrl!,
                    onDetect: (capture) {
                      if (_isScanLocked ||
                          _showingVerifyOverlay ||
                          ref.read(conductorProvider).isVerifying) {
                        return;
                      }
                      final raw = capture.barcodes.firstOrNull?.rawValue?.trim();
                      if (raw == null || raw.isEmpty) return;
                      final now = DateTime.now();
                      if (_lastScannedRaw == raw &&
                          _lastScanAt != null &&
                          now.difference(_lastScanAt!).inSeconds < 5) {
                        return;
                      }
                      _isScanLocked = true;
                      _lastScannedRaw = raw;
                      _lastScanAt = now;
                      _submitCode(raw, fromScanner: true);
                    },
                  ),
                  if (state.isVerifying || _showingVerifyOverlay)
                    Container(
                      color: Colors.black.withValues(alpha: 0.58),
                      alignment: Alignment.center,
                      child: const Column(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          CircularProgressIndicator(
                            strokeWidth: 2.6,
                            color: Colors.white,
                          ),
                          SizedBox(height: 10),
                          Text(
                            'Verifying Ticket...',
                            style: TextStyle(
                              color: Colors.white,
                              fontWeight: FontWeight.w700,
                              fontSize: 13.5,
                            ),
                          ),
                        ],
                      ),
                    ),
                  Positioned(
                    right: 10,
                    bottom: 10,
                    child: IconButton.filled(
                      style: IconButton.styleFrom(backgroundColor: Colors.black54),
                      onPressed: () => _scannerCtrl?.toggleTorch(),
                      icon: const Icon(Icons.flashlight_on_rounded, color: Colors.white),
                    ),
                  ),
                ],
              ),
            ),
          ),
        const SizedBox(height: 14),
        Text(
          'Scan Passenger Ticket QR, Luggage QR (LUG-...), or Enter PNR',
          style: Theme.of(context).textTheme.titleMedium,
        ),
        const SizedBox(height: 8),
        Row(
          children: [
            Expanded(
              child: TextField(
                controller: _manualCodeCtrl,
                textCapitalization: TextCapitalization.characters,
                onSubmitted: _submitCode,
                decoration: InputDecoration(
                  hintText: 'Enter PNR, LUG-... tag, or QR token',
                  filled: true,
                  fillColor: scheme.surface,
                  border: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(14),
                  ),
                ),
              ),
            ),
            const SizedBox(width: 8),
            FilledButton(
              onPressed: state.isVerifying
                  ? null
                  : () => _submitCode(_manualCodeCtrl.text),
              style: FilledButton.styleFrom(
                backgroundColor: AppColors.accentRed,
                padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 16),
              ),
              child: state.isVerifying
                  ? const SizedBox(
                      width: 18,
                      height: 18,
                      child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                    )
                  : const Text('Verify'),
            ),
          ],
        ),
        if (state.verifyError != null) ...[
          const SizedBox(height: 14),
          Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: AppColors.error.withValues(alpha: 0.12),
              borderRadius: BorderRadius.circular(14),
              border: Border.all(color: AppColors.error),
            ),
            child: Text(
              state.verifyError!,
              style: const TextStyle(color: AppColors.error, fontWeight: FontWeight.w700),
            ),
          ),
        ],
        if (state.lastVerifyResult != null) ...[
          const SizedBox(height: 14),
          _VerifyResultCard(result: state.lastVerifyResult!),
        ],
      ],
    );
  }

  Widget _buildSeatMapTab(
    ConductorTripOverview overview,
    String activeDeck,
    ColorScheme scheme,
  ) {
    final deckSeats = overview.seats.where((s) => s.deck == activeDeck).toList();
    final seatByCoord = <String, ConductorSeatItem>{
      for (final s in deckSeats) '${s.row}_${s.column}': s,
    };

    return SingleChildScrollView(
      padding: const EdgeInsets.all(16),
      child: Column(
        children: [
          if (overview.totalDecks > 1)
            Padding(
              padding: const EdgeInsets.only(bottom: 12),
              child: SegmentedButton<String>(
                segments: const [
                  ButtonSegment(value: 'LOWER', label: Text('Lower Deck')),
                  ButtonSegment(value: 'UPPER', label: Text('Upper Deck')),
                ],
                selected: {activeDeck},
                onSelectionChanged: (val) =>
                    ref.read(conductorProvider.notifier).setDeck(val.first),
              ),
            ),
          Wrap(
            spacing: 12,
            runSpacing: 6,
            alignment: WrapAlignment.center,
            children: const [
              _MapLegendDot(color: Colors.white, border: AppColors.silverGrey, label: 'Available'),
              _MapLegendDot(color: Color(0xFF23865B), border: Color(0xFF23865B), label: 'Came'),
              _MapLegendDot(color: Color(0xFFE5A12B), border: Color(0xFFE5A12B), label: 'Not Yet Came'),
              _MapLegendDot(color: Color(0xFFD84040), border: Color(0xFFD84040), label: 'No-Show'),
            ],
          ),
          const SizedBox(height: 12),
          Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: scheme.surface,
              borderRadius: BorderRadius.circular(18),
              border: Border.all(color: scheme.outline),
            ),
            child: Column(
              children: List.generate(overview.rows, (row) {
                return Padding(
                  padding: const EdgeInsets.only(bottom: 10),
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: List.generate(overview.columns, (col) {
                      final seat = seatByCoord['${row}_$col'];
                      if (seat == null) {
                        return const SizedBox(width: 56, height: 64);
                      }
                      return _ConductorSeatTile(
                        seat: seat,
                        onTap: () => _openSeatSheet(seat),
                      );
                    }),
                  ),
                );
              }),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildManifestTab(ConductorTripOverview overview, ColorScheme scheme) {
    final list = _manifestFilter == 'REMAINING'
        ? overview.remainingPassengers
        : _manifestFilter == 'BOARDED'
            ? overview.passengers.where((p) => p.boardingStatus == 'BOARDED').toList()
            : overview.passengers;

    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 8),
          child: SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: Row(
              children: [
                ChoiceChip(
                  label: Text('Remaining (${overview.remainingPassengers.length})'),
                  selected: _manifestFilter == 'REMAINING',
                  onSelected: (_) => setState(() => _manifestFilter = 'REMAINING'),
                ),
                const SizedBox(width: 8),
                ChoiceChip(
                  label: Text('Came (${overview.counts.boardedCount})'),
                  selected: _manifestFilter == 'BOARDED',
                  onSelected: (_) => setState(() => _manifestFilter = 'BOARDED'),
                ),
                const SizedBox(width: 8),
                ChoiceChip(
                  label: Text('All (${overview.passengers.length})'),
                  selected: _manifestFilter == 'ALL',
                  onSelected: (_) => setState(() => _manifestFilter = 'ALL'),
                ),
              ],
            ),
          ),
        ),
        Expanded(
          child: list.isEmpty
              ? Center(
                  child: Text(
                    _manifestFilter == 'REMAINING'
                        ? 'All booked passengers have boarded!'
                        : 'No passengers in this filter.',
                    style: TextStyle(color: scheme.onSurfaceVariant),
                  ),
                )
              : ListView.separated(
                  padding: const EdgeInsets.fromLTRB(16, 4, 16, 20),
                  itemCount: list.length,
                  separatorBuilder: (_, __) => const SizedBox(height: 10),
                  itemBuilder: (context, idx) {
                    final p = list[idx];
                    final isBoarded = p.boardingStatus == 'BOARDED';
                    final isNoShow = p.boardingStatus == 'NO_SHOW';
                    return Container(
                      padding: const EdgeInsets.all(14),
                      decoration: BoxDecoration(
                        color: scheme.surface,
                        borderRadius: BorderRadius.circular(18),
                        border: Border.all(color: scheme.outline),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Container(
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 9,
                                  vertical: 4,
                                ),
                                decoration: BoxDecoration(
                                  color: AppColors.primaryCharcoal,
                                  borderRadius: BorderRadius.circular(8),
                                ),
                                child: Text(
                                  p.seatNumber,
                                  style: const TextStyle(
                                    color: Colors.white,
                                    fontWeight: FontWeight.w800,
                                    fontSize: 12,
                                  ),
                                ),
                              ),
                              const SizedBox(width: 10),
                              Expanded(
                                child: Text(
                                  '${p.passengerName} (${p.age} ${p.gender})',
                                  style: const TextStyle(
                                    fontWeight: FontWeight.w700,
                                    fontSize: 14.5,
                                  ),
                                ),
                              ),
                              Container(
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 8,
                                  vertical: 3,
                                ),
                                decoration: BoxDecoration(
                                  color: (isBoarded
                                          ? AppColors.success
                                          : isNoShow
                                              ? AppColors.error
                                              : AppColors.warning)
                                      .withValues(alpha: 0.14),
                                  borderRadius: BorderRadius.circular(999),
                                ),
                                child: Text(
                                  isBoarded
                                      ? 'CAME'
                                      : isNoShow
                                          ? 'NO SHOW'
                                          : 'PENDING',
                                  style: TextStyle(
                                    fontSize: 10.5,
                                    fontWeight: FontWeight.w800,
                                    color: isBoarded
                                        ? AppColors.success
                                        : isNoShow
                                            ? AppColors.error
                                            : AppColors.warning,
                                  ),
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 6),
                          Text(
                            'PNR ${p.pnr} • Pickup: ${p.boardingPointName}'
                            '${p.boardingTime != null ? ' (${p.boardingTime!.formattedTime})' : ''}',
                            style: TextStyle(
                              color: scheme.onSurfaceVariant,
                              fontSize: 12.5,
                            ),
                          ),
                          const SizedBox(height: 4),
                          Text(
                            'Contact: ${p.contactPhone} • ${p.contactEmail}',
                            style: TextStyle(
                              color: scheme.onSurfaceVariant,
                              fontSize: 12,
                            ),
                          ),
                          const SizedBox(height: 10),
                          Wrap(
                            spacing: 8,
                            runSpacing: 6,
                            children: [
                              if (!isBoarded)
                                FilledButton.icon(
                                  onPressed: () => ref
                                      .read(conductorProvider.notifier)
                                      .markBoarding(
                                        scheduleId: widget.scheduleId,
                                        bookingSeatIds: [p.bookingSeatId],
                                        status: 'BOARDED',
                                      ),
                                  style: FilledButton.styleFrom(
                                    backgroundColor: AppColors.success,
                                    visualDensity: VisualDensity.compact,
                                  ),
                                  icon: const Icon(Icons.check_rounded, size: 16),
                                  label: const Text('Mark Came'),
                                ),
                              OutlinedButton.icon(
                                onPressed: () => _callPassenger(p.contactPhone),
                                style: OutlinedButton.styleFrom(
                                  visualDensity: VisualDensity.compact,
                                ),
                                icon: const Icon(Icons.call_outlined, size: 16),
                                label: const Text('Call'),
                              ),
                              OutlinedButton.icon(
                                onPressed: () => _openChat(
                                  bookingId: p.bookingId,
                                  pnr: p.pnr,
                                  passengerName: p.passengerName,
                                ),
                                style: OutlinedButton.styleFrom(
                                  visualDensity: VisualDensity.compact,
                                ),
                                icon: const Icon(Icons.chat_bubble_outline_rounded, size: 16),
                                label: const Text('Chat'),
                              ),
                              if (!isBoarded && !isNoShow)
                                TextButton(
                                  onPressed: () => ref
                                      .read(conductorProvider.notifier)
                                      .markBoarding(
                                        scheduleId: widget.scheduleId,
                                        bookingSeatIds: [p.bookingSeatId],
                                        status: 'NO_SHOW',
                                      ),
                                  child: const Text(
                                    'No-Show',
                                    style: TextStyle(color: AppColors.error),
                                  ),
                                ),
                            ],
                          ),
                        ],
                      ),
                    );
                  },
                ),
        ),
      ],
    );
  }

  String _luggageStatusLabel(String status) {
    switch (status.toUpperCase()) {
      case 'LOADED':
        return 'LOADED IN BAY';
      case 'CLAIMED':
        return 'CLAIMED';
      case 'LOST_FOUND':
        return 'LOST & FOUND';
      default:
        return 'READY TO LOAD';
    }
  }

  Color _luggageStatusColor(String status) {
    switch (status.toUpperCase()) {
      case 'LOADED':
        return const Color(0xFF0284C7);
      case 'CLAIMED':
        return AppColors.success;
      case 'LOST_FOUND':
        return AppColors.error;
      default:
        return AppColors.warning;
    }
  }

  Future<void> _openDestinationAlertDialog(ConductorTripOverview overview) async {
    final stopCtrl = TextEditingController(text: overview.destinationCity);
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
                final count = await ref.read(conductorProvider.notifier).sendDestinationAlert(
                      scheduleId: widget.scheduleId,
                      mode: mode,
                      stopName: stopCtrl.text.trim(),
                      message: msgCtrl.text.trim(),
                    );
                if (!mounted) return;
                if (count != null) {
                  ShowSnackBar.success(
                    'Destination alert + vibration sent to $count passenger(s)',
                  );
                } else {
                  ShowSnackBar.error(
                    ref.read(conductorProvider).errorMessage ??
                        'Could not send destination alert',
                  );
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

  Future<void> _setLuggageStatus(ConductorLuggageTagItem tag, String nextStatus) async {
    final ok = await ref.read(conductorProvider.notifier).updateLuggageStatus(
          scheduleId: widget.scheduleId,
          luggageTagId: tag.id,
          status: nextStatus,
        );
    if (!mounted) return;
    if (ok) {
      ShowSnackBar.success('Luggage ${tag.tagCode} marked ${_luggageStatusLabel(nextStatus)}');
    } else {
      ShowSnackBar.error(
        ref.read(conductorProvider).errorMessage ?? 'Could not update luggage status',
      );
    }
  }

  Future<void> _showLuggageVerificationDialog(ConductorLuggageTagItem tag) async {
    final statusColor = _luggageStatusColor(tag.status);
    await showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Row(
          children: [
            Icon(Icons.luggage_rounded, color: statusColor),
            const SizedBox(width: 8),
            Expanded(
              child: Text(
                tag.tagCode,
                style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w800),
              ),
            ),
          ],
        ),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
              decoration: BoxDecoration(
                color: statusColor.withValues(alpha: 0.14),
                borderRadius: BorderRadius.circular(999),
              ),
              child: Text(
                _luggageStatusLabel(tag.status),
                style: TextStyle(
                  fontSize: 11,
                  fontWeight: FontWeight.w800,
                  color: statusColor,
                ),
              ),
            ),
            const SizedBox(height: 10),
            Text(
              tag.description,
              style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 15),
            ),
            const SizedBox(height: 6),
            Text(
              'Passenger: ${tag.passengerName} (${tag.seatNumbers.join(', ')})',
              style: const TextStyle(fontSize: 13),
            ),
            Text('PNR: ${tag.pnr}', style: const TextStyle(fontSize: 13)),
            Text(
              'Drop at: ${tag.droppingPointName}',
              style: const TextStyle(fontSize: 13),
            ),
          ],
        ),
        actions: [
          if (tag.contactPhone.isNotEmpty)
            TextButton.icon(
              onPressed: () {
                Navigator.pop(ctx);
                _callPassenger(tag.contactPhone);
              },
              icon: const Icon(Icons.call_outlined, size: 17),
              label: const Text('Call'),
            ),
          if (tag.status != 'LOST_FOUND' && tag.status != 'CLAIMED')
            TextButton(
              onPressed: () async {
                Navigator.pop(ctx);
                await _setLuggageStatus(tag, 'LOST_FOUND');
              },
              child: const Text(
                'Lost & Found',
                style: TextStyle(color: AppColors.error),
              ),
            ),
          if (tag.status == 'CHECKED_IN')
            FilledButton.icon(
              onPressed: () async {
                Navigator.pop(ctx);
                await _setLuggageStatus(tag, 'LOADED');
              },
              style: FilledButton.styleFrom(backgroundColor: const Color(0xFF0284C7)),
              icon: const Icon(Icons.inventory_2_outlined, size: 17),
              label: const Text('Load in Bay'),
            )
          else if (tag.status == 'LOADED' || tag.status == 'LOST_FOUND')
            FilledButton.icon(
              onPressed: () async {
                Navigator.pop(ctx);
                await _setLuggageStatus(tag, 'CLAIMED');
              },
              style: FilledButton.styleFrom(backgroundColor: AppColors.success),
              icon: const Icon(Icons.verified_outlined, size: 17),
              label: const Text('Mark Claimed'),
            )
          else
            FilledButton(
              onPressed: () => Navigator.pop(ctx),
              child: const Text('Done'),
            ),
        ],
      ),
    );
  }

  Widget _buildLuggageTab(ConductorTripOverview overview, ColorScheme scheme) {
    final allTags = overview.luggageTags;
    final filtered = _luggageFilter == 'ALL'
        ? allTags
        : allTags.where((t) => t.status == _luggageFilter).toList();

    final toLoadCount = allTags.where((t) => t.status == 'CHECKED_IN').length;
    final inBayCount = allTags.where((t) => t.status == 'LOADED').length;
    final claimedCount = allTags.where((t) => t.status == 'CLAIMED').length;
    final lostCount = allTags.where((t) => t.status == 'LOST_FOUND').length;

    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 8),
          child: SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: Row(
              children: [
                ChoiceChip(
                  label: Text('All (${allTags.length})'),
                  selected: _luggageFilter == 'ALL',
                  onSelected: (_) => setState(() => _luggageFilter = 'ALL'),
                ),
                const SizedBox(width: 8),
                ChoiceChip(
                  label: Text('To Load ($toLoadCount)'),
                  selected: _luggageFilter == 'CHECKED_IN',
                  onSelected: (_) => setState(() => _luggageFilter = 'CHECKED_IN'),
                ),
                const SizedBox(width: 8),
                ChoiceChip(
                  label: Text('In Bay ($inBayCount)'),
                  selected: _luggageFilter == 'LOADED',
                  onSelected: (_) => setState(() => _luggageFilter = 'LOADED'),
                ),
                const SizedBox(width: 8),
                ChoiceChip(
                  label: Text('Claimed ($claimedCount)'),
                  selected: _luggageFilter == 'CLAIMED',
                  onSelected: (_) => setState(() => _luggageFilter = 'CLAIMED'),
                ),
                const SizedBox(width: 8),
                ChoiceChip(
                  label: Text('Lost ($lostCount)'),
                  selected: _luggageFilter == 'LOST_FOUND',
                  onSelected: (_) => setState(() => _luggageFilter = 'LOST_FOUND'),
                ),
              ],
            ),
          ),
        ),
        Expanded(
          child: filtered.isEmpty
              ? Center(
                  child: Padding(
                    padding: const EdgeInsets.all(24),
                    child: Text(
                      allTags.isEmpty
                          ? 'No passenger luggage tags registered yet. Ask passengers to tap "Luggage QR" in My Bookings or scan a LUG-... tag.'
                          : 'No luggage tags match this status filter.',
                      textAlign: TextAlign.center,
                      style: TextStyle(color: scheme.onSurfaceVariant),
                    ),
                  ),
                )
              : ListView.separated(
                  padding: const EdgeInsets.fromLTRB(16, 4, 16, 20),
                  itemCount: filtered.length,
                  separatorBuilder: (_, __) => const SizedBox(height: 10),
                  itemBuilder: (context, idx) {
                    final tag = filtered[idx];
                    final statusColor = _luggageStatusColor(tag.status);
                    return Container(
                      padding: const EdgeInsets.all(14),
                      decoration: BoxDecoration(
                        color: scheme.surface,
                        borderRadius: BorderRadius.circular(18),
                        border: Border.all(color: scheme.outline),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Container(
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 9,
                                  vertical: 4,
                                ),
                                decoration: BoxDecoration(
                                  color: AppColors.primaryCharcoal,
                                  borderRadius: BorderRadius.circular(8),
                                ),
                                child: Text(
                                  tag.tagCode,
                                  style: const TextStyle(
                                    color: Colors.white,
                                    fontWeight: FontWeight.w800,
                                    fontSize: 11.5,
                                  ),
                                ),
                              ),
                              const SizedBox(width: 8),
                              Expanded(
                                child: Text(
                                  tag.description,
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(
                                    fontWeight: FontWeight.w700,
                                    fontSize: 14,
                                  ),
                                ),
                              ),
                              Container(
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 8,
                                  vertical: 3,
                                ),
                                decoration: BoxDecoration(
                                  color: statusColor.withValues(alpha: 0.14),
                                  borderRadius: BorderRadius.circular(999),
                                ),
                                child: Text(
                                  _luggageStatusLabel(tag.status),
                                  style: TextStyle(
                                    fontSize: 10,
                                    fontWeight: FontWeight.w800,
                                    color: statusColor,
                                  ),
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 6),
                          Text(
                            '${tag.passengerName} • Seats: ${tag.seatNumbers.join(', ')} • PNR ${tag.pnr}',
                            style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600),
                          ),
                          const SizedBox(height: 2),
                          Text(
                            'Drop: ${tag.droppingPointName}',
                            style: TextStyle(fontSize: 12, color: scheme.onSurfaceVariant),
                          ),
                          const SizedBox(height: 10),
                          Wrap(
                            spacing: 8,
                            runSpacing: 6,
                            children: [
                              if (tag.status == 'CHECKED_IN')
                                FilledButton.icon(
                                  onPressed: () => _setLuggageStatus(tag, 'LOADED'),
                                  style: FilledButton.styleFrom(
                                    backgroundColor: const Color(0xFF0284C7),
                                    visualDensity: VisualDensity.compact,
                                  ),
                                  icon: const Icon(Icons.inventory_2_outlined, size: 15),
                                  label: const Text('Load in Bay'),
                                ),
                              if (tag.status == 'LOADED' || tag.status == 'LOST_FOUND')
                                FilledButton.icon(
                                  onPressed: () => _setLuggageStatus(tag, 'CLAIMED'),
                                  style: FilledButton.styleFrom(
                                    backgroundColor: AppColors.success,
                                    visualDensity: VisualDensity.compact,
                                  ),
                                  icon: const Icon(Icons.verified_outlined, size: 15),
                                  label: const Text('Mark Claimed'),
                                ),
                              if (tag.contactPhone.isNotEmpty)
                                OutlinedButton.icon(
                                  onPressed: () => _callPassenger(tag.contactPhone),
                                  style: OutlinedButton.styleFrom(
                                    visualDensity: VisualDensity.compact,
                                  ),
                                  icon: const Icon(Icons.call_outlined, size: 15),
                                  label: const Text('Call'),
                                ),
                              OutlinedButton.icon(
                                onPressed: () => _openChat(
                                  bookingId: tag.bookingId,
                                  pnr: tag.pnr,
                                  passengerName: tag.passengerName,
                                ),
                                style: OutlinedButton.styleFrom(
                                  visualDensity: VisualDensity.compact,
                                ),
                                icon: const Icon(Icons.chat_bubble_outline_rounded, size: 15),
                                label: const Text('Chat'),
                              ),
                              if (tag.status != 'LOST_FOUND' && tag.status != 'CLAIMED')
                                TextButton(
                                  onPressed: () => _setLuggageStatus(tag, 'LOST_FOUND'),
                                  child: const Text(
                                    'Lost & Found',
                                    style: TextStyle(color: AppColors.error),
                                  ),
                                ),
                            ],
                          ),
                        ],
                      ),
                    );
                  },
                ),
        ),
      ],
    );
  }
}

class _OverviewCountsBar extends StatelessWidget {
  const _OverviewCountsBar({required this.counts});

  final ConductorTripCounts counts;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Container(
      padding: const EdgeInsets.fromLTRB(12, 10, 12, 10),
      decoration: BoxDecoration(
        color: scheme.surface,
        border: Border(bottom: BorderSide(color: scheme.outline)),
      ),
      child: Row(
        children: [
          _StatChip(label: 'Booked', value: counts.bookedCount, color: scheme.onSurface),
          _StatChip(label: 'Came', value: counts.boardedCount, color: AppColors.success),
          _StatChip(label: 'Remaining', value: counts.remainingCount, color: AppColors.warning),
          _StatChip(
            label: 'Available',
            value: counts.availableCount,
            color: AppColors.accentRed,
          ),
        ],
      ),
    );
  }
}

class _StatChip extends StatelessWidget {
  const _StatChip({required this.label, required this.value, required this.color});

  final String label;
  final int value;
  final Color color;

  @override
  Widget build(BuildContext context) {
    return Expanded(
      child: Column(
        children: [
          Text(
            '$value',
            style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800, color: color),
          ),
          Text(
            label,
            style: TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: color),
          ),
        ],
      ),
    );
  }
}

class _VerifyResultCard extends StatelessWidget {
  const _VerifyResultCard({required this.result});

  final QrVerifyResult result;

  @override
  Widget build(BuildContext context) {
    final isAlready = result.alreadyBoarded;
    final tint = isAlready ? AppColors.warning : AppColors.success;
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: tint.withValues(alpha: 0.1),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: tint),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            isAlready
                ? 'Already Boarded • PNR ${result.pnr}'
                : 'Verified & Boarded • PNR ${result.pnr}',
            style: TextStyle(fontWeight: FontWeight.w800, color: tint, fontSize: 15),
          ),
          const SizedBox(height: 6),
          Text('Pickup: ${result.boardingPoint} → Drop: ${result.droppingPoint}'),
          Text('Phone: ${result.contactPhone}'),
          const SizedBox(height: 8),
          ...result.seats.map((s) {
            return Text(
              '• Seat ${s['seatNumber']} — ${s['passengerName']} (${s['boardingStatus']})',
              style: const TextStyle(fontWeight: FontWeight.w600),
            );
          }),
        ],
      ),
    );
  }
}

class _ConductorSeatTile extends StatelessWidget {
  const _ConductorSeatTile({required this.seat, required this.onTap});

  final ConductorSeatItem seat;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final isSleeper = seat.seatType == 'SLEEPER';
    Color fill = Colors.white;
    Color border = AppColors.silverGrey;
    Color fg = AppColors.primaryText;
    String sub = 'Open';

    switch (seat.conductorStatus) {
      case 'BOARDED':
        fill = AppColors.success;
        border = AppColors.success;
        fg = Colors.white;
        sub = 'Came';
        break;
      case 'REMAINING':
        fill = AppColors.warning.withValues(alpha: 0.24);
        border = AppColors.warning;
        fg = const Color(0xFF7A4E00);
        sub = 'Wait';
        break;
      case 'NO_SHOW':
        fill = AppColors.error.withValues(alpha: 0.18);
        border = AppColors.error;
        fg = AppColors.error;
        sub = 'NoShow';
        break;
      case 'LOCKED':
        fill = AppColors.lightSilver;
        border = AppColors.silverGrey;
        fg = AppColors.secondaryText;
        sub = 'Hold';
        break;
      default:
        sub = '₹${seat.price.round()}';
    }

    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(10),
      child: Container(
        width: isSleeper ? 58 : 48,
        height: isSleeper ? 74 : 48,
        padding: const EdgeInsets.all(4),
        decoration: BoxDecoration(
          color: fill,
          borderRadius: BorderRadius.circular(10),
          border: Border.all(color: border, width: 1.5),
        ),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Text(
              seat.seatNumber,
              style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w800, color: fg),
            ),
            Text(
              sub,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(fontSize: 9.5, fontWeight: FontWeight.w700, color: fg),
            ),
          ],
        ),
      ),
    );
  }
}

class _MapLegendDot extends StatelessWidget {
  const _MapLegendDot({
    required this.color,
    required this.border,
    required this.label,
  });

  final Color color;
  final Color border;
  final String label;

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Container(
          width: 13,
          height: 13,
          decoration: BoxDecoration(
            color: color,
            borderRadius: BorderRadius.circular(4),
            border: Border.all(color: border, width: 1.4),
          ),
        ),
        const SizedBox(width: 5),
        Text(label, style: const TextStyle(fontSize: 11.5)),
      ],
    );
  }
}
