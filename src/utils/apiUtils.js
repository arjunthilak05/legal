import { logger } from '../config/logger.js';

export class APIUtils {
  static createSuccessResponse(data, message = 'Success') {
    return {
      success: true,
      message,
      data,
      timestamp: new Date().toISOString()
    };
  }

  static createErrorResponse(error, statusCode = 500) {
    return {
      success: false,
      error: error.message || error,
      statusCode,
      timestamp: new Date().toISOString()
    };
  }

  static createPaginationResponse(data, page, limit, total) {
    return {
      success: true,
      data,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit),
        hasNext: page * limit < total,
        hasPrev: page > 1
      },
      timestamp: new Date().toISOString()
    };
  }

  static validatePaginationParams(page = 1, limit = 10) {
    const validatedPage = Math.max(1, parseInt(page) || 1);
    const validatedLimit = Math.min(100, Math.max(1, parseInt(limit) || 10));
    
    return {
      page: validatedPage,
      limit: validatedLimit,
      offset: (validatedPage - 1) * validatedLimit
    };
  }

  static extractQueryParams(req, allowedParams = []) {
    const params = {};
    
    for (const param of allowedParams) {
      if (req.query[param] !== undefined) {
        params[param] = req.query[param];
      }
    }
    
    return params;
  }

  static logAPICall(req, res, startTime) {
    const duration = Date.now() - startTime;
    const logData = {
      method: req.method,
      url: req.originalUrl,
      statusCode: res.statusCode,
      duration: `${duration}ms`,
      userAgent: req.get('User-Agent'),
      ip: req.ip
    };
    
    if (res.statusCode >= 400) {
      logger.error('API Error:', logData);
    } else {
      logger.info('API Call:', logData);
    }
  }

  static sanitizeInput(input) {
    if (typeof input === 'string') {
      return input.trim().replace(/[<>]/g, '');
    }
    return input;
  }

  static parseJSONSafely(jsonString, defaultValue = null) {
    try {
      return JSON.parse(jsonString);
    } catch (error) {
      logger.warn(`Failed to parse JSON: ${jsonString}`);
      return defaultValue;
    }
  }

  static generateRequestId() {
    return `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  static isValidEmail(email) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }

  static rateLimitInfo(req) {
    return {
      limit: req.rateLimit?.limit,
      remaining: req.rateLimit?.remaining,
      reset: req.rateLimit?.reset
    };
  }
}