import swaggerJsdoc from 'swagger-jsdoc';
import { env } from './env';

const options: swaggerJsdoc.Options = {
  definition: {
    openapi: '3.0.3',
    info: {
      title: 'LSD Travels Bus Booking API',
      version: '1.0.0',
      description:
        'Production REST & Real-Time API for LSD Travels (Mobile App & Admin Dashboard). Supports JWT auth, bus search, 2D/3D-ready seat layouts, concurrency-safe seat locking, bookings, mock/Razorpay payments, cancellations, and admin analytics.',
    },
    servers: [
      {
        url: `http://localhost:${env.PORT}${env.API_PREFIX}`,
        description: 'Local Development Server',
      },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
      },
    },
  },
  apis: ['./src/modules/**/*.routes.ts', './src/docs/*.yaml'],
};

export const swaggerSpec = swaggerJsdoc(options);
