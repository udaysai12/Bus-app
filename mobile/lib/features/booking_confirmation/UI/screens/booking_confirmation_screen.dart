import 'package:flutter/material.dart';
import '../../../../app/routes/app_navigator.dart';
import '../../../../app/routes/route_names.dart';
import '../../../../core/utils/ticket_document_service.dart';
import '../../../../core/widgets/app_button.dart';
import '../../../../core/widgets/common_app_bar.dart';
import '../../../../core/widgets/common_scaffold.dart';
import '../../../../core/widgets/motion_widgets.dart';
import '../../../../core/widgets/show_snack_bar.dart';
import '../widgets/booking_confirmation_widgets.dart';

class BookingConfirmationScreen extends StatefulWidget {
  const BookingConfirmationScreen({super.key, required this.booking});

  final Map<String, dynamic> booking;

  @override
  State<BookingConfirmationScreen> createState() => _BookingConfirmationScreenState();
}

class _BookingConfirmationScreenState extends State<BookingConfirmationScreen> {
  bool _savingPdf = false;
  bool _sharingPdf = false;

  Future<void> _downloadOrPrintPdf() async {
    if (_savingPdf) return;
    setState(() => _savingPdf = true);
    try {
      await TicketDocumentService.saveOrPrintTicket(widget.booking);
    } catch (e) {
      ShowSnackBar.error('Unable to prepare ticket PDF: $e');
    } finally {
      if (mounted) setState(() => _savingPdf = false);
    }
  }

  Future<void> _shareTicket() async {
    if (_sharingPdf) return;
    setState(() => _sharingPdf = true);
    try {
      await TicketDocumentService.shareTicketDocument(widget.booking);
    } catch (e) {
      ShowSnackBar.error('Unable to share ticket PDF: $e');
    } finally {
      if (mounted) setState(() => _sharingPdf = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final pnr = widget.booking['pnr']?.toString() ?? '';
    final ref = widget.booking['bookingRef']?.toString() ?? '';
    final total = (widget.booking['totalAmount'] as num?)?.toDouble() ?? 0;

    return CommonScaffold(
      appBar: const CommonAppBar(title: 'Booking Confirmed', automaticallyImplyLeading: false),
      body: Column(
        children: [
          Expanded(
            child: ListView(
              padding: const EdgeInsets.fromLTRB(16, 10, 16, 24),
              children: [
                PhonePeSuccessAnimation(
                  amount: total,
                  pnr: pnr,
                  bookingRef: ref,
                ),
                const SizedBox(height: 20),
                AnimatedStaggerItem(
                  index: 1,
                  child: ConfirmationTicketCard(booking: widget.booking),
                ),
                const SizedBox(height: 14),
                AnimatedStaggerItem(
                  index: 2,
                  child: TicketQrCard(
                    pnr: pnr,
                    qrToken: widget.booking['qrToken']?.toString(),
                  ),
                ),
                const SizedBox(height: 14),
                AnimatedStaggerItem(
                  index: 2,
                  child: Row(
                    children: [
                      Expanded(
                        child: OutlinedButton.icon(
                          onPressed: _savingPdf ? null : _downloadOrPrintPdf,
                          icon: _savingPdf
                              ? const SizedBox(
                                  width: 16,
                                  height: 16,
                                  child: CircularProgressIndicator(strokeWidth: 2),
                                )
                              : const Icon(Icons.picture_as_pdf_outlined, size: 18),
                          label: Text(_savingPdf ? 'Saving...' : 'Save PDF'),
                          style: OutlinedButton.styleFrom(
                            padding: const EdgeInsets.symmetric(vertical: 14),
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(16),
                            ),
                            side: BorderSide(color: scheme.outline),
                          ),
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: OutlinedButton.icon(
                          onPressed: _sharingPdf ? null : _shareTicket,
                          icon: _sharingPdf
                              ? const SizedBox(
                                  width: 16,
                                  height: 16,
                                  child: CircularProgressIndicator(strokeWidth: 2),
                                )
                              : const Icon(Icons.share_outlined, size: 18),
                          label: Text(_sharingPdf ? 'Sharing...' : 'Share Ticket'),
                          style: OutlinedButton.styleFrom(
                            padding: const EdgeInsets.symmetric(vertical: 14),
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(16),
                            ),
                            side: BorderSide(color: scheme.outline),
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 14),
                Card(
                  child: ListTile(
                    leading: const Icon(Icons.swap_horiz_rounded),
                    title: const Text(
                      'Need a return ticket?',
                      style: TextStyle(fontWeight: FontWeight.w700),
                    ),
                    subtitle: const Text('Search reverse route schedules & smart return options'),
                    trailing: const Icon(Icons.chevron_right_rounded),
                    onTap: () => AppNavigator.resetRoot(context, AppRoutes.home),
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
              child: AppButton(
                label: 'Go to My Bookings',
                icon: Icons.confirmation_number_outlined,
                onPressed: () => AppNavigator.resetRoot(context, AppRoutes.myBookings),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
