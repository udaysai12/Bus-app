import swaggerJsdoc from 'swagger-jsdoc';
import { openApiDocument } from '../docs/openapi';

const options: swaggerJsdoc.Options = {
  definition: openApiDocument,
  apis: [],
};

export const swaggerSpec = swaggerJsdoc(options);
