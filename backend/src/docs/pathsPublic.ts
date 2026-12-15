import { apiSuccess, uuidParam } from './components';

export const publicPaths: Record<string, Record<string, unknown>> = {
  '/health': {
    get: {
      tags: ['System'],
      summary: 'Check backend API, Redis, and file storage health',
      servers: [{ url: '/', description: 'Service Root' }],
      responses: {
        200: {
          description: 'Service healthy',
          content: {
            'application/json': {
              example: {
                success: true,
                service: 'lsd-travels-backend',
                redis: 'ok',
                storage: 'local',
                timestamp: '2026-12-11T07:30:00.000Z',
              },
            },
          },
        },
      },
    },
  },

  '/auth/register': {
    post: {
      tags: ['Auth'],
      summary: 'Register a new customer account',
      requestBody: {
        required: true,
        content: {
          'application/json': {
            schema: {
              type: 'object',
              required: ['fullName', 'password'],
              properties: {
                fullName: { type: 'string', minLength: 2, maxLength: 100 },
                email: { type: 'string', format: 'email' },
                phone: { type: 'string', example: '+919876543210' },
                password: { type: 'string', minLength: 6, maxLength: 72 },
              },
            },
            example: {
              fullName: 'Aarav Sharma',
              email: 'aarav@lsdtravels.com',
              phone: '+919876543210',
              password: 'Travel@123',
            },
          },
        },
      },
      responses: {
        201: apiSuccess(
          'Account registered successfully',
          {
            type: 'object',
            properties: {
              user: { $ref: '#/components/schemas/UserSummary' },
              tokens: { $ref: '#/components/schemas/AuthTokens' },
            },
          },
          {
            success: true,
            message: 'Registration successful',
            data: {
              user: {
                id: 'c1e2f3a4-5678-4abc-9def-1234567890ab',
                email: 'aarav@lsdtravels.com',
                phone: '+919876543210',
                role: 'CUSTOMER',
              },
              tokens: {
                accessToken: 'eyJhbGciOiJIUzI1NiIs...',
                refreshToken: 'eyJhbGciOiJIUzI1NiIs...',
                expiresIn: '15m',
              },
            },
          }
        ),
        400: { $ref: '#/components/responses/ValidationError' },
      },
    },
  },

  '/auth/login': {
    post: {
      tags: ['Auth'],
      summary: 'Login with email/phone + password or 6-digit OTP',
      requestBody: {
        required: true,
        content: {
          'application/json': {
            schema: {
              type: 'object',
              required: ['identifier'],
              properties: {
                identifier: { type: 'string' },
                password: { type: 'string', minLength: 6 },
                otp: { type: 'string', minLength: 6, maxLength: 6 },
              },
            },
            examples: {
              customerPassword: {
                summary: 'Customer password login',
                value: {
                  identifier: 'traveler@lsdtravels.com',
                  password: 'Travel@123',
                },
              },
              adminPassword: {
                summary: 'Admin console login',
                value: {
                  identifier: 'admin@lsdtravels.com',
                  password: 'Admin@12345',
                },
              },
              otpLogin: {
                summary: 'OTP login (after POST /auth/send-otp)',
                value: {
                  identifier: '+919876543210',
                  otp: '123456',
                },
              },
            },
          },
        },
      },
      responses: {
        200: apiSuccess('Login successful', {
          type: 'object',
          properties: {
            user: { $ref: '#/components/schemas/UserSummary' },
            tokens: { $ref: '#/components/schemas/AuthTokens' },
          },
        }),
        401: { $ref: '#/components/responses/Unauthorized' },
      },
    },
  },

  '/auth/send-otp': {
    post: {
      tags: ['Auth'],
      summary: 'Send 6-digit verification/login OTP to phone or email',
      requestBody: {
        required: true,
        content: {
          'application/json': {
            schema: {
              type: 'object',
              required: ['target'],
              properties: {
                target: { type: 'string' },
                channel: { type: 'string', enum: ['PHONE', 'EMAIL'], default: 'PHONE' },
                purpose: {
                  type: 'string',
                  enum: ['LOGIN', 'REGISTER', 'RESET_PASSWORD', 'VERIFY'],
                  default: 'VERIFY',
                },
              },
            },
            example: {
              target: '+919876543210',
              channel: 'PHONE',
              purpose: 'LOGIN',
            },
          },
        },
      },
      responses: {
        200: apiSuccess(
          'OTP generated',
          { type: 'object' },
          {
            success: true,
            message: 'OTP sent successfully',
            data: { target: '+919876543210', expiresAt: '2026-12-11T07:40:00.000Z', devOtp: '123456' },
          }
        ),
      },
    },
  },

  '/auth/verify-otp': {
    post: {
      tags: ['Auth'],
      summary: 'Verify a 6-digit OTP code',
      requestBody: {
        required: true,
        content: {
          'application/json': {
            example: { target: '+919876543210', purpose: 'LOGIN', otp: '123456' },
          },
        },
      },
      responses: {
        200: apiSuccess('OTP verified', { type: 'object' }, { success: true, data: { verified: true } }),
      },
    },
  },

  '/auth/refresh': {
    post: {
      tags: ['Auth'],
      summary: 'Rotate refresh token and issue new access/refresh JWT pair',
      requestBody: {
        required: true,
        content: {
          'application/json': {
            example: { refreshToken: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...' },
          },
        },
      },
      responses: {
        200: apiSuccess('Tokens refreshed', {
          type: 'object',
          properties: { tokens: { $ref: '#/components/schemas/AuthTokens' } },
        }),
        401: { $ref: '#/components/responses/Unauthorized' },
      },
    },
  },

  '/auth/logout': {
    post: {
      tags: ['Auth'],
      summary: 'Revoke active refresh token session',
      security: [{ bearerAuth: [] }, {}],
      requestBody: {
        required: false,
        content: {
          'application/json': {
            example: { refreshToken: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...' },
          },
        },
      },
      responses: {
        200: apiSuccess('Logged out successfully', { type: 'object' }, { success: true, data: { loggedOut: true } }),
      },
    },
  },

  '/auth/forgot-password': {
    post: {
      tags: ['Auth'],
      summary: 'Request password reset OTP by email or phone',
      requestBody: {
        required: true,
        content: {
          'application/json': {
            example: { identifier: 'traveler@lsdtravels.com' },
          },
        },
      },
      responses: {
        200: apiSuccess('Reset OTP sent', { type: 'object' }),
      },
    },
  },

  '/auth/reset-password': {
    post: {
      tags: ['Auth'],
      summary: 'Reset password using OTP',
      requestBody: {
        required: true,
        content: {
          'application/json': {
            example: {
              identifier: 'traveler@lsdtravels.com',
              otp: '123456',
              newPassword: 'NewTravel@123',
            },
          },
        },
      },
      responses: {
        200: apiSuccess('Password updated', { type: 'object' }),
      },
    },
  },

  '/users/me': {
    get: {
      tags: ['Users'],
      summary: 'Get authenticated user profile, preferences & default passengers',
      security: [{ bearerAuth: [] }],
      responses: {
        200: apiSuccess('Profile retrieved', { $ref: '#/components/schemas/UserSummary' }),
        401: { $ref: '#/components/responses/Unauthorized' },
      },
    },
    patch: {
      tags: ['Users'],
      summary: 'Update user profile, notification preferences, language, FCM token, or password',
      security: [{ bearerAuth: [] }],
      requestBody: {
        required: true,
        content: {
          'application/json': {
            example: {
              fullName: 'Aarav Sharma',
              gender: 'MALE',
              preferredLanguage: 'en',
              notificationPreferences: {
                bookingUpdates: true,
                journeyReminders: true,
                promotionalOffers: false,
              },
            },
          },
        },
      },
      responses: {
        200: apiSuccess('Profile updated', { $ref: '#/components/schemas/UserSummary' }),
        401: { $ref: '#/components/responses/Unauthorized' },
      },
    },
    delete: {
      tags: ['Users'],
      summary: 'Soft-delete the authenticated user account',
      security: [{ bearerAuth: [] }],
      responses: {
        200: apiSuccess('Account deleted', { type: 'object' }),
        401: { $ref: '#/components/responses/Unauthorized' },
      },
    },
  },

  '/users/me/avatar': {
    post: {
      tags: ['Users'],
      summary: 'Upload or replace user profile avatar (Base64 image)',
      security: [{ bearerAuth: [] }],
      requestBody: {
        required: true,
        content: {
          'application/json': {
            example: {
              imageBase64: '/9j/4AAQSkZJRgABAQAAAQABAAD...',
              mimeType: 'image/jpeg',
            },
          },
        },
      },
      responses: {
        200: apiSuccess('Avatar updated', { $ref: '#/components/schemas/UserSummary' }),
      },
    },
    delete: {
      tags: ['Users'],
      summary: 'Remove user profile avatar',
      security: [{ bearerAuth: [] }],
      responses: {
        200: apiSuccess('Avatar removed', { $ref: '#/components/schemas/UserSummary' }),
      },
    },
  },

  '/users/me/fcm-token': {
    post: {
      tags: ['Users'],
      summary: 'Register or clear the Firebase Cloud Messaging (FCM) device token',
      security: [{ bearerAuth: [] }],
      requestBody: {
        required: true,
        content: {
          'application/json': {
            example: {
              fcmToken: 'dQw4w9WgXcQ:APA91bExampleFirebaseDeviceTokenString',
            },
          },
        },
      },
      responses: {
        200: apiSuccess('Device FCM token registered', {
          type: 'object',
          properties: { registered: { type: 'boolean', example: true } },
        }),
        401: { $ref: '#/components/responses/Unauthorized' },
      },
    },
  },

  '/passengers': {
    get: {
      tags: ['Passengers'],
      summary: 'List saved co-travelers for the authenticated user',
      security: [{ bearerAuth: [] }],
      responses: {
        200: apiSuccess('Saved passengers retrieved', {
          type: 'array',
          items: { $ref: '#/components/schemas/SavedPassenger' },
        }),
      },
    },
    post: {
      tags: ['Passengers'],
      summary: 'Save a new traveler profile',
      security: [{ bearerAuth: [] }],
      requestBody: {
        required: true,
        content: {
          'application/json': {
            example: {
              fullName: 'Priya Reddy',
              age: 27,
              gender: 'FEMALE',
              passengerType: 'ADULT',
              isDefault: false,
            },
          },
        },
      },
      responses: {
        201: apiSuccess('Passenger saved', { $ref: '#/components/schemas/SavedPassenger' }),
      },
    },
  },

  '/passengers/{passengerId}': {
    patch: {
      tags: ['Passengers'],
      summary: 'Update a saved traveler',
      security: [{ bearerAuth: [] }],
      parameters: [uuidParam('passengerId', 'Saved passenger ID')],
      requestBody: {
        required: true,
        content: {
          'application/json': {
            example: { fullName: 'Priya Reddy', age: 28, isDefault: true },
          },
        },
      },
      responses: {
        200: apiSuccess('Passenger updated', { $ref: '#/components/schemas/SavedPassenger' }),
      },
    },
    delete: {
      tags: ['Passengers'],
      summary: 'Delete a saved traveler',
      security: [{ bearerAuth: [] }],
      parameters: [uuidParam('passengerId', 'Saved passenger ID')],
      responses: {
        200: apiSuccess('Passenger deleted', { type: 'object' }),
      },
    },
  },

  '/locations/search': {
    get: {
      tags: ['Locations'],
      summary: 'Autocomplete cities and bus stations by name or code',
      parameters: [
        {
          name: 'q',
          in: 'query',
          description: 'Search query (city, state, or code)',
          schema: { type: 'string' },
          example: 'Hyderabad',
        },
      ],
      responses: {
        200: apiSuccess('Matching locations retrieved', { type: 'array', items: { type: 'object' } }),
      },
    },
  },

  '/locations/popular': {
    get: {
      tags: ['Locations'],
      summary: 'Get popular cities and top intercity routes',
      responses: {
        200: apiSuccess('Popular locations and routes retrieved', { type: 'object' }),
      },
    },
  },

  '/locations/recent': {
    get: {
      tags: ['Locations'],
      summary: 'Get recent searched routes (personalized when authenticated)',
      security: [{ bearerAuth: [] }, {}],
      responses: {
        200: apiSuccess('Recent searches retrieved', { type: 'array', items: { type: 'object' } }),
      },
    },
    post: {
      tags: ['Locations'],
      summary: 'Save a route search into user history',
      security: [{ bearerAuth: [] }],
      requestBody: {
        required: true,
        content: {
          'application/json': {
            example: {
              originCityId: '493832bf-1f27-4387-9461-8ead50600659',
              destinationCityId: '35cac407-2fbf-4177-8b1c-66e9786ca2a4',
              travelDate: '2026-12-12',
            },
          },
        },
      },
      responses: {
        200: apiSuccess('Recent search recorded', { type: 'object' }),
      },
    },
  },

  '/buses/search': {
    get: {
      tags: ['Search & Tracking'],
      summary: 'Search available buses with filters, seat availability & sorting',
      parameters: [
        { name: 'originCityId', in: 'query', schema: { type: 'string' }, example: '493832bf-1f27-4387-9461-8ead50600659' },
        { name: 'destinationCityId', in: 'query', schema: { type: 'string' }, example: '35cac407-2fbf-4177-8b1c-66e9786ca2a4' },
        { name: 'origin', in: 'query', schema: { type: 'string' }, example: 'Hyderabad' },
        { name: 'destination', in: 'query', schema: { type: 'string' }, example: 'Bengaluru' },
        { name: 'date', in: 'query', schema: { type: 'string', example: '2026-12-12' } },
        { name: 'isAc', in: 'query', schema: { type: 'string', enum: ['true', 'false'] } },
        { name: 'sleeper', in: 'query', schema: { type: 'string', enum: ['true', 'false'] } },
        { name: 'seater', in: 'query', schema: { type: 'string', enum: ['true', 'false'] } },
        { name: 'berthType', in: 'query', schema: { type: 'string', enum: ['SINGLE', 'DOUBLE'] } },
        { name: 'category', in: 'query', schema: { type: 'string', example: 'AC_SLEEPER' } },
        { name: 'operatorId', in: 'query', schema: { type: 'string' } },
        { name: 'minFare', in: 'query', schema: { type: 'number' } },
        { name: 'maxFare', in: 'query', schema: { type: 'number' } },
        { name: 'minRating', in: 'query', schema: { type: 'number' } },
        { name: 'minSeats', in: 'query', schema: { type: 'integer' } },
        { name: 'womenFriendly', in: 'query', schema: { type: 'string', enum: ['true', 'false'] } },
        { name: 'amenities', in: 'query', schema: { type: 'string', example: 'WIFI,CHARGING' } },
        { name: 'departureSlot', in: 'query', schema: { type: 'string', enum: ['MORNING', 'AFTERNOON', 'EVENING', 'NIGHT'] } },
        { name: 'arrivalSlot', in: 'query', schema: { type: 'string', enum: ['MORNING', 'AFTERNOON', 'EVENING', 'NIGHT'] } },
        {
          name: 'sortBy',
          in: 'query',
          schema: {
            type: 'string',
            enum: [
              'recommended',
              'price_asc',
              'price_desc',
              'departure_asc',
              'departure_desc',
              'arrival_asc',
              'duration_asc',
              'rating_desc',
            ],
            default: 'recommended',
          },
        },
        { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
        { name: 'limit', in: 'query', schema: { type: 'integer', default: 20 } },
      ],
      responses: {
        200: apiSuccess('Schedules retrieved with pagination meta', {
          type: 'array',
          items: { type: 'object' },
        }),
      },
    },
  },

  '/buses/{busId}': {
    get: {
      tags: ['Search & Tracking'],
      summary: 'Get coach details, amenities, policies & reviews',
      parameters: [uuidParam('busId', 'Bus ID')],
      responses: {
        200: apiSuccess('Bus details retrieved', { type: 'object' }),
        404: { $ref: '#/components/responses/NotFound' },
      },
    },
  },

  '/schedules/{scheduleId}': {
    get: {
      tags: ['Search & Tracking'],
      summary: 'Get full schedule, route stops, coach & fare details',
      parameters: [uuidParam('scheduleId', 'Bus schedule ID')],
      responses: {
        200: apiSuccess('Schedule details retrieved', { type: 'object' }),
        404: { $ref: '#/components/responses/NotFound' },
      },
    },
  },

  '/schedules/{scheduleId}/tracking': {
    get: {
      tags: ['Search & Tracking'],
      summary: 'Get live GPS coach coordinates, speed & ETA',
      parameters: [uuidParam('scheduleId', 'Bus schedule ID')],
      responses: {
        200: apiSuccess(
          'Live tracking telemetry retrieved',
          { type: 'object' },
          {
            success: true,
            message: 'Live tracking status retrieved',
            data: {
              scheduleId: 'a799af26-9f81-4bfe-8813-b7b21bae00d0',
              status: 'IN_TRANSIT',
              latitude: 15.8281,
              longitude: 78.0373,
              speedKmh: 76,
              nextStop: 'Kurnool Bypass',
            },
          }
        ),
      },
    },
  },
};
