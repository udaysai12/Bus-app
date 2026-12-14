import 'dart:typed_data';
import 'package:pdf/pdf.dart';
import 'package:pdf/widgets.dart' as pw;
import 'package:printing/printing.dart';
import 'ticket_document_sections.dart';

abstract final class TicketDocumentService {
  static Future<Uint8List> buildTicketPdf(Map<String, dynamic> booking) async {
    final doc = pw.Document(
      title: 'LSD Travels E-Ticket ${booking['pnr'] ?? ''}',
      author: 'LSD Travels',
    );

    final pnr = booking['pnr']?.toString() ?? 'LSD';
    final bookingRef = booking['bookingRef']?.toString() ?? '-';
    final bookedAt = DateTime.tryParse(booking['createdAt']?.toString() ?? '') ?? DateTime.now();
    final bookedOn =
        '${TicketPdfTheme.dateStr(bookedAt)}, ${TicketPdfTheme.timeStr(bookedAt)}';
    final status = booking['status']?.toString() ?? 'CONFIRMED';

    final schedule = booking['schedule'] as Map<String, dynamic>? ?? const {};
    final bus = schedule['bus'] as Map<String, dynamic>? ?? const {};
    final op = bus['operator'] as Map<String, dynamic>? ?? const {};
    final route = schedule['route'] as Map<String, dynamic>? ?? const {};
    final origin = (route['originCity'] as Map<String, dynamic>?)?['name']?.toString() ?? 'Origin';
    final dest =
        (route['destinationCity'] as Map<String, dynamic>?)?['name']?.toString() ?? 'Destination';
    final dep = DateTime.tryParse(schedule['departureTime']?.toString() ?? '');
    final arr = DateTime.tryParse(schedule['arrivalTime']?.toString() ?? '');

    final boardingMap = booking['boardingPoint'] as Map<String, dynamic>?;
    final droppingMap = booking['droppingPoint'] as Map<String, dynamic>?;
    final seats = (booking['seats'] as List<dynamic>? ?? const []).whereType<Map>().toList();

    final seatListText = seats
        .map((s) => (s['seat'] is Map ? (s['seat'] as Map)['seatNumber']?.toString() : null) ?? '')
        .where((s) => s.isNotEmpty)
        .join(',');

    final qrPayload = 'LSD|$pnr|$bookingRef|$origin->$dest|SEATS:$seatListText';
    final isConfirmed = status == 'CONFIRMED' || status == 'COMPLETED';
    final statusColor = isConfirmed ? TicketPdfTheme.success : TicketPdfTheme.crimson;

    doc.addPage(
      pw.Page(
        pageFormat: PdfPageFormat.a4,
        margin: const pw.EdgeInsets.all(26),
        build: (_) => pw.Column(
          crossAxisAlignment: pw.CrossAxisAlignment.stretch,
          children: [
            buildTicketHeaderBanner(
              pnr: pnr,
              bookingRef: bookingRef,
              bookedOn: bookedOn,
              status: status,
              statusColor: statusColor,
            ),
            pw.SizedBox(height: 16),
            buildTicketJourneyCard(
              origin: origin,
              dest: dest,
              dep: dep,
              arr: arr,
              operatorName: op['name']?.toString() ?? 'LSD Travels',
              busName: bus['name']?.toString() ?? 'Luxury Coach',
              busNumber: bus['busNumber']?.toString() ?? '',
              serviceNumber: bus['serviceNumber']?.toString() ?? '',
            ),
            pw.SizedBox(height: 14),
            buildTicketPointsRow(boarding: boardingMap, dropping: droppingMap),
            pw.SizedBox(height: 14),
            buildTicketPassengersTable(seats),
            pw.SizedBox(height: 14),
            buildTicketBottomSummary(
              qrPayload: qrPayload,
              phone: booking['contactPhone']?.toString() ?? '-',
              email: booking['contactEmail']?.toString() ?? '-',
              baseFare: (booking['baseFare'] as num?) ?? 0,
              taxAmount: (booking['taxAmount'] as num?) ?? 0,
              convenienceFee: (booking['convenienceFee'] as num?) ?? 0,
              discountAmount: (booking['discountAmount'] as num?) ?? 0,
              couponCode: booking['couponCode']?.toString(),
              totalAmount: (booking['totalAmount'] as num?) ?? 0,
            ),
            pw.Spacer(),
            buildTicketFooter(),
          ],
        ),
      ),
    );

    return doc.save();
  }

  static Future<void> saveOrPrintTicket(Map<String, dynamic> booking) async {
    final pnr = booking['pnr']?.toString() ?? 'LSD';
    final bytes = await buildTicketPdf(booking);
    await Printing.layoutPdf(
      name: 'LSD_Ticket_$pnr.pdf',
      onLayout: (_) async => bytes,
    );
  }

  static Future<void> shareTicketDocument(Map<String, dynamic> booking) async {
    final pnr = booking['pnr']?.toString() ?? 'LSD';
    final ref = booking['bookingRef']?.toString() ?? '';
    final schedule = booking['schedule'] as Map<String, dynamic>? ?? const {};
    final route = schedule['route'] as Map<String, dynamic>? ?? const {};
    final origin = (route['originCity'] as Map<String, dynamic>?)?['name']?.toString() ?? '';
    final dest = (route['destinationCity'] as Map<String, dynamic>?)?['name']?.toString() ?? '';
    final bytes = await buildTicketPdf(booking);

    await Printing.sharePdf(
      bytes: bytes,
      filename: 'LSD_Ticket_$pnr.pdf',
      subject: 'LSD Travels E-Ticket • PNR $pnr',
      body: origin.isNotEmpty && dest.isNotEmpty
          ? 'LSD Travels E-Ticket ($origin -> $dest)\nPNR: $pnr\nBooking Ref: $ref'
          : 'LSD Travels Confirmed E-Ticket\nPNR: $pnr\nBooking Ref: $ref',
    );
  }
}
