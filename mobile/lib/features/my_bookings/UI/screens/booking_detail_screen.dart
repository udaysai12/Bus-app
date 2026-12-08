import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import '../../../../app/routes/route_names.dart';
import '../../../../core/di/injection_container.dart';
import '../../../../core/extensions/datetime_extension.dart';
import '../../../../core/network/api_endpoints.dart';
import '../../../../core/network/dio_client.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/utils/formatters.dart';
import '../../../../core/utils/ticket_document_service.dart';
import '../../../../core/widgets/app_button.dart';
import '../../../../core/widgets/common_app_bar.dart';
import '../../../../core/widgets/common_scaffold.dart';
import '../../../../core/widgets/show_snack_bar.dart';

class BookingDetailScreen extends StatefulWidget {
  const BookingDetailScreen({super.key, required this.booking});

  final Map<String, dynamic> booking;

  @override
  State<BookingDetailScreen> createState() => _BookingDetailScreenState();
}

class _BookingDetailScreenState extends State<BookingDetailScreen> {
  Map<String, dynamic>? _tracking;
  bool _loadingTrack = false;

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

  @override
  Widget build(BuildContext context) {
    final b = widget.booking;
    final status = b['status']?.toString() ?? '';
    final canCancel = status == 'CONFIRMED' || status == 'PARTIALLY_CANCELLED';
    final schedule = b['schedule'] as Map<String, dynamic>? ?? const {};
    final route = schedule['route'] as Map<String, dynamic>? ?? const {};
    final origin = (route['originCity'] as Map<String, dynamic>?)?['name'] ?? '';
    final dest = (route['destinationCity'] as Map<String, dynamic>?)?['name'] ?? '';
    final seats = (b['seats'] as List<dynamic>? ?? const []);
    final dep = DateTime.tryParse(schedule['departureTime']?.toString() ?? '')?.toLocal();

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
                  Text('Status: $status',
                      style: const TextStyle(fontWeight: FontWeight.w700, color: AppColors.accentRed)),
                  const Divider(height: 20),
                  ...seats.whereType<Map>().map((m) {
                    final seatMap = m['seat'];
                    final paxMap = m['passenger'];
                    final seatNo = seatMap is Map ? seatMap['seatNumber']?.toString() ?? '' : '';
                    final pax = paxMap is Map ? paxMap['fullName']?.toString() ?? '' : '';
                    return Padding(
                      padding: const EdgeInsets.symmetric(vertical: 3),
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
                          Text(m['status']?.toString() ?? ''),
                        ],
                      ),
                    );
                  }),
                  const Divider(height: 20),
                  Text(
                    'Amount: ${AppFormatters.currencyExact((b['totalAmount'] as num?)?.toDouble() ?? 0)}',
                    style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 16),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 14),
          if (_tracking != null)
            Card(
              margin: const EdgeInsets.only(bottom: 14),
              child: ListTile(
                leading: const Icon(Icons.gps_fixed, color: AppColors.success),
                title: Text('Live Bus Status: ${_tracking!['status']}'),
                subtitle: Text('Next stop: ${_tracking!['nextStop']}'),
              ),
            ),
          AppButton(
            label: 'Track Live Bus Location',
            isPrimary: false,
            isLoading: _loadingTrack,
            icon: Icons.my_location,
            onPressed: _fetchTracking,
          ),
          const SizedBox(height: 10),
          AppButton(
            label: 'Save / Print E-Ticket PDF',
            isOutlined: true,
            icon: Icons.picture_as_pdf_outlined,
            onPressed: _saveTicketPdf,
          ),
          const SizedBox(height: 10),
          AppButton(
            label: 'Share E-Ticket PDF',
            isOutlined: true,
            icon: Icons.share_outlined,
            onPressed: _shareTicketPdf,
          ),
          if (canCancel) ...[
            const SizedBox(height: 10),
            AppButton(
              label: 'Cancel Ticket / Seats',
              icon: Icons.cancel_outlined,
              onPressed: () async {
                final done = await context.push<bool>(AppRoutes.cancellation, extra: b);
                if (done == true && context.mounted) context.pop();
              },
            ),
          ],
        ],
      ),
    );
  }
}
