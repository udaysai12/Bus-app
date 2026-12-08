import { z } from 'zod';
import { PaymentProvider } from '@prisma/client';

export const createPaymentSchema = z.object({
  bookingId: z.string().uuid(),
  provider: z.nativeEnum(PaymentProvider).default(PaymentProvider.MOCK),
});

export const verifyPaymentSchema = z.object({
  paymentId: z.string().uuid(),
  outcome: z.enum(['SUCCESS', 'FAILED', 'PENDING', 'TIMEOUT']).default('SUCCESS'),
  gatewayPaymentId: z.string().optional(),
  gatewaySignature: z.string().optional(),
  failureReason: z.string().optional(),
});
