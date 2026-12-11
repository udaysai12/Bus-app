import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../../app/routes/app_navigator.dart';
import '../../../../app/routes/route_names.dart';
import '../../../../core/di/injection_container.dart';
import '../../../../core/extensions/datetime_extension.dart';
import '../../../../core/network/api_endpoints.dart';
import '../../../../core/network/dio_client.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/utils/formatters.dart';
import '../../../../core/utils/ticket_document_service.dart';
import '../../../../core/widgets/common_app_bar.dart';
import '../../../../core/widgets/common_scaffold.dart';
import '../../../../core/widgets/show_snack_bar.dart';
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
  bool _loadingTrack = false;
  bool _resumingPayment = false;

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
                  Text(
                    'Amount: ${AppFormatters.currencyExact(totalAmount)}',
                    style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 16),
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
          if (_tracking != null)
            Card(
              margin: const EdgeInsets.only(bottom: 14),
              child: ListTile(
                leading: const Icon(Icons.gps_fixed, color: AppColors.success),
                title: Text('Live Bus Status: ${_tracking!['status']}'),
                subtitle: Text('Next stop: ${_tracking!['nextStop']}'),
              ),
            ),
          BookingDetailActionRow(actions: actions),
        ],
      ),
    );
  }
}
