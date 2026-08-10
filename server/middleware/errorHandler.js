/**
 * Centralized error handler for Express.
 * Maps domain errors to consistent HTTP responses.
 */

import { AiServiceError, AiValidationError } from '../services/aiService.js';
import { TravelPlanFormatError } from '../utils/responseFormatter.js';

/**
 * @param {unknown} error
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} _next
 */
export const errorHandler = (error, req, res, _next) => {
  if (error instanceof AiValidationError) {
    return res.status(400).json({
      success: false,
      error: {
        code: error.code,
        message: error.message,
        details: error.details,
      },
    });
  }

  if (error instanceof TravelPlanFormatError) {
    return res.status(502).json({
      success: false,
      error: {
        code: 'AI_FORMAT_ERROR',
        message: error.message,
        details: error.details,
      },
    });
  }

  if (error instanceof AiServiceError) {
    const statusCode =
      error.statusCode >= 400 && error.statusCode < 600 ? error.statusCode : 502;

    return res.status(statusCode).json({
      success: false,
      error: {
        code: error.code,
        message: error.message,
      },
    });
  }

  console.error('[errorHandler] Unhandled error:', {
    path: req.path,
    method: req.method,
    error: error instanceof Error ? error.message : String(error),
  });

  return res.status(500).json({
    success: false,
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: 'An unexpected error occurred while processing your request.',
    },
  });
};

export default errorHandler;
