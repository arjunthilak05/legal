import express from 'express';
import { asyncHandler } from '../middleware/errorHandler.js';
import {
  createUser,
  getUser,
  updateUser,
  getUserHistory,
  getUserStats
} from '../controllers/userController.js';

const router = express.Router();

// Routes
router.post('/', asyncHandler(createUser));
router.get('/:id', asyncHandler(getUser));
router.put('/:id', asyncHandler(updateUser));
router.get('/:id/history', asyncHandler(getUserHistory));
router.get('/:id/stats', asyncHandler(getUserStats));

export default router;