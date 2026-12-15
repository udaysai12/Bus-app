import { apiSuccess, uuidParam } from './components';

export const bookingPaths: Record<string, Record<string, unknown>> = {
  '/schedules/{scheduleId}/seats': {
    get: {
      tags: ['Seat Reservations'],
      summary: 'Fetch 2D/3D seat layout and live availability for a bus schedule',
      security: [{ bearerAuth: [] }, {}],
      parameters: [uuidParam('scheduleId', 'Bus schedule ID')],
      responses: {
        200: apiSuccess('Seat map & availability retrieved', {
          type: 'object',
          properties: {
            scheduleId: { type: 'string', format: 'uuid' },
            baseFare: { type: 'number', example: 1399 },
            layout: { type: 'object' },
            seats: { type: 'array', items: { $ref: '#/components/schemas/SeatItem' } },
          },
        }),
      },
    },
  },

  '/schedules/{scheduleId}/reservations': {
    post: {
      tags: ['Seat Reservations'],
      summary: 'Lock 1–6 seats for 10 minutes and emit real-time seat:locked event',
      security: [{ bearerAuth: [] }],
      parameters: [
        uuidParam('scheduleId', 'Bus schedule ID'),
        {
          name: 'Idempotency-Key',
          in: 'header',
          required: false,
          schema: { type: 'string' },
          example: '6b8a237c-5df0-4c9b-9c83-539c1122aabb',
        },
      ],
      requestBody: {
        required: true,
        content: {
          'application/json': {
            schema: {
              type: 'object',
              required: ['seatIds'],
              properties: {
                seatIds: {
                  type: 'array',
                  minItems: 1,
                  maxItems: 6,
                  items: { type: 'string', format: 'uuid' },
                },
                idempotencyKey: { type: 'string' },
              },
            },
            example: {
              seatIds: ['11111111-1111-4111-8111-111111111111'],
              idempotencyKey: '6b8a237c-5df0-4c9b-9c83-539c1122aabb',
            },
          },
        },
      },
      responses: {
        201: apiSuccess('Seats locked for 10 minutes', {
          type: 'object',
          properties: {
            reservationId: { type: 'string', format: 'uuid' },
            scheduleId: { type: 'string', format: 'uuid' },
            expiresAt: { type: 'string', format: 'date-time' },
            seats: { type: 'array', items: { type: 'object' } },
          },
        }),
        409: {
          description: 'Seat is already booked or locked by another traveler',
          content: {
            'application/json': {
              example: {
                success: false,
                code: 'SEAT_UNAVAILABLE',
                message: 'One or more selected seats are temporarily reserved by another traveler',
              },
            },
          },
        },
      },
    },
  },

  '/reservations/{reservationId}': {
    get: {
      tags: ['Seat Reservations'],
      summary: 'Get status & expiry of a seat reservation group',
      security: [{ bearerAuth: [] }],
      parameters: [uuidParam('reservationId', 'Reservation group ID')],
      responses: {
        200: apiSuccess('Reservation details retrieved', { type: 'object' }),
        404: { $ref: '#/components/responses/NotFound' },
      },
    },
    delete: {
      tags: ['Seat Reservations'],
      summary: 'Release held seats immediately and emit seat:released event',
      security: [{ bearerAuth: [] }],
      parameters: [uuidParam('reservationId', 'Reservation group ID')],
      responses: {
        200: apiSuccess(
          'Seats released',
          { type: 'object' },
          { success: true, data: { released: true, seatIds: ['11111111-1111-4111-8111-111111111111'] } }
        ),
      },
    },
  },

  '/schedules/{scheduleId}/boarding-points': {
    get: {
      tags: ['Boarding & Dropping'],
      summary: 'Get boarding pickup points with computed departure & reporting timestamps',
      parameters: [uuidParam('scheduleId', 'Bus schedule ID')],
      responses: {
        200: apiSuccess('Boarding points retrieved', { type: 'array', items: { type: 'object' } }),
      },
    },
  },

  '/schedules/{scheduleId}/dropping-points': {
    get: {
      tags: ['Boarding & Dropping'],
      summary: 'Get dropping points with computed arrival timestamps',
      parameters: [uuidParam('scheduleId', 'Bus schedule ID')],
      responses: {
        200: apiSuccess('Dropping points retrieved', { type: 'array', items: { type: 'object' } }),
      },
    },
  },

  '/coupons': {
    get: {
      tags: ['Coupons & Offers'],
      summary: 'List all currently active promo coupons',
      responses: {
        200: apiSuccess('Active coupons retrieved', {
          type: 'array',
          items: { $ref: '#/components/schemas/Coupon' },
        }),
      },
    },
  },

  '/offers': {
    get: {
      tags: ['Coupons & Offers'],
      summary: 'Alias for active promotional offers',
      responses: {
        200: apiSuccess('Offers retrieved', {
          type: 'array',
          items: { $ref: '#/components/schemas/Coupon' },
        }),
      },
    },
  },

  '/coupons/validate': {
    post: {
      tags: ['Coupons & Offers'],
      summary: 'Validate coupon eligibility and compute discount for baseFare',
      security: [{ bearerAuth: [] }],
      requestBody: {
        required: true,
        content: {
          'application/json': {
            example: { code: 'LSDWELCOME', baseFare: 1399 },
          },
        },
      },
      responses: {
        200: apiSuccess(
          'Coupon applied',
          { type: 'object' },
          {
            success: true,
            message: 'Coupon applied successfully',
            data: { code: 'LSDWELCOME', discountAmount: 200, finalBaseFare: 1199 },
          }
        ),
      },
    },
  },

  '/bookings': {
    post: {
      tags: ['Bookings'],
      summary: 'Create a pending-payment booking from an active seat reservation',
      security: [{ bearerAuth: [] }],
      requestBody: {
        required: true,
        content: {
          'application/json': {
            example: {
              reservationId: '22222222-2222-4222-8222-222222222222',
              boardingPointId: '33333333-3333-4333-8333-333333333333',
              droppingPointId: '44444444-4444-4444-8444-444444444444',
              contactPhone: '+919876543210',
              contactEmail: 'traveler@lsdtravels.com',
              couponCode: 'LSDWELCOME',
              idempotencyKey: 'booking-req-173389001',
              passengers: [
                {
                  seatId: '11111111-1111-4111-8111-111111111111',
                  fullName: 'Aarav Sharma',
                  age: 28,
                  gender: 'MALE',
                  passengerType: 'ADULT',
                },
              ],
            },
          },
        },
      },
      responses: {
        201: apiSuccess('Booking initialized in PENDING_PAYMENT state', { type: 'object' }),
        400: { $ref: '#/components/responses/ValidationError' },
      },
    },
    get: {
      tags: ['Bookings'],
      summary: 'List bookings for the authenticated user filtered by trip tab',
      security: [{ bearerAuth: [] }],
      parameters: [
        {
          name: 'tab',
          in: 'query',
          required: false,
          schema: { type: 'string', enum: ['upcoming', 'completed', 'cancelled'] },
          example: 'upcoming',
        },
      ],
      responses: {
        200: apiSuccess('User bookings retrieved', { type: 'array', items: { type: 'object' } }),
      },
    },
  },

  '/bookings/{bookingId}': {
    get: {
      tags: ['Bookings'],
      summary: 'Get complete booking details, passengers, seats & payment history',
      security: [{ bearerAuth: [] }],
      parameters: [uuidParam('bookingId', 'Booking ID')],
      responses: {
        200: apiSuccess('Booking details retrieved', { type: 'object' }),
        404: { $ref: '#/components/responses/NotFound' },
      },
    },
  },

  '/bookings/{bookingId}/ticket': {
    get: {
      tags: ['Bookings'],
      summary: 'Generate or retrieve downloadable PDF e-ticket for a confirmed booking',
      security: [{ bearerAuth: [] }],
      parameters: [uuidParam('bookingId', 'Booking ID')],
      responses: {
        200: apiSuccess('Ticket generated', { type: 'object' }),
      },
    },
  },

  '/payments/create': {
    post: {
      tags: ['Payments'],
      summary: 'Create a payment order (MOCK or RAZORPAY) for a booking',
      security: [{ bearerAuth: [] }],
      requestBody: {
        required: true,
        content: {
          'application/json': {
            examples: {
              mockGateway: {
                summary: 'Mock Gateway order',
                value: {
                  bookingId: '55555555-5555-4555-8555-555555555555',
                  provider: 'MOCK',
                },
              },
              razorpayGateway: {
                summary: 'Razorpay order',
                value: {
                  bookingId: '55555555-5555-4555-8555-555555555555',
                  provider: 'RAZORPAY',
                },
              },
            },
          },
        },
      },
      responses: {
        201: apiSuccess('Payment order created', { type: 'object' }),
      },
    },
  },

  '/payments/verify': {
    post: {
      tags: ['Payments'],
      summary: 'Verify payment outcome, confirm booking, and broadcast seat:booked / seat:released',
      security: [{ bearerAuth: [] }],
      requestBody: {
        required: true,
        content: {
          'application/json': {
            examples: {
              successOutcome: {
                summary: 'Confirm payment success',
                value: {
                  paymentId: '66666666-6666-4666-8666-666666666666',
                  outcome: 'SUCCESS',
                },
              },
              failedOutcome: {
                summary: 'Simulate payment failure & release locked seats',
                value: {
                  paymentId: '66666666-6666-4666-8666-666666666666',
                  outcome: 'FAILED',
                  failureReason: 'Bank declined transaction',
                },
              },
            },
          },
        },
      },
      responses: {
        200: apiSuccess('Payment verification processed', { type: 'object' }),
      },
    },
  },

  '/payments/{paymentId}': {
    get: {
      tags: ['Payments'],
      summary: 'Get payment status and transaction logs',
      security: [{ bearerAuth: [] }],
      parameters: [uuidParam('paymentId', 'Payment ID')],
      responses: {
        200: apiSuccess('Payment details retrieved', { type: 'object' }),
      },
    },
  },

  '/bookings/{bookingId}/cancel': {
    post: {
      tags: ['Cancellations & Refunds'],
      summary: 'Cancel entire booking or specific seats with slab-based refund & seat:released broadcast',
      security: [{ bearerAuth: [] }],
      parameters: [uuidParam('bookingId', 'Booking ID')],
      requestBody: {
        required: true,
        content: {
          'application/json': {
            examples: {
              fullCancellation: {
                summary: 'Cancel entire booking',
                value: { reason: 'Change of travel plans' },
              },
              partialSeatCancellation: {
                summary: 'Cancel selected seat(s) only',
                value: {
                  reason: 'One passenger unable to travel',
                  seatIds: ['11111111-1111-4111-8111-111111111111'],
                },
              },
            },
          },
        },
      },
      responses: {
        200: apiSuccess('Booking cancellation processed', { type: 'object' }),
      },
    },
  },

  '/bookings/{bookingId}/refund': {
    get: {
      tags: ['Cancellations & Refunds'],
      summary: 'Check refund status and breakdown for a cancelled booking',
      security: [{ bearerAuth: [] }],
      parameters: [uuidParam('bookingId', 'Booking ID')],
      responses: {
        200: apiSuccess('Refund status retrieved', { type: 'object' }),
      },
    },
  },

  '/notifications': {
    get: {
      tags: ['Notifications'],
      summary: 'Fetch user notifications & unread badge count',
      security: [{ bearerAuth: [] }],
      responses: {
        200: apiSuccess('Notifications retrieved', {
          type: 'object',
          properties: {
            items: { type: 'array', items: { type: 'object' } },
            unreadCount: { type: 'integer', example: 2 },
          },
        }),
      },
    },
  },

  '/notifications/{notificationId}/read': {
    patch: {
      tags: ['Notifications'],
      summary: 'Mark one notification as read',
      security: [{ bearerAuth: [] }],
      parameters: [uuidParam('notificationId', 'Notification ID')],
      responses: {
        200: apiSuccess('Notification marked as read', { type: 'object' }),
      },
    },
  },

  '/notifications/read-all': {
    patch: {
      tags: ['Notifications'],
      summary: 'Mark all unread notifications as read',
      security: [{ bearerAuth: [] }],
      responses: {
        200: apiSuccess('All notifications marked as read', { type: 'object' }),
      },
    },
  },

  '/notifications/push-status': {
    get: {
      tags: ['Notifications'],
      summary: 'Check backend FCM status & current user device push readiness',
      security: [{ bearerAuth: [] }],
      responses: {
        200: apiSuccess('Push notification status retrieved', { type: 'object' }),
        401: { $ref: '#/components/responses/Unauthorized' },
      },
    },
  },

  '/notifications/test-destination-alert': {
    post: {
      tags: ['Notifications'],
      summary: 'Trigger a test destination arrival alert (Socket.IO + vibration FCM push)',
      security: [{ bearerAuth: [] }],
      requestBody: {
        required: false,
        content: {
          'application/json': {
            example: {
              mode: 'REACHED',
              stopName: 'Silk Board',
            },
          },
        },
      },
      responses: {
        201: apiSuccess('Test destination alert triggered', { type: 'object' }),
        401: { $ref: '#/components/responses/Unauthorized' },
      },
    },
  },

  '/notifications/recommendations/refresh': {
    post: {
      tags: ['Notifications'],
      summary: 'Generate personalized trip recommendation & multi-booking loyalty discount notifications',
      security: [{ bearerAuth: [] }],
      responses: {
        201: apiSuccess('Personalized offers and recommendations refreshed', { type: 'object' }),
        401: { $ref: '#/components/responses/Unauthorized' },
      },
    },
  },

  '/reviews/bus/{busId}': {
    get: {
      tags: ['Reviews'],
      summary: 'List latest traveler reviews & ratings for a bus',
      parameters: [uuidParam('busId', 'Bus ID')],
      responses: {
        200: apiSuccess('Reviews retrieved', { type: 'array', items: { type: 'object' } }),
      },
    },
  },

  '/reviews': {
    post: {
      tags: ['Reviews'],
      summary: 'Submit a 1–5 star review for a bus coach',
      security: [{ bearerAuth: [] }],
      requestBody: {
        required: true,
        content: {
          'application/json': {
            example: {
              busId: '77777777-7777-4777-8777-777777777777',
              rating: 5,
              comment: 'Clean luxury sleeper and punctual overnight arrival.',
            },
          },
        },
      },
      responses: {
        201: apiSuccess('Review submitted', { type: 'object' }),
      },
    },
  },

  '/support/faqs': {
    get: {
      tags: ['Support'],
      summary: 'Retrieve frequently asked questions',
      responses: {
        200: apiSuccess('FAQs retrieved', { type: 'array', items: { type: 'object' } }),
      },
    },
  },

  '/support/tickets': {
    post: {
      tags: ['Support'],
      summary: 'Raise a customer support ticket',
      security: [{ bearerAuth: [] }],
      requestBody: {
        required: true,
        content: {
          'application/json': {
            example: {
              bookingPnr: 'LSD84921',
              category: 'BOOKING',
              subject: 'Need boarding point directions',
              description: 'Please share exact landmark details for Miyapur pickup point.',
            },
          },
        },
      },
      responses: {
        201: apiSuccess('Support ticket raised', { type: 'object' }),
      },
    },
    get: {
      tags: ['Support'],
      summary: 'List support tickets raised by the authenticated user',
      security: [{ bearerAuth: [] }],
      responses: {
        200: apiSuccess('Support tickets retrieved', { type: 'array', items: { type: 'object' } }),
      },
    },
  },
};
