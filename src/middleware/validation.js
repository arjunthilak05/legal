import { body, param, query, validationResult } from 'express-validator';
import { APIError } from './errorHandler.js';

export const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const errorMessages = errors.array().map(error => error.msg);
    throw new APIError(`Validation failed: ${errorMessages.join(', ')}`, 400);
  }
  next();
};

// Document validation rules
export const validateDocumentUpload = [
  body('title').optional().isLength({ min: 1, max: 200 }).withMessage('Title must be 1-200 characters'),
  body('description').optional().isLength({ max: 1000 }).withMessage('Description must be less than 1000 characters'),
  handleValidationErrors
];

export const validateDocumentId = [
  param('id').isString().isLength({ min: 1 }).withMessage('Document ID is required'),
  handleValidationErrors
];

export const validateDocumentQuery = [
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
  query('status').optional().isIn(['UPLOADED', 'PROCESSING', 'OCR_COMPLETE', 'ANALYSIS_COMPLETE', 'FAILED', 'COMPLETED']).withMessage('Invalid status'),
  query('type').optional().isIn(['CONTRACT', 'AGREEMENT', 'LEASE', 'TERMS_OF_SERVICE', 'PRIVACY_POLICY', 'LEGAL_BRIEF', 'COURT_DOCUMENT', 'PATENT', 'TRADEMARK', 'OTHER']).withMessage('Invalid document type'),
  handleValidationErrors
];

// Analysis validation rules
export const validateAnalysisRequest = [
  param('documentId').isString().isLength({ min: 1 }).withMessage('Document ID is required'),
  body('stages').optional().isArray().withMessage('Stages must be an array'),
  body('stages.*').optional().isIn(['understanding', 'complexity', 'explanation', 'risk', 'all']).withMessage('Invalid analysis stage'),
  handleValidationErrors
];

export const validateExplanationRequest = [
  param('documentId').isString().isLength({ min: 1 }).withMessage('Document ID is required'),
  body('terms').optional().isArray().withMessage('Terms must be an array'),
  body('terms.*').optional().isString().isLength({ min: 1 }).withMessage('Each term must be a non-empty string'),
  body('mode').optional().isIn(['auto', 'manual']).withMessage('Mode must be auto or manual'),
  handleValidationErrors
];

// Chat validation rules
export const validateChatSession = [
  body('documentId').optional().isString().withMessage('Document ID must be a string'),
  body('title').optional().isLength({ min: 1, max: 200 }).withMessage('Title must be 1-200 characters'),
  handleValidationErrors
];

export const validateChatMessage = [
  param('id').isString().isLength({ min: 1 }).withMessage('Session ID is required'),
  body('message').isString().isLength({ min: 1, max: 5000 }).withMessage('Message must be 1-5000 characters'),
  body('type').optional().isIn(['user', 'assistant']).withMessage('Type must be user or assistant'),
  handleValidationErrors
];

// User validation rules
export const validateUserCreation = [
  body('email').isEmail().withMessage('Valid email is required'),
  body('username').optional().isLength({ min: 3, max: 50 }).withMessage('Username must be 3-50 characters'),
  body('name').optional().isLength({ min: 1, max: 100 }).withMessage('Name must be 1-100 characters'),
  body('expertiseLevel').optional().isIn(['BEGINNER', 'INTERMEDIATE', 'ADVANCED', 'EXPERT']).withMessage('Invalid expertise level'),
  handleValidationErrors
];

export const validateUserUpdate = [
  param('id').isString().isLength({ min: 1 }).withMessage('User ID is required'),
  body('username').optional().isLength({ min: 3, max: 50 }).withMessage('Username must be 3-50 characters'),
  body('name').optional().isLength({ min: 1, max: 100 }).withMessage('Name must be 1-100 characters'),
  body('expertiseLevel').optional().isIn(['BEGINNER', 'INTERMEDIATE', 'ADVANCED', 'EXPERT']).withMessage('Invalid expertise level'),
  body('avatar').optional().isURL().withMessage('Avatar must be a valid URL'),
  handleValidationErrors
];

// File validation
export const validateFileUpload = (req, res, next) => {
  if (!req.file) {
    throw new APIError('No file uploaded', 400);
  }

  const allowedMimeTypes = [
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'text/plain',
    'image/png',
    'image/jpeg',
    'image/jpg'
  ];

  if (!allowedMimeTypes.includes(req.file.mimetype)) {
    throw new APIError(`File type ${req.file.mimetype} is not supported`, 400);
  }

  const maxSize = 50 * 1024 * 1024; // 50MB
  if (req.file.size > maxSize) {
    throw new APIError(`File size must be less than 50MB. Current size: ${Math.round(req.file.size / 1024 / 1024)}MB`, 413);
  }

  next();
};

// Generic validation helpers
export const validateUUID = (paramName) => [
  param(paramName).matches(/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i).withMessage(`${paramName} must be a valid UUID`),
  handleValidationErrors
];

export const validateObjectId = (paramName) => [
  param(paramName).isString().isLength({ min: 1 }).withMessage(`${paramName} is required`),
  handleValidationErrors
];

export const validatePagination = [
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
  handleValidationErrors
];

export const sanitizeInput = (req, res, next) => {
  // Sanitize string inputs
  const sanitize = (obj) => {
    for (const key in obj) {
      if (typeof obj[key] === 'string') {
        obj[key] = obj[key].trim();
        // Remove potentially dangerous characters
        obj[key] = obj[key].replace(/[<>]/g, '');
      } else if (typeof obj[key] === 'object' && obj[key] !== null) {
        sanitize(obj[key]);
      }
    }
  };

  if (req.body) sanitize(req.body);
  if (req.query) sanitize(req.query);
  if (req.params) sanitize(req.params);

  next();
};