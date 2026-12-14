import 'package:intl/intl.dart';
import 'package:pdf/pdf.dart';
import 'package:pdf/widgets.dart' as pw;
import '../config/app_constants.dart';

abstract final class TicketPdfTheme {
  static const PdfColor charcoal = PdfColor.fromInt(0xFF24272B);
  static const PdfColor crimson = PdfColor.fromInt(0xFFC62835);
  static const PdfColor success = PdfColor.fromInt(0xFF23865B);
  static const PdfColor muted = PdfColor.fromInt(0xFF737980);
  static const PdfColor surface = PdfColor.fromInt(0xFFF3F4F5);
  static const PdfColor border = PdfColor.fromInt(0xFFE1E4E7);
  static const PdfColor white = PdfColors.white;

  static String money(num? value) {
    final amount = (value ?? 0).toDouble();
    return 'INR ${NumberFormat('#,##0.00', 'en_IN').format(amount)}';
  }

  static String dateStr(DateTime? dt) =>
      dt == null ? '-' : DateFormat('EEE, dd MMM yyyy').format(dt.toLocal());

  static String timeStr(DateTime? dt) =>
      dt == null ? '-' : DateFormat('hh:mm a').format(dt.toLocal());
}

pw.Widget buildTicketHeaderBanner({
  required String pnr,
  required String bookingRef,
  required String bookedOn,
  required String status,
  required PdfColor statusColor,
}) {
  return pw.Container(
    padding: const pw.EdgeInsets.all(18),
    decoration: pw.BoxDecoration(
      color: TicketPdfTheme.charcoal,
      borderRadius: pw.BorderRadius.circular(12),
    ),
    child: pw.Row(
      mainAxisAlignment: pw.MainAxisAlignment.spaceBetween,
      crossAxisAlignment: pw.CrossAxisAlignment.center,
      children: [
        pw.Column(
          crossAxisAlignment: pw.CrossAxisAlignment.start,
          children: [
            pw.Row(
              children: [
                pw.Container(
                  padding: const pw.EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                  decoration: pw.BoxDecoration(
                    color: TicketPdfTheme.crimson,
                    borderRadius: pw.BorderRadius.circular(4),
                  ),
                  child: pw.Text(
                    'LSD TRAVELS',
                    style: pw.TextStyle(
                      color: TicketPdfTheme.white,
                      fontSize: 10,
                      fontWeight: pw.FontWeight.bold,
                      letterSpacing: 1.0,
                    ),
                  ),
                ),
                pw.SizedBox(width: 8),
                pw.Text(
                  'E-TICKET / BOARDING PASS',
                  style: pw.TextStyle(
                    color: const PdfColor.fromInt(0xFFAEB3B8),
                    fontSize: 9.5,
                    fontWeight: pw.FontWeight.bold,
                    letterSpacing: 0.8,
                  ),
                ),
              ],
            ),
            pw.SizedBox(height: 8),
            pw.Text(
              'PNR: $pnr',
              style: pw.TextStyle(
                color: TicketPdfTheme.white,
                fontSize: 20,
                fontWeight: pw.FontWeight.bold,
              ),
            ),
            pw.Text(
              'Booking Ref: $bookingRef  |  Booked On: $bookedOn',
              style: const pw.TextStyle(
                color: PdfColor.fromInt(0xFFD9DDE0),
                fontSize: 10,
              ),
            ),
          ],
        ),
        pw.Container(
          padding: const pw.EdgeInsets.symmetric(horizontal: 12, vertical: 6),
          decoration: pw.BoxDecoration(
            color: statusColor,
            borderRadius: pw.BorderRadius.circular(14),
          ),
          child: pw.Text(
            status,
            style: pw.TextStyle(
              color: TicketPdfTheme.white,
              fontSize: 10,
              fontWeight: pw.FontWeight.bold,
              letterSpacing: 0.6,
            ),
          ),
        ),
      ],
    ),
  );
}

pw.Widget buildTicketJourneyCard({
  required String origin,
  required String dest,
  required DateTime? dep,
  required DateTime? arr,
  required String operatorName,
  required String busName,
  required String busNumber,
  String serviceNumber = '',
}) {
  return pw.Container(
    padding: const pw.EdgeInsets.all(16),
    decoration: pw.BoxDecoration(
      color: TicketPdfTheme.white,
      borderRadius: pw.BorderRadius.circular(10),
      border: pw.Border.all(color: TicketPdfTheme.border, width: 1),
    ),
    child: pw.Column(
      crossAxisAlignment: pw.CrossAxisAlignment.start,
      children: [
        pw.Row(
          mainAxisAlignment: pw.MainAxisAlignment.spaceBetween,
          children: [
            pw.Expanded(
              child: pw.Column(
                crossAxisAlignment: pw.CrossAxisAlignment.start,
                children: [
                  pw.Text('ORIGIN',
                      style: pw.TextStyle(
                          color: TicketPdfTheme.muted,
                          fontSize: 8.5,
                          fontWeight: pw.FontWeight.bold)),
                  pw.SizedBox(height: 2),
                  pw.Text(origin,
                      style: pw.TextStyle(
                          color: TicketPdfTheme.charcoal,
                          fontSize: 16,
                          fontWeight: pw.FontWeight.bold)),
                  pw.SizedBox(height: 2),
                  pw.Text(TicketPdfTheme.timeStr(dep),
                      style: pw.TextStyle(
                          color: TicketPdfTheme.crimson,
                          fontSize: 12,
                          fontWeight: pw.FontWeight.bold)),
                  pw.Text(TicketPdfTheme.dateStr(dep),
                      style: const pw.TextStyle(color: TicketPdfTheme.muted, fontSize: 9.5)),
                ],
              ),
            ),
            pw.Container(
              padding: const pw.EdgeInsets.symmetric(horizontal: 12, vertical: 5),
              decoration: pw.BoxDecoration(
                color: TicketPdfTheme.surface,
                borderRadius: pw.BorderRadius.circular(12),
              ),
              child: pw.Text(
                '---->',
                style: pw.TextStyle(
                  color: TicketPdfTheme.crimson,
                  fontSize: 11,
                  fontWeight: pw.FontWeight.bold,
                ),
              ),
            ),
            pw.Expanded(
              child: pw.Column(
                crossAxisAlignment: pw.CrossAxisAlignment.end,
                children: [
                  pw.Text('DESTINATION',
                      style: pw.TextStyle(
                          color: TicketPdfTheme.muted,
                          fontSize: 8.5,
                          fontWeight: pw.FontWeight.bold)),
                  pw.SizedBox(height: 2),
                  pw.Text(dest,
                      style: pw.TextStyle(
                          color: TicketPdfTheme.charcoal,
                          fontSize: 16,
                          fontWeight: pw.FontWeight.bold)),
                  pw.SizedBox(height: 2),
                  pw.Text(TicketPdfTheme.timeStr(arr),
                      style: pw.TextStyle(
                          color: TicketPdfTheme.charcoal,
                          fontSize: 12,
                          fontWeight: pw.FontWeight.bold)),
                  pw.Text(TicketPdfTheme.dateStr(arr),
                      style: const pw.TextStyle(color: TicketPdfTheme.muted, fontSize: 9.5)),
                ],
              ),
            ),
          ],
        ),
        pw.SizedBox(height: 10),
        pw.Divider(color: TicketPdfTheme.border, height: 1),
        pw.SizedBox(height: 8),
        pw.Text(
          [
            operatorName,
            busName,
            if (busNumber.isNotEmpty) 'Bus: $busNumber',
            if (serviceNumber.isNotEmpty) 'Svc: $serviceNumber',
          ].join('  |  '),
          style: pw.TextStyle(
            color: TicketPdfTheme.charcoal,
            fontSize: 10,
            fontWeight: pw.FontWeight.bold,
          ),
        ),
      ],
    ),
  );
}

pw.Widget buildTicketPointsRow({
  required Map<String, dynamic>? boarding,
  required Map<String, dynamic>? dropping,
}) {
  return pw.Row(
    crossAxisAlignment: pw.CrossAxisAlignment.start,
    children: [
      pw.Expanded(
        child: _pointBox(
          label: 'BOARDING POINT',
          accent: TicketPdfTheme.crimson,
          name: boarding?['name']?.toString() ?? '-',
          address: boarding?['address']?.toString() ?? '',
          landmark: boarding?['landmark']?.toString(),
        ),
      ),
      pw.SizedBox(width: 10),
      pw.Expanded(
        child: _pointBox(
          label: 'DROPPING POINT',
          accent: TicketPdfTheme.success,
          name: dropping?['name']?.toString() ?? '-',
          address: dropping?['address']?.toString() ?? '',
          landmark: dropping?['landmark']?.toString(),
        ),
      ),
    ],
  );
}

pw.Widget _pointBox({
  required String label,
  required PdfColor accent,
  required String name,
  required String address,
  String? landmark,
}) {
  return pw.Container(
    padding: const pw.EdgeInsets.all(12),
    decoration: pw.BoxDecoration(
      color: TicketPdfTheme.surface,
      borderRadius: pw.BorderRadius.circular(8),
      border: pw.Border.all(color: TicketPdfTheme.border, width: 0.8),
    ),
    child: pw.Column(
      crossAxisAlignment: pw.CrossAxisAlignment.start,
      children: [
        pw.Text(label,
            style: pw.TextStyle(color: accent, fontSize: 8.5, fontWeight: pw.FontWeight.bold)),
        pw.SizedBox(height: 4),
        pw.Text(name,
            style: pw.TextStyle(
                color: TicketPdfTheme.charcoal, fontSize: 11, fontWeight: pw.FontWeight.bold)),
        if (address.isNotEmpty)
          pw.Text(address, style: const pw.TextStyle(color: TicketPdfTheme.muted, fontSize: 9)),
        if (landmark != null && landmark.isNotEmpty)
          pw.Text('Landmark: $landmark',
              style: const pw.TextStyle(color: TicketPdfTheme.muted, fontSize: 8.5)),
      ],
    ),
  );
}

pw.Widget buildTicketPassengersTable(List<Map> seats) {
  return pw.Container(
    decoration: pw.BoxDecoration(
      borderRadius: pw.BorderRadius.circular(8),
      border: pw.Border.all(color: TicketPdfTheme.border, width: 0.8),
    ),
    child: pw.Table(
      columnWidths: const {
        0: pw.FlexColumnWidth(0.6),
        1: pw.FlexColumnWidth(2.6),
        2: pw.FlexColumnWidth(1.4),
        3: pw.FlexColumnWidth(1.0),
        4: pw.FlexColumnWidth(1.3),
      },
      children: [
        pw.TableRow(
          decoration: const pw.BoxDecoration(color: TicketPdfTheme.charcoal),
          children: ['#', 'Passenger Name', 'Age / Gender', 'Seat', 'Status']
              .map(
                (h) => pw.Padding(
                  padding: const pw.EdgeInsets.symmetric(horizontal: 8, vertical: 7),
                  child: pw.Text(h,
                      style: pw.TextStyle(
                          color: TicketPdfTheme.white, fontSize: 9, fontWeight: pw.FontWeight.bold)),
                ),
              )
              .toList(),
        ),
        for (var i = 0; i < seats.length; i++)
          pw.TableRow(
            decoration:
                pw.BoxDecoration(color: i.isEven ? TicketPdfTheme.white : TicketPdfTheme.surface),
            children: _passengerCells(i + 1, seats[i]),
          ),
      ],
    ),
  );
}

List<pw.Widget> _passengerCells(int idx, Map seatEntry) {
  final seatMap = seatEntry['seat'] is Map ? seatEntry['seat'] as Map : const {};
  final paxMap = seatEntry['passenger'] is Map ? seatEntry['passenger'] as Map : const {};
  final name = paxMap['fullName']?.toString() ?? '-';
  final age = paxMap['age']?.toString() ?? '-';
  final gender = paxMap['gender']?.toString() ?? '-';
  final seatNo = seatMap['seatNumber']?.toString() ?? '-';
  final seatStatus = seatEntry['status']?.toString() ?? 'CONFIRMED';

  return [
    '$idx',
    name,
    '$age yrs / $gender',
    seatNo,
    seatStatus,
  ]
      .map(
        (text) => pw.Padding(
          padding: const pw.EdgeInsets.symmetric(horizontal: 8, vertical: 7),
          child: pw.Text(text,
              style: const pw.TextStyle(color: TicketPdfTheme.charcoal, fontSize: 9.5)),
        ),
      )
      .toList();
}

pw.Widget buildTicketBottomSummary({
  required String qrPayload,
  required String phone,
  required String email,
  required num baseFare,
  required num taxAmount,
  required num convenienceFee,
  required num discountAmount,
  required String? couponCode,
  required num totalAmount,
}) {
  return pw.Container(
    padding: const pw.EdgeInsets.all(14),
    decoration: pw.BoxDecoration(
      color: TicketPdfTheme.white,
      borderRadius: pw.BorderRadius.circular(10),
      border: pw.Border.all(color: TicketPdfTheme.border, width: 1),
    ),
    child: pw.Row(
      crossAxisAlignment: pw.CrossAxisAlignment.center,
      children: [
        pw.BarcodeWidget(
          barcode: pw.Barcode.qrCode(),
          data: qrPayload,
          width: 74,
          height: 74,
          color: TicketPdfTheme.charcoal,
        ),
        pw.SizedBox(width: 14),
        pw.Expanded(
          child: pw.Column(
            crossAxisAlignment: pw.CrossAxisAlignment.start,
            children: [
              pw.Text('CONTACT DETAILS',
                  style: pw.TextStyle(
                      color: TicketPdfTheme.muted,
                      fontSize: 8.5,
                      fontWeight: pw.FontWeight.bold)),
              pw.SizedBox(height: 3),
              pw.Text(phone,
                  style: const pw.TextStyle(color: TicketPdfTheme.charcoal, fontSize: 10)),
              pw.Text(email,
                  style: const pw.TextStyle(color: TicketPdfTheme.charcoal, fontSize: 10)),
              pw.SizedBox(height: 6),
              pw.Text('Scan QR at boarding',
                  style: const pw.TextStyle(color: TicketPdfTheme.muted, fontSize: 8.5)),
            ],
          ),
        ),
        pw.SizedBox(width: 14),
        pw.SizedBox(
          width: 185,
          child: pw.Column(
            crossAxisAlignment: pw.CrossAxisAlignment.stretch,
            children: [
              _fareLine('Seat Base Fare', TicketPdfTheme.money(baseFare)),
              _fareLine('GST (5%)', TicketPdfTheme.money(taxAmount)),
              _fareLine('Convenience Fee', TicketPdfTheme.money(convenienceFee)),
              if (discountAmount > 0)
                _fareLine(
                  'Discount${couponCode != null ? ' ($couponCode)' : ''}',
                  '- ${TicketPdfTheme.money(discountAmount)}',
                  color: TicketPdfTheme.success,
                ),
              pw.Divider(color: TicketPdfTheme.border, height: 8),
              _fareLine('Total Paid', TicketPdfTheme.money(totalAmount),
                  bold: true, color: TicketPdfTheme.crimson),
            ],
          ),
        ),
      ],
    ),
  );
}

pw.Widget _fareLine(String label, String value, {bool bold = false, PdfColor? color}) {
  final style = pw.TextStyle(
    fontSize: bold ? 11 : 9.5,
    fontWeight: bold ? pw.FontWeight.bold : pw.FontWeight.normal,
    color: color ?? TicketPdfTheme.charcoal,
  );
  return pw.Padding(
    padding: const pw.EdgeInsets.symmetric(vertical: 2),
    child: pw.Row(
      mainAxisAlignment: pw.MainAxisAlignment.spaceBetween,
      children: [
        pw.Text(label, style: style),
        pw.Text(value, style: style),
      ],
    ),
  );
}

pw.Widget buildTicketFooter() {
  return pw.Container(
    padding: const pw.EdgeInsets.all(10),
    decoration: pw.BoxDecoration(
      color: TicketPdfTheme.surface,
      borderRadius: pw.BorderRadius.circular(8),
    ),
    child: pw.Column(
      crossAxisAlignment: pw.CrossAxisAlignment.start,
      children: [
        pw.Text(
          'IMPORTANT: Carry a valid Govt. Photo ID. Please reach your boarding point 15 minutes before departure.',
          style: pw.TextStyle(
              color: TicketPdfTheme.charcoal, fontSize: 8.5, fontWeight: pw.FontWeight.bold),
        ),
        pw.SizedBox(height: 3),
        pw.Text(
          '24x7 Support: ${AppConstants.supportPhone}  |  ${AppConstants.supportEmail}',
          style: const pw.TextStyle(color: TicketPdfTheme.muted, fontSize: 8.5),
        ),
      ],
    ),
  );
}
