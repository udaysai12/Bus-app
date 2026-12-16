import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:qr_flutter/qr_flutter.dart';
import '../../../../app/routes/app_navigator.dart';
import '../../../../app/routes/route_names.dart';
import '../../../../core/di/injection_container.dart';
import '../../../../core/extensions/datetime_extension.dart';
import '../../../../core/network/api_endpoints.dart';
import '../../../../core/network/dio_client.dart';
import '../../../../core/services/destination_alert_service.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/utils/formatters.dart';
import '../../../../core/utils/ticket_document_service.dart';
import '../../../../core/widgets/common_app_bar.dart';
import '../../../../core/widgets/common_scaffold.dart';
import '../../../../core/widgets/live_bus_osm_map.dart';
import '../../../../core/widgets/show_snack_bar.dart';
import '../../../booking_confirmation/booking_confirmation.dart';
import '../../../booking_summary/booking_summary.dart';
import '../widgets/booking_detail_widgets.dart';

class BookingDetailScreen extends ConsumerStatefulWidget {
  const BookingDetailScreen({super.key, required this.booking});

  final Map<String, dynamic> booking;

  @override
  ConsumerState<BookingDetailScreen> createState() => _BookingDetailScreenState();
}

class _BookingDetailScreenState extends ConsumerState<BookingDetailScreen> {
  Map<String, dynamic>? _tracking;
  Map<String, dynamic>? _crew;
  bool _loadingTrack = false;
  bool _loadingCrew = false;
  bool _resendingTicket = false;
  bool _resumingPayment = false;

  Future<void> _fetchCrew() async {
    final bookingId = widget.booking['id']?.toString() ?? '';
    if (bookingId.isEmpty || _loadingCrew) return;
    setState(() => _loadingCrew = true);
    try {
      final res = await sl<DioClient>().get(ApiEndpoints.bookingCrew(bookingId));
      if (mounted) {
        setState(() {
          _crew = res['data'] as Map<String, dynamic>?;
          _loadingCrew = false;
        });
      }
    } catch (e) {
      if (mounted) setState(() => _loadingCrew = false);
      ShowSnackBar.error(e.toString());
    }
  }

  Future<void> _initiateMaskedCall(String role) async {
    final bookingId = widget.booking['id']?.toString() ?? '';
    if (bookingId.isEmpty) return;
    try {
      final res = await sl<DioClient>().post(
        ApiEndpoints.bookingMaskedCall(bookingId),
        data: {'targetRole': role},
      );
      final data = res['data'] as Map<String, dynamic>? ?? const {};
      if (!mounted) return;
      await showDialog<void>(
        context: context,
        builder: (ctx) => AlertDialog(
          title: const Text('Masked Voice Bridge'),
          content: Text(
            'Calling ${data['targetName'] ?? role} via dispatch bridge ${data['bridgeNumber'] ?? ''}.\n\n'
            'Recipient shown: ${data['maskedRecipient'] ?? 'Protected'}\n'
            '${data['notice'] ?? 'Your personal phone number remains hidden.'}',
          ),
          actions: [
            TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Done')),
          ],
        ),
      );
    } catch (e) {
      ShowSnackBar.error(e.toString());
    }
  }

  Future<void> _resendSmsWhatsapp() async {
    final bookingId = widget.booking['id']?.toString() ?? '';
    if (bookingId.isEmpty || _resendingTicket) return;
    setState(() => _resendingTicket = true);
    try {
      await sl<DioClient>().post(
        ApiEndpoints.bookingResendTicket(bookingId),
        data: {'channels': ['SMS', 'WHATSAPP']},
      );
      ShowSnackBar.success('E-ticket dispatched via SMS & WhatsApp');
    } catch (e) {
      ShowSnackBar.error(e.toString());
    } finally {
      if (mounted) setState(() => _resendingTicket = false);
    }
  }

  Future<void> _fetchTracking() async {
    final scheduleId = widget.booking['scheduleId']?.toString();
    if (scheduleId == null) return;
    setState(() => _loadingTrack = true);
    try {
      final res = await sl<DioClient>().get(ApiEndpoints.scheduleTracking(scheduleId));
      if (mounted) {
        setState(() {
          _tracking = res['data'] as Map<String, dynamic>?;
          _loadingTrack = false;
        });
      }
    } catch (e) {
      if (mounted) setState(() => _loadingTrack = false);
      ShowSnackBar.error(e.toString());
    }
  }

  Future<void> _saveTicketPdf() async {
    try {
      await TicketDocumentService.saveOrPrintTicket(widget.booking);
    } catch (e) {
      ShowSnackBar.error(e.toString());
    }
  }

  Future<void> _shareTicketPdf() async {
    try {
      await TicketDocumentService.shareTicketDocument(widget.booking);
    } catch (e) {
      ShowSnackBar.error(e.toString());
    }
  }

  Future<void> _shareLiveJourneyLink() async {
    final bookingId = widget.booking['id']?.toString() ?? '';
    if (bookingId.isEmpty) return;
    try {
      final res = await sl<DioClient>().post(ApiEndpoints.shareJourney(bookingId));
      final data = res['data'] as Map<String, dynamic>? ?? const {};
      final token = data['token']?.toString() ?? '';
      final shareUrl = data['sharePath']?.toString() ?? '/journey-share/$token';
      await Clipboard.setData(ClipboardData(text: shareUrl));
      ShowSnackBar.success('Live journey link copied: $shareUrl');
    } catch (e) {
      ShowSnackBar.error(e.toString());
    }
  }

  String _luggageStatusLabel(String raw) {
    switch (raw.toUpperCase()) {
      case 'LOADED':
        return 'Loaded in Bay';
      case 'CLAIMED':
        return 'Claimed';
      case 'LOST_FOUND':
        return 'Lost & Found';
      default:
        return 'Ready to Load';
    }
  }

  Color _luggageStatusColor(String raw) {
    switch (raw.toUpperCase()) {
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

  Future<void> _openLuggageTags() async {
    final bookingId = widget.booking['id']?.toString() ?? '';
    if (bookingId.isEmpty) return;
    try {
      final client = sl<DioClient>();
      var res = await client.get(ApiEndpoints.bookingLuggageTags(bookingId));
      var tags = (res['data'] as List<dynamic>? ?? const [])
          .whereType<Map<String, dynamic>>()
          .toList();
      if (tags.isEmpty) {
        final created = await client.post(
          ApiEndpoints.bookingLuggageTags(bookingId),
          data: {'description': 'Checked Baggage'},
        );
        final item = created['data'] as Map<String, dynamic>?;
        if (item != null) tags = [item];
      }
      if (!mounted || tags.isEmpty) return;

      final descCtrl = TextEditingController();
      var selectedIdx = 0;
      var adding = false;

      await showDialog<void>(
        context: context,
        builder: (ctx) => StatefulBuilder(
          builder: (ctx, setDialogState) {
            if (selectedIdx >= tags.length) selectedIdx = 0;
            final activeTag = tags[selectedIdx];
            final tagCode = activeTag['tagCode']?.toString() ?? '';
            final desc = activeTag['description']?.toString() ?? 'Checked Baggage';
            final status = activeTag['status']?.toString() ?? 'CHECKED_IN';
            final statusColor = _luggageStatusColor(status);

            return Dialog(
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(24)),
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 340),
                child: SingleChildScrollView(
                  padding: const EdgeInsets.fromLTRB(20, 18, 20, 14),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text(
                            'Luggage QR Tags (${tags.length})',
                            style: Theme.of(ctx).textTheme.titleLarge,
                          ),
                          IconButton(
                            tooltip: 'Refresh status',
                            onPressed: () async {
                              try {
                                final fresh = await client.get(
                                  ApiEndpoints.bookingLuggageTags(bookingId),
                                );
                                final next = (fresh['data'] as List<dynamic>? ?? const [])
                                    .whereType<Map<String, dynamic>>()
                                    .toList();
                                if (ctx.mounted && next.isNotEmpty) {
                                  setDialogState(() => tags = next);
                                }
                              } catch (_) {}
                            },
                            icon: const Icon(Icons.refresh_rounded, size: 20),
                          ),
                        ],
                      ),
                      if (tags.length > 1) ...[
                        const SizedBox(height: 6),
                        SingleChildScrollView(
                          scrollDirection: Axis.horizontal,
                          child: Row(
                            children: List.generate(tags.length, (idx) {
                              final label = tags[idx]['description']?.toString() ??
                                  'Bag ${idx + 1}';
                              return Padding(
                                padding: const EdgeInsets.only(right: 6),
                                child: ChoiceChip(
                                  label: Text(
                                    label,
                                    style: const TextStyle(fontSize: 11.5),
                                  ),
                                  selected: selectedIdx == idx,
                                  onSelected: (_) =>
                                      setDialogState(() => selectedIdx = idx),
                                ),
                              );
                            }),
                          ),
                        ),
                      ],
                      const SizedBox(height: 10),
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                        decoration: BoxDecoration(
                          color: statusColor.withValues(alpha: 0.14),
                          borderRadius: BorderRadius.circular(999),
                        ),
                        child: Text(
                          _luggageStatusLabel(status),
                          style: TextStyle(
                            fontSize: 11.5,
                            fontWeight: FontWeight.w700,
                            color: statusColor,
                          ),
                        ),
                      ),
                      const SizedBox(height: 12),
                      Container(
                        padding: const EdgeInsets.all(10),
                        decoration: BoxDecoration(
                          color: Colors.white,
                          borderRadius: BorderRadius.circular(14),
                          border: Border.all(color: Theme.of(ctx).colorScheme.outline),
                        ),
                        child: SizedBox(
                          width: 156,
                          height: 156,
                          child: QrImageView(
                            data: tagCode,
                            version: QrVersions.auto,
                            size: 156,
                            backgroundColor: Colors.white,
                          ),
                        ),
                      ),
                      const SizedBox(height: 10),
                      Text(
                        tagCode,
                        style: const TextStyle(fontWeight: FontWeight.w800),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        desc,
                        style: TextStyle(
                          fontSize: 12.5,
                          color: Theme.of(ctx).colorScheme.onSurfaceVariant,
                        ),
                      ),
                      const SizedBox(height: 6),
                      const Text(
                        'Show this QR to the conductor when loading your bag and again when collecting it at drop-off.',
                        textAlign: TextAlign.center,
                        style: TextStyle(fontSize: 11.5),
                      ),
                      const SizedBox(height: 12),
                      Row(
                        children: [
                          Expanded(
                            child: TextField(
                              controller: descCtrl,
                              decoration: const InputDecoration(
                                isDense: true,
                                hintText: 'Add bag (e.g. Red Suitcase)',
                                contentPadding: EdgeInsets.symmetric(
                                  horizontal: 10,
                                  vertical: 10,
                                ),
                              ),
                            ),
                          ),
                          const SizedBox(width: 8),
                          FilledButton(
                            onPressed: adding
                                ? null
                                : () async {
                                    setDialogState(() => adding = true);
                                    try {
                                      final label = descCtrl.text.trim().isEmpty
                                          ? 'Checked Baggage #${tags.length + 1}'
                                          : descCtrl.text.trim();
                                      final created = await client.post(
                                        ApiEndpoints.bookingLuggageTags(bookingId),
                                        data: {'description': label},
                                      );
                                      final item =
                                          created['data'] as Map<String, dynamic>?;
                                      if (ctx.mounted && item != null) {
                                        descCtrl.clear();
                                        setDialogState(() {
                                          tags = [item, ...tags];
                                          selectedIdx = 0;
                                        });
                                      }
                                    } finally {
                                      if (ctx.mounted) {
                                        setDialogState(() => adding = false);
                                      }
                                    }
                                  },
                            child: Text(adding ? '...' : '+ Add'),
                          ),
                        ],
                      ),
                      const SizedBox(height: 10),
                      Align(
                        alignment: Alignment.centerRight,
                        child: TextButton(
                          onPressed: () => Navigator.pop(ctx),
                          child: const Text('Close'),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            );
          },
        ),
      );
      descCtrl.dispose();
    } catch (e) {
      ShowSnackBar.error(e.toString());
    }
  }

  Future<void> _openRescheduleInfo() async {
    final bookingId = widget.booking['id']?.toString() ?? '';
    final schedule = widget.booking['schedule'] as Map<dynamic, dynamic>? ?? const {};
    final route = schedule['route'] as Map<dynamic, dynamic>? ?? const {};
    final originId = route['originCityId']?.toString() ?? route['originCity']?['id']?.toString() ?? '';
    final destId = route['destinationCityId']?.toString() ?? route['destinationCity']?['id']?.toString() ?? '';
    if (bookingId.isEmpty) return;
    try {
      final res = await sl<DioClient>().get(
        ApiEndpoints.busesSearch,
        query: {
          if (originId.isNotEmpty) 'originCityId': originId,
          if (destId.isNotEmpty) 'destinationCityId': destId,
        },
      );
      final options = (res['data'] as List<dynamic>? ?? const [])
          .whereType<Map<String, dynamic>>()
          .where((s) => s['id']?.toString() != schedule['id']?.toString())
          .take(5)
          .toList();
      if (!mounted) return;
      if (options.isEmpty) {
        ShowSnackBar.info('No alternate schedules available for reschedule on this route.');
        return;
      }
      await showModalBottomSheet<void>(
        context: context,
        showDragHandle: true,
        builder: (ctx) => ListView(
          shrinkWrap: true,
          padding: const EdgeInsets.fromLTRB(16, 4, 16, 20),
          children: [
            const Text(
              'Reschedule to Alternate Departure',
              style: TextStyle(fontWeight: FontWeight.w800, fontSize: 16),
            ),
            const SizedBox(height: 10),
            for (final opt in options)
              ListTile(
                title: Text('${opt['bus']?['name'] ?? 'Coach'} • ₹${opt['startingFare'] ?? opt['baseFare']}'),
                subtitle: Text(
                  DateTime.tryParse(opt['departureTime']?.toString() ?? '')?.toLocal().formattedDayDate ??
                      '',
                ),
                trailing: FilledButton(
                  onPressed: () async {
                    Navigator.pop(ctx);
                    try {
                      final seatRes = await sl<DioClient>()
                          .get(ApiEndpoints.scheduleSeats(opt['id'].toString()));
                      final freeSeats = (seatRes['data']?['seats'] as List<dynamic>? ?? const [])
                          .whereType<Map<String, dynamic>>()
                          .where((s) => s['availability'] == 'AVAILABLE')
                          .toList();
                      final needed = (widget.booking['seats'] as List<dynamic>? ?? const []).length;
                      if (freeSeats.length < needed) {
                        ShowSnackBar.error('Not enough free seats on that coach.');
                        return;
                      }
                      await sl<DioClient>().post(
                        ApiEndpoints.rescheduleBooking(bookingId),
                        data: {
                          'newScheduleId': opt['id'].toString(),
                          'seatIds': freeSeats.take(needed).map((s) => s['id']).toList(),
                        },
                      );
                      if (mounted) {
                        ShowSnackBar.success('Ticket rescheduled cleanly!');
                        context.pop();
                      }
                    } catch (err) {
                      ShowSnackBar.error(err.toString());
                    }
                  },
                  child: const Text('Switch'),
                ),
              ),
          ],
        ),
      );
    } catch (e) {
      ShowSnackBar.error(e.toString());
    }
  }

  Future<void> _continuePendingPayment() async {
    if (_resumingPayment) return;
    setState(() => _resumingPayment = true);
    final ok = await ref
        .read(checkoutProvider.notifier)
        .resumePendingBookingPayment(widget.booking);
    if (!mounted) return;
    setState(() => _resumingPayment = false);
    if (ok) {
      await AppNavigator.push(context, AppRoutes.payment);
      if (mounted) context.pop();
    } else {
      ShowSnackBar.error(
        ref.read(checkoutProvider).errorMessage ?? 'Unable to resume payment',
      );
    }
  }

  String _resolvePassengerName(Map<dynamic, dynamic> seatEntry, List<dynamic> passengers) {
    final paxMap = seatEntry['passenger'];
    if (paxMap is Map && (paxMap['fullName']?.toString().trim().isNotEmpty ?? false)) {
      return paxMap['fullName'].toString().trim();
    }
    final passengerId = seatEntry['passengerId']?.toString();
    if (passengerId != null && passengerId.isNotEmpty) {
      for (final p in passengers.whereType<Map>()) {
        if (p['id']?.toString() == passengerId &&
            (p['fullName']?.toString().trim().isNotEmpty ?? false)) {
          return p['fullName'].toString().trim();
        }
      }
    }
    return 'Traveler';
  }

  @override
  Widget build(BuildContext context) {
    final b = widget.booking;
    final rawStatus = b['status']?.toString().toUpperCase() ?? '';
    final seats = (b['seats'] as List<dynamic>? ?? const []);
    final passengers = (b['passengers'] as List<dynamic>? ?? const []);
    final seatMaps = seats.whereType<Map>().toList();
    final hasActiveConfirmedSeats =
        seatMaps.any((m) => m['status']?.toString().toUpperCase() == 'CONFIRMED');
    final allSeatsCancelled = seatMaps.isNotEmpty &&
        seatMaps.every((m) => m['status']?.toString().toUpperCase() == 'CANCELLED');
    final schedule = b['schedule'] as Map<String, dynamic>? ?? const {};
    final bus = schedule['bus'] as Map<String, dynamic>? ?? const {};
    final op = bus['operator'] as Map<String, dynamic>? ?? const {};
    final busName = bus['name']?.toString() ?? '';
    final busNumber = bus['busNumber']?.toString() ?? '';
    final serviceNumber = bus['serviceNumber']?.toString() ?? '';
    final busModel = bus['busModel']?.toString() ?? '';
    final opName = op['name']?.toString() ?? '';
    final scheduleStatus = schedule['status']?.toString().toUpperCase() ?? '';
    final route = schedule['route'] as Map<String, dynamic>? ?? const {};
    final origin = (route['originCity'] as Map<String, dynamic>?)?['name'] ?? '';
    final dest = (route['destinationCity'] as Map<String, dynamic>?)?['name'] ?? '';
    final dep = DateTime.tryParse(schedule['departureTime']?.toString() ?? '')?.toLocal();
    final arrivalTime = DateTime.tryParse(schedule['arrivalTime']?.toString() ?? '')?.toLocal();
    final createdAt = DateTime.tryParse(b['createdAt']?.toString() ?? '')?.toLocal();
    final isJourneyCompleted = !allSeatsCancelled &&
        rawStatus != 'CANCELLED' &&
        rawStatus != 'FAILED' &&
        scheduleStatus != 'CANCELLED' &&
        (rawStatus == 'COMPLETED' ||
            scheduleStatus == 'COMPLETED' ||
            ((rawStatus == 'CONFIRMED' || rawStatus == 'PARTIALLY_CANCELLED') &&
                arrivalTime != null &&
                dep != null &&
                createdAt != null &&
                arrivalTime.isBefore(DateTime.now()) &&
                createdAt.isBefore(dep)));
    final status = allSeatsCancelled
        ? 'CANCELLED'
        : (isJourneyCompleted ? 'COMPLETED' : rawStatus);
    final isPendingPayment = status == 'PENDING_PAYMENT';
    final canCancel =
        (status == 'CONFIRMED' || status == 'PARTIALLY_CANCELLED') && hasActiveConfirmedSeats;
    final totalAmount = (b['totalAmount'] as num?)?.toDouble() ?? 0;
    final neutralAccent = Theme.of(context).colorScheme.onSurface;

    final actions = <BookingDetailActionItem>[
      BookingDetailActionItem(
        label: 'Track',
        icon: Icons.my_location_rounded,
        accent: neutralAccent,
        loading: _loadingTrack,
        onTap: _fetchTracking,
      ),
      BookingDetailActionItem(
        label: 'Save',
        icon: Icons.picture_as_pdf_outlined,
        accent: const Color(0xFF1D6CE0),
        onTap: _saveTicketPdf,
      ),
      BookingDetailActionItem(
        label: 'Share',
        icon: Icons.share_outlined,
        accent: AppColors.success,
        onTap: _shareTicketPdf,
      ),
      if (canCancel)
        BookingDetailActionItem(
          label: 'Cancel',
          icon: Icons.cancel_outlined,
          accent: AppColors.accentRed,
          onTap: () async {
            final done = await context.push<bool>(AppRoutes.cancellation, extra: b);
            if (done == true && context.mounted) context.pop();
          },
        ),
    ];

    return CommonScaffold(
      appBar: CommonAppBar(title: 'Ticket ${b['pnr'] ?? ''}'),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Card(
            margin: EdgeInsets.zero,
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('$origin → $dest', style: Theme.of(context).textTheme.titleLarge),
                  const SizedBox(height: 6),
                  if (dep != null) Text('Departure: ${dep.formattedDayDate} at ${dep.formattedTime}'),
                  Text(
                    'Status: $status',
                    style: TextStyle(
                      fontWeight: FontWeight.w700,
                      color: status == 'CANCELLED'
                          ? AppColors.error
                          : isPendingPayment
                              ? AppColors.warning
                              : AppColors.accentRed,
                    ),
                  ),
                  if (busName.isNotEmpty ||
                      busNumber.isNotEmpty ||
                      serviceNumber.isNotEmpty ||
                      opName.isNotEmpty) ...[
                    const SizedBox(height: 12),
                    Container(
                      width: double.infinity,
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        color: Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.04),
                        borderRadius: BorderRadius.circular(14),
                        border: Border.all(
                          color: Theme.of(context).colorScheme.outline.withValues(alpha: 0.7),
                        ),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          if (opName.isNotEmpty || busName.isNotEmpty)
                            Text(
                              [
                                if (opName.isNotEmpty) opName,
                                if (busName.isNotEmpty) busName,
                                if (busModel.isNotEmpty) busModel,
                              ].join(' • '),
                              style: const TextStyle(
                                fontWeight: FontWeight.w700,
                                fontSize: 13.5,
                              ),
                            ),
                          if (busNumber.isNotEmpty || serviceNumber.isNotEmpty) ...[
                            const SizedBox(height: 8),
                            Wrap(
                              spacing: 8,
                              runSpacing: 6,
                              children: [
                                if (busNumber.isNotEmpty)
                                  Container(
                                    padding: const EdgeInsets.symmetric(
                                      horizontal: 10,
                                      vertical: 4,
                                    ),
                                    decoration: BoxDecoration(
                                      color: AppColors.primaryCharcoal,
                                      borderRadius: BorderRadius.circular(8),
                                    ),
                                    child: Text(
                                      'Bus No: $busNumber',
                                      style: const TextStyle(
                                        color: Colors.white,
                                        fontSize: 11.5,
                                        fontWeight: FontWeight.w700,
                                      ),
                                    ),
                                  ),
                                if (serviceNumber.isNotEmpty)
                                  Container(
                                    padding: const EdgeInsets.symmetric(
                                      horizontal: 10,
                                      vertical: 4,
                                    ),
                                    decoration: BoxDecoration(
                                      color: AppColors.accentRed.withValues(alpha: 0.12),
                                      borderRadius: BorderRadius.circular(8),
                                    ),
                                    child: Text(
                                      'Service No: $serviceNumber',
                                      style: const TextStyle(
                                        color: AppColors.accentRed,
                                        fontSize: 11.5,
                                        fontWeight: FontWeight.w800,
                                      ),
                                    ),
                                  ),
                              ],
                            ),
                          ],
                        ],
                      ),
                    ),
                  ],
                  const Divider(height: 20),
                  ...seatMaps.map((m) {
                    final seatMap = m['seat'];
                    final seatNo = seatMap is Map ? seatMap['seatNumber']?.toString() ?? '' : '';
                    final pax = _resolvePassengerName(m, passengers);
                    final seatStatus = m['status']?.toString() ?? '';
                    final isSeatCancelled = seatStatus.toUpperCase() == 'CANCELLED';
                    return Padding(
                      padding: const EdgeInsets.symmetric(vertical: 4),
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Expanded(
                            child: Text(
                              'Seat $seatNo • $pax',
                              overflow: TextOverflow.ellipsis,
                            ),
                          ),
                          const SizedBox(width: 8),
                          Text(
                            seatStatus,
                            style: TextStyle(
                              fontWeight: FontWeight.w700,
                              fontSize: 12,
                              color: isSeatCancelled ? AppColors.error : AppColors.success,
                            ),
                          ),
                        ],
                      ),
                    );
                  }),
                  const Divider(height: 20),
                  Wrap(
                    spacing: 8,
                    runSpacing: 6,
                    crossAxisAlignment: WrapCrossAlignment.center,
                    children: [
                      Text(
                        'Amount: ${AppFormatters.currencyExact(totalAmount)}',
                        style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 16),
                      ),
                      if (b['insuranceOpted'] == true)
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                          decoration: BoxDecoration(
                            color: AppColors.success.withValues(alpha: 0.12),
                            borderRadius: BorderRadius.circular(8),
                          ),
                          child: Text(
                            b['insurancePolicyRef']?.toString().isNotEmpty == true
                                ? 'Insured • ${b['insurancePolicyRef']}'
                                : 'Travel Insured',
                            style: const TextStyle(
                              fontSize: 11,
                              fontWeight: FontWeight.w700,
                              color: AppColors.success,
                            ),
                          ),
                        ),
                    ],
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 14),
          if (isPendingPayment)
            PendingPaymentDetailBanner(
              amount: totalAmount,
              loading: _resumingPayment,
              onContinue: _continuePendingPayment,
            ),
          if ((status == 'CONFIRMED' || status == 'PARTIALLY_CANCELLED') &&
              hasActiveConfirmedSeats) ...[
            TicketQrCard(
              pnr: b['pnr']?.toString() ?? '',
              qrToken: b['qrToken']?.toString(),
            ),
            const SizedBox(height: 14),
          ],
          if ((status == 'CONFIRMED' || status == 'PARTIALLY_CANCELLED') &&
              (b['id']?.toString().isNotEmpty ?? false)) ...[
            Card(
              margin: const EdgeInsets.only(bottom: 14),
              child: ListTile(
                leading: CircleAvatar(
                  backgroundColor: AppColors.accentRed.withValues(alpha: 0.12),
                  child: const Icon(
                    Icons.chat_bubble_outline_rounded,
                    color: AppColors.accentRed,
                    size: 20,
                  ),
                ),
                title: const Text(
                  'Chat with Bus Conductor',
                  style: TextStyle(fontWeight: FontWeight.w700),
                ),
                subtitle: const Text('Ask about pickup stop, delay, or boarding help'),
                trailing: const Icon(Icons.chevron_right_rounded),
                onTap: () => AppNavigator.push(
                  context,
                  AppRoutes.tripChat,
                  extra: {
                    'bookingId': b['id']?.toString() ?? '',
                    'pnr': b['pnr']?.toString() ?? '',
                    'peerName': 'Bus Conductor',
                  },
                ),
              ),
            ),
            Card(
              margin: const EdgeInsets.only(bottom: 14),
              child: ListTile(
                leading: CircleAvatar(
                  backgroundColor: AppColors.success.withValues(alpha: 0.14),
                  child: const Icon(
                    Icons.notifications_active_rounded,
                    color: AppColors.success,
                    size: 20,
                  ),
                ),
                title: const Text(
                  'Destination Reach Alert & Vibration',
                  style: TextStyle(fontWeight: FontWeight.w700),
                ),
                subtitle: Text(
                  'Alerts with vibration when arriving at '
                  '${((b['droppingPoint'] as Map<String, dynamic>?)?['name']?.toString() ?? dest)}',
                ),
                trailing: TextButton(
                  onPressed: () async {
                    final dropName =
                        (b['droppingPoint'] as Map<String, dynamic>?)?['name']
                                ?.toString() ??
                            dest.toString();
                    await DestinationAlertService.showSystemAlert(
                      title: 'Destination Reached: $dropName',
                      body: '$busName ($busNumber) has reached $dropName. Collect your luggage.',
                      vibrate: true,
                    );
                    if (context.mounted) {
                      await DestinationAlertService.showAlertDialog(
                        context: context,
                        mode: 'REACHED',
                        title: 'Destination Reached: $dropName',
                        body:
                            '$busName ($busNumber) has reached $dropName. Please prepare to deboard with your luggage.',
                        stopName: dropName,
                        pnr: b['pnr']?.toString() ?? '',
                        busLabel: [busName, busNumber]
                            .where((e) => e.isNotEmpty)
                            .join(' • '),
                      );
                    }
                  },
                  child: const Text('Test Alert'),
                ),
              ),
            ),
            Padding(
              padding: const EdgeInsets.only(bottom: 14),
              child: Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  OutlinedButton.icon(
                    onPressed: _shareLiveJourneyLink,
                    icon: const Icon(Icons.share_location_rounded, size: 17),
                    label: const Text('Share Trip'),
                  ),
                  OutlinedButton.icon(
                    onPressed: _openLuggageTags,
                    icon: const Icon(Icons.luggage_outlined, size: 17),
                    label: const Text('Luggage QR'),
                  ),
                  OutlinedButton.icon(
                    onPressed: _resendingTicket ? null : _resendSmsWhatsapp,
                    icon: const Icon(Icons.sms_outlined, size: 17),
                    label: Text(_resendingTicket ? 'Sending...' : 'SMS / WhatsApp'),
                  ),
                  OutlinedButton.icon(
                    onPressed: _loadingCrew ? null : _fetchCrew,
                    icon: const Icon(Icons.badge_outlined, size: 17),
                    label: Text(_loadingCrew ? 'Loading Crew...' : 'Trip Crew & Call'),
                  ),
                  if (status == 'CONFIRMED')
                    OutlinedButton.icon(
                      onPressed: _openRescheduleInfo,
                      icon: const Icon(Icons.schedule_send_outlined, size: 17),
                      label: const Text('Reschedule'),
                    ),
                ],
              ),
            ),
          ],
          if (_crew != null)
            Card(
              margin: const EdgeInsets.only(bottom: 14),
              child: Padding(
                padding: const EdgeInsets.all(14),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        const Icon(Icons.badge_outlined, size: 18, color: AppColors.accentRed),
                        const SizedBox(width: 8),
                        const Expanded(
                          child: Text(
                            'Assigned Trip Crew (Privacy Protected)',
                            style: TextStyle(fontWeight: FontWeight.w800, fontSize: 13.5),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 8),
                    for (final entry in [
                      ('Conductor', 'CONDUCTOR', _crew!['conductor']),
                      ('Driver', 'DRIVER', _crew!['driver']),
                    ])
                      if (entry.$3 is Map<String, dynamic>)
                        Padding(
                          padding: const EdgeInsets.symmetric(vertical: 4),
                          child: Row(
                            children: [
                              Expanded(
                                child: Text(
                                  '${entry.$1}: ${(entry.$3 as Map)['name'] ?? 'Assigned'} (${(entry.$3 as Map)['maskedPhone'] ?? 'Protected'})',
                                  style: const TextStyle(fontSize: 12.5),
                                ),
                              ),
                              TextButton.icon(
                                onPressed: () => _initiateMaskedCall(entry.$2),
                                icon: const Icon(Icons.call_outlined, size: 16),
                                label: const Text('Masked Call'),
                              ),
                            ],
                          ),
                        )
                      else
                        Padding(
                          padding: const EdgeInsets.symmetric(vertical: 2),
                          child: Text(
                            '${entry.$1}: Not assigned yet',
                            style: TextStyle(
                              fontSize: 12,
                              color: Theme.of(context).colorScheme.onSurfaceVariant,
                            ),
                          ),
                        ),
                  ],
                ),
              ),
            ),
          if (_tracking != null) ...[
            LiveBusOsmMap(
              latitude: (_tracking!['latitude'] as num?)?.toDouble(),
              longitude: (_tracking!['longitude'] as num?)?.toDouble(),
              speedKmh: (_tracking!['speedKmh'] as num?)?.toDouble(),
              isStale: _tracking!['isStale'] == true,
              nextStop: _tracking!['nextStop']?.toString(),
              title: 'Live Bus Status: ${_tracking!['status']}',
              subtitle: _tracking!['staleWarning']?.toString() ??
                  'Next stop: ${_tracking!['nextStop']}',
              height: 210,
            ),
            const SizedBox(height: 14),
          ],
          BookingDetailActionRow(actions: actions),
        ],
      ),
    );
  }
}
