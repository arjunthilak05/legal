import express from 'express';
import { asyncHandler } from '../middleware/errorHandler.js';
import {
  analyzeDocument,
  getAnalysis,
  generateExplanations,
  getExplanations
} from '../controllers/analysisController.js';

const router = express.Router();

// Routes
router.post('/analyze/:documentId', asyncHandler(analyzeDocument));
router.get('/:documentId', asyncHandler(getAnalysis));
router.post('/explain/:documentId', asyncHandler(generateExplanations));
router.get('/explanations/:documentId', asyncHandler(getExplanations));

export default router;