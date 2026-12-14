import PDFDocument from 'pdfkit';
import { storageService } from '../../config/r2';

export interface TicketPdfPayload {
  pnr: string;
  bookingRef: string;
  status: string;
  operatorName: string;
  busName: string;
  busNumber: string;
  originCity: string;
  destinationCity: string;
  departureTime: Date;
  arrivalTime: Date;
  bookedAt?: Date;
  boardingPoint: string;
  droppingPoint: string;
  contactPhone: string;
  contactEmail: string;
  qrToken?: string | null;
  totalAmount: number;
  passengers: Array<{
    fullName: string;
    age: number;
    gender: string;
    seatNumber: string;
    fare: number;
  }>;
}

export async function generateAndUploadTicketPdf(payload: TicketPdfPayload): Promise<string> {
  const buffer = await new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({ margin: 40, size: 'A4' });
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    // Charcoal header bar
    doc.rect(0, 0, doc.page.width, 90).fill('#24272B');
    doc.fillColor('#FFFFFF').fontSize(22).text('LSD TRAVELS', 40, 26);
    doc.fillColor('#AEB3B8').fontSize(10).text('PREMIUM LUXURY COACH E-TICKET', 40, 54);
    doc.fillColor('#C62835').fontSize(14).text(`PNR: ${payload.pnr}`, 380, 32, { align: 'right' });
    doc.fillColor('#FFFFFF').fontSize(9).text(`Ref: ${payload.bookingRef}`, 380, 54, { align: 'right' });

    doc.moveDown(3);
    doc.fillColor('#24272B').fontSize(16).text(`${payload.originCity}  ->  ${payload.destinationCity}`);
    doc.fontSize(10).fillColor('#555A60').text(`${payload.operatorName} | ${payload.busName} (${payload.busNumber})`);
    doc.moveDown(0.8);

    doc.fontSize(10).fillColor('#24272B');
    doc.text(`Status: ${payload.status}`);
    doc.text(`Booked On: ${(payload.bookedAt ?? new Date()).toLocaleString('en-IN')}`);
    doc.text(`Departure: ${payload.departureTime.toLocaleString('en-IN')}`);
    doc.text(`Arrival: ${payload.arrivalTime.toLocaleString('en-IN')}`);
    doc.text(`Boarding Point: ${payload.boardingPoint}`);
    doc.text(`Dropping Point: ${payload.droppingPoint}`);
    doc.text(`Contact: ${payload.contactPhone} | ${payload.contactEmail}`);
    doc.moveDown(1);

    doc.fontSize(12).fillColor('#24272B').text('Passengers & Seats');
    doc.moveDown(0.4);
    for (const p of payload.passengers) {
      doc
        .fontSize(10)
        .fillColor('#24272B')
        .text(
          `• Seat ${p.seatNumber} — ${p.fullName} (${p.age} yrs, ${p.gender}) — INR ${p.fare}`
        );
    }

    doc.moveDown(1.2);
    doc.fontSize(13).fillColor('#C62835').text(`Total Paid: INR ${payload.totalAmount.toFixed(2)}`);
    if (payload.qrToken) {
      doc.moveDown(0.5);
      doc.fontSize(8.5).fillColor('#555A60').text(`QR Verification Token: ${payload.qrToken}`);
    }
    doc.moveDown(1);
    doc
      .fontSize(9)
      .fillColor('#737980')
      .text('Please arrive at the boarding point at least 15 minutes prior to departure. Carry a valid government photo ID.');

    doc.end();
  });

  const uploaded = await storageService.uploadBuffer(
    `tickets/${payload.pnr}.pdf`,
    buffer,
    'application/pdf'
  );
  return uploaded.url;
}
