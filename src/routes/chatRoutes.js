import express from 'express';
import { asyncHandler } from '../middleware/errorHandler.js';
import {
  createChatSession,
  getChatSessions,
  getChatSession,
  sendMessage,
  deleteChatSession
} from '../controllers/chatController.js';

const router = express.Router();

// Routes
router.post('/sessions', asyncHandler(createChatSession));
router.get('/sessions', asyncHandler(getChatSessions));
router.get('/sessions/:id', asyncHandler(getChatSession));
router.post('/sessions/:id/messages', asyncHandler(sendMessage));
router.delete('/sessions/:id', asyncHandler(deleteChatSession));

export default router;