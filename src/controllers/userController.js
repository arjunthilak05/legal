import { PrismaClient } from '@prisma/client';
import { logger } from '../config/logger.js';
import { APIError } from '../middleware/errorHandler.js';

const prisma = new PrismaClient();

export const createUser = async (req, res) => {
  try {
    const { email, username, name, expertiseLevel = 'BEGINNER' } = req.body;

    if (!email) {
      throw new APIError('Email is required', 400);
    }

    // Check if user already exists
    const existingUser = await prisma.user.findFirst({
      where: {
        OR: [
          { email },
          { username: username || '' }
        ]
      }
    });

    if (existingUser) {
      throw new APIError('User with this email or username already exists', 409);
    }

    const user = await prisma.user.create({
      data: {
        email,
        username,
        name,
        expertiseLevel
      }
    });

    res.status(201).json({
      success: true,
      data: {
        id: user.id,
        email: user.email,
        username: user.username,
        name: user.name,
        expertiseLevel: user.expertiseLevel,
        createdAt: user.createdAt
      }
    });
  } catch (error) {
    logger.error('Error creating user:', error);
    throw error;
  }
};

export const getUser = async (req, res) => {
  try {
    const { id } = req.params;
    
    const user = await prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        email: true,
        username: true,
        name: true,
        avatar: true,
        role: true,
        plan: true,
        expertiseLevel: true,
        documentsProcessed: true,
        apiUsageCount: true,
        lastLogin: true,
        createdAt: true,
        updatedAt: true
      }
    });

    if (!user) {
      throw new APIError('User not found', 404);
    }

    res.json({
      success: true,
      data: user
    });
  } catch (error) {
    logger.error('Error getting user:', error);
    throw error;
  }
};

export const updateUser = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, username, expertiseLevel, avatar } = req.body;
    
    const user = await prisma.user.findUnique({
      where: { id }
    });

    if (!user) {
      throw new APIError('User not found', 404);
    }

    const updateData = {};
    if (name !== undefined) updateData.name = name;
    if (username !== undefined) updateData.username = username;
    if (expertiseLevel !== undefined) updateData.expertiseLevel = expertiseLevel;
    if (avatar !== undefined) updateData.avatar = avatar;

    const updatedUser = await prisma.user.update({
      where: { id },
      data: updateData,
      select: {
        id: true,
        email: true,
        username: true,
        name: true,
        avatar: true,
        expertiseLevel: true,
        updatedAt: true
      }
    });

    res.json({
      success: true,
      data: updatedUser
    });
  } catch (error) {
    logger.error('Error updating user:', error);
    throw error;
  }
};

export const getUserHistory = async (req, res) => {
  try {
    const { id } = req.params;
    const { page = 1, limit = 10, type } = req.query;
    
    const user = await prisma.user.findUnique({
      where: { id }
    });

    if (!user) {
      throw new APIError('User not found', 404);
    }

    const where = { userId: id };
    
    // Get documents
    const documents = await prisma.document.findMany({
      where,
      select: {
        id: true,
        originalName: true,
        documentType: true,
        status: true,
        createdAt: true,
        summary: true,
        complexity: true
      },
      orderBy: { createdAt: 'desc' },
      skip: type === 'documents' ? (page - 1) * limit : 0,
      take: type === 'documents' ? parseInt(limit) : 5
    });

    // Get chat sessions
    const chatSessions = await prisma.chatSession.findMany({
      where,
      select: {
        id: true,
        title: true,
        createdAt: true,
        updatedAt: true,
        document: {
          select: {
            originalName: true
          }
        }
      },
      orderBy: { updatedAt: 'desc' },
      skip: type === 'chats' ? (page - 1) * limit : 0,
      take: type === 'chats' ? parseInt(limit) : 5
    });

    // Get recent API usage
    const apiUsage = await prisma.aPIUsage.findMany({
      where,
      select: {
        provider: true,
        model: true,
        tokensUsed: true,
        cost: true,
        success: true,
        timestamp: true
      },
      orderBy: { timestamp: 'desc' },
      take: 10
    });

    res.json({
      success: true,
      data: {
        documents,
        chatSessions,
        apiUsage,
        totalDocuments: await prisma.document.count({ where }),
        totalChatSessions: await prisma.chatSession.count({ where })
      }
    });
  } catch (error) {
    logger.error('Error getting user history:', error);
    throw error;
  }
};

export const getUserStats = async (req, res) => {
  try {
    const { id } = req.params;
    
    const user = await prisma.user.findUnique({
      where: { id }
    });

    if (!user) {
      throw new APIError('User not found', 404);
    }

    // Get document statistics
    const documentStats = await prisma.document.groupBy({
      by: ['status'],
      where: { userId: id },
      _count: {
        status: true
      }
    });

    const documentTypeStats = await prisma.document.groupBy({
      by: ['documentType'],
      where: { userId: id },
      _count: {
        documentType: true
      }
    });

    // Get API usage statistics
    const apiStats = await prisma.aPIUsage.groupBy({
      by: ['provider'],
      where: { userId: id },
      _count: {
        provider: true
      },
      _sum: {
        cost: true,
        tokensUsed: true
      }
    });

    // Get monthly activity
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const recentActivity = await prisma.document.findMany({
      where: {
        userId: id,
        createdAt: {
          gte: thirtyDaysAgo
        }
      },
      select: {
        createdAt: true
      },
      orderBy: { createdAt: 'asc' }
    });

    // Group by day for activity chart
    const activityByDay = {};
    recentActivity.forEach(doc => {
      const day = doc.createdAt.toISOString().split('T')[0];
      activityByDay[day] = (activityByDay[day] || 0) + 1;
    });

    res.json({
      success: true,
      data: {
        overview: {
          totalDocuments: user.documentsProcessed,
          totalApiCalls: user.apiUsageCount,
          memberSince: user.createdAt,
          lastActive: user.lastLogin
        },
        documentStats: {
          byStatus: documentStats,
          byType: documentTypeStats
        },
        apiUsage: {
          byProvider: apiStats,
          totalCost: apiStats.reduce((sum, stat) => sum + (stat._sum.cost || 0), 0),
          totalTokens: apiStats.reduce((sum, stat) => sum + (stat._sum.tokensUsed || 0), 0)
        },
        activityChart: activityByDay
      }
    });
  } catch (error) {
    logger.error('Error getting user stats:', error);
    throw error;
  }
};