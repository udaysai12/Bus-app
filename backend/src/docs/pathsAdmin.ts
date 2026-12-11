import { apiSuccess, uuidParam } from './components';

const adminSecurity = [{ bearerAuth: [] }];

export const adminPaths: Record<string, Record<string, unknown>> = {
  '/admin/dashboard': {
    get: {
      tags: ['Admin'],
      summary: 'Get KPI metrics, payment breakdown & recent bookings (ADMIN)',
      security: adminSecurity,
      responses: {
        200: apiSuccess('Admin dashboard summary', { type: 'object' }),
        401: { $ref: '#/components/responses/Unauthorized' },
      },
    },
  },

  '/admin/reports': {
    get: {
      tags: ['Admin'],
      summary: 'Get booking status totals & operator revenue performance report (ADMIN)',
      security: adminSecurity,
      responses: {
        200: apiSuccess('Admin reports retrieved', { type: 'object' }),
      },
    },
  },

  '/admin/operators': {
    get: {
      tags: ['Admin'],
      summary: 'List all bus operators (ADMIN)',
      security: adminSecurity,
      responses: {
        200: apiSuccess('Operators retrieved', { type: 'array', items: { type: 'object' } }),
      },
    },
    post: {
      tags: ['Admin'],
      summary: 'Create a new bus operator (ADMIN)',
      security: adminSecurity,
      requestBody: {
        required: true,
        content: {
          'application/json': {
            example: {
              name: 'LSD Royal Express',
              description: 'Overnight luxury AC sleeper fleet across South India.',
              rating: 4.8,
              contactPhone: '+918001002003',
            },
          },
        },
      },
      responses: {
        201: apiSuccess('Operator created', { type: 'object' }),
      },
    },
  },

  '/admin/buses': {
    get: {
      tags: ['Admin'],
      summary: 'List active buses with operator, layout & amenities (ADMIN)',
      security: adminSecurity,
      responses: {
        200: apiSuccess('Buses retrieved', { type: 'array', items: { type: 'object' } }),
      },
    },
    post: {
      tags: ['Admin'],
      summary: 'Register a new coach with category, specs, policies & amenities (ADMIN)',
      security: adminSecurity,
      requestBody: {
        required: true,
        content: {
          'application/json': {
            example: {
              operatorId: '11111111-1111-4111-8111-111111111111',
              seatLayoutId: '22222222-2222-4222-8222-222222222222',
              name: 'Garuda Luxury Sleeper',
              busNumber: 'TS09LSD8899',
              category: 'AC_SLEEPER',
              isAc: true,
              hasSleeper: true,
              hasSeater: false,
              axleType: 'MULTI_AXLE',
              totalSeats: 30,
              womenFriendly: true,
              cancellationPolicy: '90% refund >24h, 75% 12-24h, 50% 4-12h before departure.',
              passengerPolicy: 'Arrive 15 mins early with valid Govt ID.',
              amenities: [
                { code: 'WIFI', label: 'Onboard Wi-Fi' },
                { code: 'CHARGING', label: 'USB-C & AC Power' },
                { code: 'WATER_BOTTLE', label: 'Water Bottle' },
              ],
            },
          },
        },
      },
      responses: {
        201: apiSuccess('Bus created', { type: 'object' }),
      },
    },
  },

  '/admin/buses/{busId}': {
    patch: {
      tags: ['Admin'],
      summary: 'Update coach details, category, seats or policies (ADMIN)',
      security: adminSecurity,
      parameters: [uuidParam('busId', 'Bus ID')],
      requestBody: {
        required: true,
        content: {
          'application/json': {
            example: {
              name: 'Garuda Imperial Sleeper',
              category: 'VOLVO_MULTI_AXLE',
              totalSeats: 36,
              womenFriendly: true,
            },
          },
        },
      },
      responses: {
        200: apiSuccess('Bus updated', { type: 'object' }),
      },
    },
    delete: {
      tags: ['Admin'],
      summary: 'Soft-deactivate a bus coach (ADMIN)',
      security: adminSecurity,
      parameters: [uuidParam('busId', 'Bus ID')],
      responses: {
        200: apiSuccess('Bus deactivated', { type: 'object' }),
      },
    },
  },

  '/admin/routes': {
    get: {
      tags: ['Admin'],
      summary: 'List all intercity bus routes with boarding/dropping points (ADMIN)',
      security: adminSecurity,
      responses: {
        200: apiSuccess('Routes retrieved', { type: 'array', items: { type: 'object' } }),
      },
    },
    post: {
      tags: ['Admin'],
      summary: 'Create a route with boarding & dropping points (ADMIN)',
      security: adminSecurity,
      requestBody: {
        required: true,
        content: {
          'application/json': {
            example: {
              originCityId: '493832bf-1f27-4387-9461-8ead50600659',
              destinationCityId: '35cac407-2fbf-4177-8b1c-66e9786ca2a4',
              distanceKm: 575,
              durationMinutes: 540,
              isPopular: true,
              boardingPoints: [
                { name: 'Miyapur X Roads', address: 'Metro Pillar 612', offsetMinutes: 0, reportingMinutes: 15 },
              ],
              droppingPoints: [
                { name: 'Majestic Bus Stand', address: 'Platform 4', offsetMinutes: 0 },
              ],
            },
          },
        },
      },
      responses: {
        201: apiSuccess('Route created', { type: 'object' }),
      },
    },
  },

  '/admin/schedules': {
    get: {
      tags: ['Admin'],
      summary: 'List upcoming and active bus schedules (ADMIN)',
      security: adminSecurity,
      responses: {
        200: apiSuccess('Schedules retrieved', { type: 'array', items: { type: 'object' } }),
      },
    },
    post: {
      tags: ['Admin'],
      summary: 'Create a departure schedule for a coach and route (ADMIN)',
      security: adminSecurity,
      requestBody: {
        required: true,
        content: {
          'application/json': {
            example: {
              busId: '77777777-7777-4777-8777-777777777777',
              routeId: '88888888-8888-4888-8888-888888888888',
              departureTime: '2026-12-12T21:30:00.000Z',
              arrivalTime: '2026-12-13T06:30:00.000Z',
              baseFare: 1299,
            },
          },
        },
      },
      responses: {
        201: apiSuccess('Schedule created', { type: 'object' }),
      },
    },
  },

  '/admin/seat-layouts': {
    get: {
      tags: ['Admin'],
      summary: 'List all 2D/3D seat layout templates (ADMIN)',
      security: adminSecurity,
      responses: {
        200: apiSuccess('Seat layouts retrieved', { type: 'array', items: { type: 'object' } }),
      },
    },
    post: {
      tags: ['Admin'],
      summary: 'Create a 2D/3D-ready seat layout template (ADMIN)',
      security: adminSecurity,
      requestBody: {
        required: true,
        content: {
          'application/json': {
            example: {
              name: '2+1 Luxury Sleeper 30',
              totalDecks: 2,
              rows: 5,
              columns: 4,
              schemaMetadata: { aisleColumn: 1 },
              seats: [
                {
                  seatNumber: 'L1',
                  deck: 'LOWER',
                  seatType: 'SLEEPER',
                  berthType: 'LOWER_SINGLE_SLEEPER',
                  row: 0,
                  column: 0,
                  isWindow: true,
                  priceMultiplier: 1.0,
                },
              ],
            },
          },
        },
      },
      responses: {
        201: apiSuccess('Seat layout created', { type: 'object' }),
      },
    },
  },

  '/admin/bookings': {
    get: {
      tags: ['Admin'],
      summary: 'List recent bookings or filter by PNR (ADMIN)',
      security: adminSecurity,
      parameters: [
        {
          name: 'pnr',
          in: 'query',
          required: false,
          schema: { type: 'string' },
          example: 'LSD',
        },
      ],
      responses: {
        200: apiSuccess('Admin bookings retrieved', { type: 'array', items: { type: 'object' } }),
      },
    },
  },

  '/admin/coupons': {
    get: {
      tags: ['Admin'],
      summary: 'List all promo coupons (active & expired) (ADMIN)',
      security: adminSecurity,
      responses: {
        200: apiSuccess('All coupons retrieved', {
          type: 'array',
          items: { $ref: '#/components/schemas/Coupon' },
        }),
      },
    },
    post: {
      tags: ['Admin'],
      summary: 'Publish a new promotional coupon (ADMIN)',
      security: adminSecurity,
      requestBody: {
        required: true,
        content: {
          'application/json': {
            example: {
              code: 'WEEKEND150',
              title: 'Flat ₹150 Off Weekend Rides',
              description: 'Flat ₹150 discount on weekend trips ₹500+',
              discountType: 'FLAT',
              discountValue: 150,
              minBookingAmount: 500,
              validFrom: '2026-12-11T00:00:00.000Z',
              validUntil: '2027-01-10T23:59:59.000Z',
            },
          },
        },
      },
      responses: {
        201: apiSuccess('Coupon created', { $ref: '#/components/schemas/Coupon' }),
      },
    },
  },

  '/admin/coupons/{couponId}': {
    delete: {
      tags: ['Admin'],
      summary: 'Delete a coupon and clear its redemption records & cache (ADMIN)',
      security: adminSecurity,
      parameters: [uuidParam('couponId', 'Coupon ID')],
      responses: {
        200: apiSuccess('Coupon deleted', { type: 'object' }),
        404: { $ref: '#/components/responses/NotFound' },
      },
    },
  },

  '/admin/users': {
    get: {
      tags: ['Admin'],
      summary: 'List registered travelers & admins with booking counts (ADMIN)',
      security: adminSecurity,
      responses: {
        200: apiSuccess('Users retrieved', { type: 'array', items: { type: 'object' } }),
      },
    },
  },

  '/admin/notifications/broadcast': {
    post: {
      tags: ['Admin'],
      summary: 'Broadcast an in-app & Socket.IO notification to all active users (ADMIN)',
      security: adminSecurity,
      requestBody: {
        required: true,
        content: {
          'application/json': {
            example: {
              title: 'Weekend Luxury Flash Sale',
              body: 'Use code WEEKEND150 for flat ₹150 off on overnight sleeper coaches.',
              type: 'PROMO',
            },
          },
        },
      },
      responses: {
        200: apiSuccess(
          'Broadcast notification sent',
          { type: 'object' },
          { success: true, data: { sentCount: 11 } }
        ),
      },
    },
  },

  '/admin/support/tickets': {
    get: {
      tags: ['Admin'],
      summary: 'List all customer support tickets (ADMIN)',
      security: adminSecurity,
      responses: {
        200: apiSuccess('All support tickets retrieved', { type: 'array', items: { type: 'object' } }),
      },
    },
  },

  '/admin/support/tickets/{ticketId}': {
    patch: {
      tags: ['Admin'],
      summary: 'Update customer support ticket status (ADMIN)',
      security: adminSecurity,
      parameters: [uuidParam('ticketId', 'Support ticket ID')],
      requestBody: {
        required: true,
        content: {
          'application/json': {
            example: { status: 'RESOLVED' },
          },
        },
      },
      responses: {
        200: apiSuccess('Ticket updated', { type: 'object' }),
      },
    },
  },

  '/admin/assets/upload': {
    post: {
      tags: ['Admin'],
      summary: 'Upload fleet/brand image asset (Cloudinary / R2 / Local storage) (ADMIN)',
      security: adminSecurity,
      requestBody: {
        required: true,
        content: {
          'application/json': {
            example: {
              filename: 'imperial-sleeper.png',
              contentType: 'image/png',
              base64: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk...',
            },
          },
        },
      },
      responses: {
        201: apiSuccess('Asset uploaded', { type: 'object' }),
      },
    },
  },
};
