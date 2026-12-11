export const swaggerTags = [
  { name: 'System', description: 'Service health check & diagnostics' },
  { name: 'Auth', description: 'Registration, password/OTP login, token refresh & reset' },
  { name: 'Users', description: 'Authenticated user profile, preferences & avatar management' },
  { name: 'Passengers', description: 'Saved traveler profiles for faster checkout' },
  { name: 'Locations', description: 'City/station autocomplete, popular routes & recent searches' },
  { name: 'Search & Tracking', description: 'Bus search filters, coach details, schedule & live GPS tracking' },
  { name: 'Seat Reservations', description: '2D/3D seat layouts & 10-minute concurrency-safe seat locks' },
  { name: 'Boarding & Dropping', description: 'Boarding and dropping points with reporting times' },
  { name: 'Coupons & Offers', description: 'Promo code discovery and checkout fare validation' },
  { name: 'Bookings', description: 'Booking creation, trip tabs & PDF ticket retrieval' },
  { name: 'Payments', description: 'Mock & Razorpay payment order creation and verification' },
  { name: 'Cancellations & Refunds', description: 'Full or partial seat cancellations & refund status' },
  { name: 'Notifications', description: 'In-app user notifications & read status updates' },
  { name: 'Reviews', description: 'Verified coach ratings and traveler reviews' },
  { name: 'Support', description: 'FAQs and customer support tickets' },
  { name: 'Admin', description: 'Fleet, schedules, bookings, coupons, users, support & analytics' },
];

export const apiSuccess = (description: string, dataSchema: Record<string, unknown>, example?: unknown) => ({
  description,
  content: {
    'application/json': {
      schema: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          message: { type: 'string' },
          data: dataSchema,
        },
      },
      ...(example !== undefined ? { example } : {}),
    },
  },
});

export const uuidParam = (name: string, description: string, example = 'a799af26-9f81-4bfe-8813-b7b21bae00d0') => ({
  name,
  in: 'path',
  required: true,
  description,
  schema: { type: 'string', format: 'uuid' },
  example,
});

export const swaggerComponents = {
  securitySchemes: {
    bearerAuth: {
      type: 'http',
      scheme: 'bearer',
      bearerFormat: 'JWT',
      description: 'Paste the JWT accessToken returned by POST /auth/login or POST /auth/register',
    },
  },
  responses: {
    Unauthorized: {
      description: 'Missing or invalid JWT bearer token',
      content: {
        'application/json': {
          schema: { $ref: '#/components/schemas/ErrorResponse' },
          example: {
            success: false,
            code: 'UNAUTHORIZED',
            message: 'Authentication required',
          },
        },
      },
    },
    ValidationError: {
      description: 'Request payload or query validation error',
      content: {
        'application/json': {
          schema: { $ref: '#/components/schemas/ErrorResponse' },
          example: {
            success: false,
            code: 'VALIDATION_ERROR',
            message: 'Request validation failed',
            details: { field: ['Invalid input'] },
          },
        },
      },
    },
    NotFound: {
      description: 'Requested resource was not found',
      content: {
        'application/json': {
          schema: { $ref: '#/components/schemas/ErrorResponse' },
          example: {
            success: false,
            code: 'NOT_FOUND',
            message: 'Requested resource not found',
          },
        },
      },
    },
  },
  schemas: {
    ErrorResponse: {
      type: 'object',
      properties: {
        success: { type: 'boolean', example: false },
        code: { type: 'string', example: 'BAD_REQUEST' },
        message: { type: 'string', example: 'Invalid request parameters' },
        details: { type: 'object', additionalProperties: true },
      },
    },
    AuthTokens: {
      type: 'object',
      properties: {
        accessToken: { type: 'string', example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...' },
        refreshToken: { type: 'string', example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...' },
        expiresIn: { type: 'string', example: '15m' },
      },
    },
    UserSummary: {
      type: 'object',
      properties: {
        id: { type: 'string', format: 'uuid' },
        email: { type: 'string', example: 'traveler@lsdtravels.com' },
        phone: { type: 'string', example: '+919876543210' },
        role: { type: 'string', enum: ['CUSTOMER', 'ADMIN', 'SUPER_ADMIN'] },
        isVerified: { type: 'boolean', example: true },
        profile: {
          type: 'object',
          properties: {
            fullName: { type: 'string', example: 'Aarav Sharma' },
            avatarUrl: { type: 'string', nullable: true },
            gender: { type: 'string', enum: ['MALE', 'FEMALE', 'OTHER'], nullable: true },
          },
        },
      },
    },
    SavedPassenger: {
      type: 'object',
      properties: {
        id: { type: 'string', format: 'uuid' },
        fullName: { type: 'string', example: 'Priya Reddy' },
        age: { type: 'integer', example: 27 },
        gender: { type: 'string', enum: ['MALE', 'FEMALE', 'OTHER'] },
        passengerType: { type: 'string', enum: ['ADULT', 'CHILD', 'SENIOR'] },
        isDefault: { type: 'boolean', example: true },
      },
    },
    SeatItem: {
      type: 'object',
      properties: {
        id: { type: 'string', format: 'uuid' },
        seatNumber: { type: 'string', example: 'L1' },
        deck: { type: 'string', enum: ['LOWER', 'UPPER'] },
        seatType: { type: 'string', enum: ['SEATER', 'SLEEPER'] },
        berthType: {
          type: 'string',
          enum: [
            'LOWER_SEATER',
            'LOWER_SINGLE_SLEEPER',
            'LOWER_DOUBLE_SLEEPER',
            'UPPER_SINGLE_SLEEPER',
            'UPPER_DOUBLE_SLEEPER',
          ],
        },
        genderRestriction: { type: 'string', enum: ['NONE', 'FEMALE_ONLY', 'MALE_ONLY'] },
        isWindow: { type: 'boolean', example: true },
        price: { type: 'number', example: 1399 },
        availability: {
          type: 'string',
          enum: ['AVAILABLE', 'OCCUPIED', 'LOCKED_BY_OTHER', 'LOCKED_BY_ME'],
        },
        lockedUntil: { type: 'string', format: 'date-time', nullable: true },
        reservationGroupId: { type: 'string', format: 'uuid', nullable: true },
      },
    },
    Coupon: {
      type: 'object',
      properties: {
        id: { type: 'string', format: 'uuid' },
        code: { type: 'string', example: 'LSDWELCOME' },
        title: { type: 'string', example: 'Flat ₹200 Off on First Ride' },
        description: { type: 'string', example: 'Valid on bookings above ₹799' },
        discountType: { type: 'string', enum: ['FLAT', 'PERCENTAGE'] },
        discountValue: { type: 'number', example: 200 },
        minBookingAmount: { type: 'number', example: 799 },
        maxDiscount: { type: 'number', nullable: true, example: 200 },
        validFrom: { type: 'string', format: 'date-time' },
        validUntil: { type: 'string', format: 'date-time' },
        isActive: { type: 'boolean', example: true },
      },
    },
  },
};
