import { Router, NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../../config/prisma';
import { requireAuth } from '../../middlewares/auth';
import { validateRequest } from '../../middlewares/validate';
import { sendSuccess } from '../../utils/apiResponse';

const createTicketSchema = z.object({
  bookingPnr: z.string().trim().optional(),
  category: z.enum(['BOOKING', 'PAYMENT', 'CANCELLATION', 'TICKET', 'GENERAL']),
  subject: z.string().trim().min(4).max(120),
  description: z.string().trim().min(10).max(1000),
});

const FAQS = [
  {
    id: 'faq-1',
    question: 'How do I download or share my LSD Travels e-ticket?',
    answer: 'Open My Bookings, tap your upcoming journey, and select Download PDF or Share Ticket.',
  },
  {
    id: 'faq-2',
    question: 'How long are my selected seats temporarily locked?',
    answer: 'Selected seats are held exclusively for you for 10 minutes while you complete passenger details and payment.',
  },
  {
    id: 'faq-3',
    question: 'What is the cancellation and refund policy?',
    answer: '24+ hours before departure: 90% refund. 12–24 hours: 75% refund. 4–12 hours: 50% refund. Under 4 hours: non-refundable.',
  },
  {
    id: 'faq-4',
    question: 'Can I cancel only one passenger seat from a multi-seat booking?',
    answer: 'Yes. Select specific seats inside the Cancel Booking flow to receive a partial refund for cancelled seats only.',
  },
];

const router = Router();

router.get('/faqs', (_req: Request, res: Response) => {
  sendSuccess(res, FAQS, 'FAQs retrieved');
});

router.post(
  '/tickets',
  requireAuth,
  validateRequest({ body: createTicketSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const ticket = await prisma.supportTicket.create({
        data: {
          userId: req.user!.sub,
          bookingPnr: req.body.bookingPnr,
          category: req.body.category,
          subject: req.body.subject,
          description: req.body.description,
        },
      });
      sendSuccess(res, ticket, 'Support ticket raised', 201);
    } catch (err) {
      next(err);
    }
  }
);

router.get('/tickets', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const tickets = await prisma.supportTicket.findMany({
      where: { userId: req.user!.sub },
      orderBy: { createdAt: 'desc' },
    });
    sendSuccess(res, tickets, 'Support tickets retrieved');
  } catch (err) {
    next(err);
  }
});

export default router;
