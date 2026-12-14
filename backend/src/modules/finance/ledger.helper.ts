import { LedgerEntryType, Prisma } from '@prisma/client';

export interface LedgerBookingInput {
  id: string;
  pnr: string;
  userId: string;
  totalAmount: number;
  baseFare: number;
  counterId?: string | null;
  collectedByUserId?: string | null;
  paymentMethodLabel?: string | null;
  schedule: {
    bus: {
      operatorId: string;
      operator?: {
        commissionRate?: number | null;
      } | null;
    };
  };
}

export async function recordBookingLedger(
  tx: Prisma.TransactionClient,
  booking: LedgerBookingInput,
  options?: { paymentId?: string; isCashCollected?: boolean }
) {
  const operatorId = booking.schedule.bus.operatorId;
  const commissionRate = booking.schedule.bus.operator?.commissionRate ?? 10;
  const grossAmount = Math.round(booking.totalAmount * 100) / 100;
  const commissionAmount =
    Math.round(((grossAmount * commissionRate) / 100) * 100) / 100;

  await tx.ledgerEntry.createMany({
    data: [
      {
        operatorId,
        bookingId: booking.id,
        paymentId: options?.paymentId,
        counterId: booking.counterId ?? undefined,
        staffUserId: booking.collectedByUserId ?? undefined,
        type: LedgerEntryType.BOOKING_CREDIT,
        amount: grossAmount,
        direction: 'CREDIT',
        description: `Ticket confirmed for PNR ${booking.pnr}`,
        reference: booking.pnr,
        metadata: {
          paymentMethod: booking.paymentMethodLabel ?? 'ONLINE',
        },
      },
      {
        operatorId,
        bookingId: booking.id,
        paymentId: options?.paymentId,
        type: LedgerEntryType.COMMISSION_DEBIT,
        amount: commissionAmount,
        direction: 'DEBIT',
        description: `Platform commission (${commissionRate}%) for PNR ${booking.pnr}`,
        reference: booking.pnr,
        metadata: { commissionRate },
      },
      ...(options?.isCashCollected
        ? [
            {
              operatorId,
              bookingId: booking.id,
              counterId: booking.counterId ?? undefined,
              staffUserId: booking.collectedByUserId ?? undefined,
              type: LedgerEntryType.COUNTER_CASH_IN,
              amount: grossAmount,
              direction: 'CREDIT',
              description: `Cash/POS collected for PNR ${booking.pnr}`,
              reference: booking.pnr,
              metadata: {
                paymentMethod: booking.paymentMethodLabel ?? 'CASH',
              },
            },
          ]
        : []),
    ],
  });
}

export async function recordRefundLedger(
  tx: Prisma.TransactionClient,
  input: {
    operatorId: string;
    bookingId: string;
    refundId: string;
    refundRef: string;
    pnr: string;
    refundAmount: number;
  }
) {
  if (input.refundAmount <= 0) return;
  await tx.ledgerEntry.create({
    data: {
      operatorId: input.operatorId,
      bookingId: input.bookingId,
      refundId: input.refundId,
      type: LedgerEntryType.REFUND_DEBIT,
      amount: Math.round(input.refundAmount * 100) / 100,
      direction: 'DEBIT',
      description: `Cancellation refund for PNR ${input.pnr}`,
      reference: input.refundRef,
    },
  });
}

export async function awardBookingLoyaltyPoints(
  tx: Prisma.TransactionClient,
  userId: string,
  bookingId: string,
  pnr: string,
  totalAmount: number
) {
  const points = Math.max(0, Math.floor(totalAmount / 100));
  if (points <= 0) return;
  await tx.user.update({
    where: { id: userId },
    data: { loyaltyPoints: { increment: points } },
  });
  await tx.loyaltyTransaction.create({
    data: {
      userId,
      bookingId,
      points,
      reason: `Earned on ticket ${pnr}`,
    },
  });
}
