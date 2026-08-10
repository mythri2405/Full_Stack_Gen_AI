/**
 * Optional API key authentication middleware.
 * When API_KEY is set in the environment, all protected routes require
 * a matching X-API-Key header. When unset, auth is bypassed (development mode).
 */

const API_KEY = process.env.API_KEY?.trim() || '';
const HEADER_NAME = 'x-api-key';

/**
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
export const apiKeyAuth = (req, res, next) => {
  if (!API_KEY) {
    return next();
  }

  const providedKey = req.headers[HEADER_NAME];

  if (typeof providedKey !== 'string' || providedKey.trim() !== API_KEY) {
    return res.status(401).json({
      success: false,
      error: {
        code: 'UNAUTHORIZED',
        message: 'Invalid or missing API key. Provide a valid X-API-Key header.',
      },
    });
  }

  return next();
};

/** Whether API key enforcement is active */
export const isApiKeyAuthEnabled = () => Boolean(API_KEY);

export default apiKeyAuth;
