import { PrismaClient } from '@prisma/client';
import { logger } from '../config/logger.js';
import { APIError } from '../middleware/errorHandler.js';
import { PerplexityService } from '../services/perplexityService.js';
import { AIAnalysisService } from '../services/aiAnalysisService.js';

const prisma = new PrismaClient();
const perplexityService = new PerplexityService();
const aiAnalysisService = new AIAnalysisService();

export const createChatSession = async (req, res) => {
  try {
    const { documentId, title } = req.body;
    
    // For demo purposes, get the first user
    let user = await prisma.user.findFirst();
    if (!user) {
      user = await prisma.user.create({
        data: {
          email: 'demo@legalclarify.ai',
          username: 'demo_user',
          name: 'Demo User'
        }
      });
    }

    const chatSession = await prisma.chatSession.create({
      data: {
        userId: user.id,
        documentId: documentId || null,
        title: title || 'New Chat Session',
        messages: []
      },
      include: {
        document: {
          select: {
            id: true,
            originalName: true,
            documentType: true
          }
        }
      }
    });

    res.status(201).json({
      success: true,
      data: chatSession
    });
  } catch (error) {
    logger.error('Error creating chat session:', error);
    throw error;
  }
};

export const getChatSessions = async (req, res) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    
    // For demo, get sessions for the first user
    const user = await prisma.user.findFirst();
    if (!user) {
      return res.json({
        success: true,
        data: [],
        pagination: { page: 1, limit: 20, total: 0, pages: 0 }
      });
    }

    const chatSessions = await prisma.chatSession.findMany({
      where: { userId: user.id },
      include: {
        document: {
          select: {
            id: true,
            originalName: true,
            documentType: true
          }
        }
      },
      orderBy: { updatedAt: 'desc' },
      skip: (page - 1) * limit,
      take: parseInt(limit)
    });

    const total = await prisma.chatSession.count({
      where: { userId: user.id }
    });

    res.json({
      success: true,
      data: chatSessions,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    logger.error('Error getting chat sessions:', error);
    throw error;
  }
};

export const getChatSession = async (req, res) => {
  try {
    const { id } = req.params;
    
    const chatSession = await prisma.chatSession.findUnique({
      where: { id },
      include: {
        document: {
          select: {
            id: true,
            originalName: true,
            documentType: true,
            extractedText: true
          }
        },
        user: {
          select: {
            id: true,
            name: true,
            expertiseLevel: true
          }
        }
      }
    });

    if (!chatSession) {
      throw new APIError('Chat session not found', 404);
    }

    res.json({
      success: true,
      data: chatSession
    });
  } catch (error) {
    logger.error('Error getting chat session:', error);
    throw error;
  }
};

export const sendMessage = async (req, res) => {
  try {
    const { id } = req.params;
    const { message, type = 'user' } = req.body;

    if (!message || !message.trim()) {
      throw new APIError('Message cannot be empty', 400);
    }

    const chatSession = await prisma.chatSession.findUnique({
      where: { id },
      include: {
        document: {
          select: {
            id: true,
            originalName: true,
            extractedText: true,
            documentType: true
          }
        },
        user: {
          select: {
            expertiseLevel: true
          }
        }
      }
    });

    if (!chatSession) {
      throw new APIError('Chat session not found', 404);
    }

    // Add user message to the conversation
    const currentMessages = Array.isArray(chatSession.messages) ? chatSession.messages : [];
    const userMessage = {
      id: Date.now().toString(),
      type: 'user',
      content: message.trim(),
      timestamp: new Date().toISOString()
    };

    let updatedMessages = [...currentMessages, userMessage];

    // Generate AI response
    try {
      const aiResponse = await generateAIResponse(message, chatSession);
      
      const aiMessage = {
        id: (Date.now() + 1).toString(),
        type: 'assistant',
        content: aiResponse.content,
        sources: aiResponse.sources || [],
        confidence: aiResponse.confidence || 0.8,
        timestamp: new Date().toISOString()
      };

      updatedMessages = [...updatedMessages, aiMessage];
    } catch (error) {
      logger.error('Error generating AI response:', error);
      
      const errorMessage = {
        id: (Date.now() + 1).toString(),
        type: 'assistant',
        content: 'I apologize, but I encountered an error while processing your question. Please try again or rephrase your question.',
        error: true,
        timestamp: new Date().toISOString()
      };

      updatedMessages = [...updatedMessages, errorMessage];
    }

    // Update chat session
    const updatedSession = await prisma.chatSession.update({
      where: { id },
      data: {
        messages: updatedMessages,
        title: currentMessages.length === 0 ? message.substring(0, 50) + '...' : chatSession.title,
        updatedAt: new Date()
      },
      include: {
        document: {
          select: {
            id: true,
            originalName: true
          }
        }
      }
    });

    res.json({
      success: true,
      data: {
        session: updatedSession,
        latestMessages: updatedMessages.slice(-2) // Return the last 2 messages (user + AI)
      }
    });

  } catch (error) {
    logger.error('Error sending message:', error);
    throw error;
  }
};

async function generateAIResponse(userMessage, chatSession) {
  try {
    // If there's a document associated with the chat, provide context
    if (chatSession.document && chatSession.document.extractedText) {
      // Use Perplexity for contextual insights
      try {
        const insights = await perplexityService.getContextualInsights(
          chatSession.document.extractedText,
          userMessage
        );
        return {
          content: insights.answer,
          sources: insights.sources,
          confidence: insights.confidence
        };
      } catch (perplexityError) {
        logger.warn('Perplexity service unavailable, using OpenRouter fallback');
        
        // Fallback to OpenRouter for document-specific questions
        const response = await aiAnalysisService.callOpenRouter(`
          Based on this legal document, answer the user's question: "${userMessage}"
          
          Document excerpt:
          ${chatSession.document.extractedText.substring(0, 4000)}
          
          Provide a helpful, accurate response. If the question cannot be answered from the document, say so clearly.
        `);
        
        return {
          content: response,
          confidence: 0.75
        };
      }
    } else {
      // General legal question without document context
      const response = await aiAnalysisService.callOpenRouter(`
        You are a helpful legal AI assistant. Answer this legal question clearly and accurately: "${userMessage}"
        
        Provide practical information while noting that this is general information and not legal advice.
      `);
      
      return {
        content: response,
        confidence: 0.7
      };
    }
  } catch (error) {
    logger.error('Error in AI response generation:', error);
    throw new APIError('Failed to generate response', 500);
  }
}

export const deleteChatSession = async (req, res) => {
  try {
    const { id } = req.params;
    
    const chatSession = await prisma.chatSession.findUnique({
      where: { id }
    });

    if (!chatSession) {
      throw new APIError('Chat session not found', 404);
    }

    await prisma.chatSession.delete({
      where: { id }
    });

    logger.info(`Chat session deleted: ${id}`);

    res.json({
      success: true,
      message: 'Chat session deleted successfully'
    });
  } catch (error) {
    logger.error('Error deleting chat session:', error);
    throw error;
  }
};