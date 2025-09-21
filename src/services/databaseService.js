import { PrismaClient } from '@prisma/client';
import { logger } from '../config/logger.js';

class DatabaseService {
  constructor() {
    this.prisma = new PrismaClient({
      log: process.env.NODE_ENV === 'development' ? ['query', 'info', 'warn', 'error'] : ['error'],
      errorFormat: 'pretty'
    });
  }

  async connect() {
    try {
      await this.prisma.$connect();
      logger.info('Database connected successfully');
      return true;
    } catch (error) {
      logger.error('Database connection failed:', error);
      throw error;
    }
  }

  async disconnect() {
    try {
      await this.prisma.$disconnect();
      logger.info('Database disconnected successfully');
    } catch (error) {
      logger.error('Database disconnection failed:', error);
      throw error;
    }
  }

  async healthCheck() {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return { status: 'healthy', timestamp: new Date().toISOString() };
    } catch (error) {
      logger.error('Database health check failed:', error);
      return { status: 'unhealthy', error: error.message, timestamp: new Date().toISOString() };
    }
  }

  // User operations
  async createUser(userData) {
    try {
      return await this.prisma.user.create({
        data: userData,
        select: {
          id: true,
          email: true,
          username: true,
          name: true,
          expertiseLevel: true,
          createdAt: true
        }
      });
    } catch (error) {
      logger.error('Error creating user:', error);
      throw error;
    }
  }

  async findUserByEmail(email) {
    try {
      return await this.prisma.user.findUnique({
        where: { email },
        select: {
          id: true,
          email: true,
          username: true,
          name: true,
          expertiseLevel: true,
          role: true,
          plan: true
        }
      });
    } catch (error) {
      logger.error('Error finding user by email:', error);
      throw error;
    }
  }

  async getOrCreateDemoUser() {
    try {
      let user = await this.prisma.user.findFirst({
        where: { email: 'demo@legalclarify.ai' }
      });

      if (!user) {
        user = await this.prisma.user.create({
          data: {
            email: 'demo@legalclarify.ai',
            username: 'demo_user',
            name: 'Demo User',
            expertiseLevel: 'INTERMEDIATE'
          }
        });
        logger.info('Created demo user');
      }

      return user;
    } catch (error) {
      logger.error('Error getting or creating demo user:', error);
      throw error;
    }
  }

  // Document operations
  async createDocument(documentData) {
    try {
      return await this.prisma.document.create({
        data: documentData,
        include: {
          user: {
            select: { id: true, name: true, email: true }
          }
        }
      });
    } catch (error) {
      logger.error('Error creating document:', error);
      throw error;
    }
  }

  async updateDocument(id, updateData) {
    try {
      return await this.prisma.document.update({
        where: { id },
        data: updateData,
        include: {
          user: {
            select: { id: true, name: true }
          },
          analyses: true,
          explanations: true
        }
      });
    } catch (error) {
      logger.error('Error updating document:', error);
      throw error;
    }
  }

  async getDocumentById(id) {
    try {
      return await this.prisma.document.findUnique({
        where: { id },
        include: {
          user: {
            select: { id: true, name: true, email: true }
          },
          analyses: {
            orderBy: { createdAt: 'desc' }
          },
          explanations: {
            orderBy: { term: 'asc' }
          }
        }
      });
    } catch (error) {
      logger.error('Error getting document by ID:', error);
      throw error;
    }
  }

  async getDocuments(filters = {}, pagination = {}) {
    try {
      const { page = 1, limit = 10 } = pagination;
      const offset = (page - 1) * limit;

      const where = {};
      if (filters.status) where.status = filters.status;
      if (filters.documentType) where.documentType = filters.documentType;
      if (filters.userId) where.userId = filters.userId;

      const [documents, total] = await Promise.all([
        this.prisma.document.findMany({
          where,
          include: {
            user: {
              select: { id: true, name: true }
            }
          },
          orderBy: { createdAt: 'desc' },
          skip: offset,
          take: limit
        }),
        this.prisma.document.count({ where })
      ]);

      return { documents, total };
    } catch (error) {
      logger.error('Error getting documents:', error);
      throw error;
    }
  }

  // Analysis operations
  async createAnalysis(analysisData) {
    try {
      return await this.prisma.analysis.create({
        data: analysisData
      });
    } catch (error) {
      logger.error('Error creating analysis:', error);
      throw error;
    }
  }

  async getAnalysesByDocumentId(documentId) {
    try {
      return await this.prisma.analysis.findMany({
        where: { documentId },
        orderBy: { createdAt: 'desc' }
      });
    } catch (error) {
      logger.error('Error getting analyses:', error);
      throw error;
    }
  }

  // Explanation operations
  async createExplanation(explanationData) {
    try {
      return await this.prisma.explanation.create({
        data: explanationData
      });
    } catch (error) {
      logger.error('Error creating explanation:', error);
      throw error;
    }
  }

  async createMultipleExplanations(explanationsData) {
    try {
      return await this.prisma.explanation.createMany({
        data: explanationsData,
        skipDuplicates: true
      });
    } catch (error) {
      logger.error('Error creating multiple explanations:', error);
      throw error;
    }
  }

  async getExplanationsByDocumentId(documentId, filters = {}) {
    try {
      const where = { documentId };
      if (filters.category) where.category = filters.category;
      if (filters.difficulty) where.difficulty = filters.difficulty;

      return await this.prisma.explanation.findMany({
        where,
        orderBy: { term: 'asc' }
      });
    } catch (error) {
      logger.error('Error getting explanations:', error);
      throw error;
    }
  }

  // Chat operations
  async createChatSession(sessionData) {
    try {
      return await this.prisma.chatSession.create({
        data: sessionData,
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
    } catch (error) {
      logger.error('Error creating chat session:', error);
      throw error;
    }
  }

  async updateChatSession(id, updateData) {
    try {
      return await this.prisma.chatSession.update({
        where: { id },
        data: updateData,
        include: {
          document: {
            select: {
              id: true,
              originalName: true
            }
          }
        }
      });
    } catch (error) {
      logger.error('Error updating chat session:', error);
      throw error;
    }
  }

  async getChatSessionById(id) {
    try {
      return await this.prisma.chatSession.findUnique({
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
    } catch (error) {
      logger.error('Error getting chat session:', error);
      throw error;
    }
  }

  async getChatSessions(userId, pagination = {}) {
    try {
      const { page = 1, limit = 20 } = pagination;
      const offset = (page - 1) * limit;

      const [sessions, total] = await Promise.all([
        this.prisma.chatSession.findMany({
          where: { userId },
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
          skip: offset,
          take: limit
        }),
        this.prisma.chatSession.count({ where: { userId } })
      ]);

      return { sessions, total };
    } catch (error) {
      logger.error('Error getting chat sessions:', error);
      throw error;
    }
  }

  // API Usage tracking
  async recordAPIUsage(usageData) {
    try {
      return await this.prisma.aPIUsage.create({
        data: usageData
      });
    } catch (error) {
      logger.error('Error recording API usage:', error);
      throw error;
    }
  }

  async getAPIUsageStats(userId, timeRange = '30d') {
    try {
      const startDate = new Date();
      
      switch (timeRange) {
        case '24h':
          startDate.setHours(startDate.getHours() - 24);
          break;
        case '7d':
          startDate.setDate(startDate.getDate() - 7);
          break;
        case '30d':
        default:
          startDate.setDate(startDate.getDate() - 30);
          break;
      }

      return await this.prisma.aPIUsage.groupBy({
        by: ['provider'],
        where: {
          userId,
          timestamp: {
            gte: startDate
          }
        },
        _count: {
          provider: true
        },
        _sum: {
          cost: true,
          tokensUsed: true
        }
      });
    } catch (error) {
      logger.error('Error getting API usage stats:', error);
      throw error;
    }
  }

  // Transaction support
  async executeTransaction(operations) {
    try {
      return await this.prisma.$transaction(operations);
    } catch (error) {
      logger.error('Transaction failed:', error);
      throw error;
    }
  }

  // Cleanup operations
  async cleanupOldFiles(daysOld = 30) {
    try {
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - daysOld);

      const deletedDocuments = await this.prisma.document.deleteMany({
        where: {
          createdAt: {
            lt: cutoffDate
          },
          status: 'FAILED'
        }
      });

      logger.info(`Cleaned up ${deletedDocuments.count} old failed documents`);
      return deletedDocuments.count;
    } catch (error) {
      logger.error('Error cleaning up old files:', error);
      throw error;
    }
  }
}

export const dbService = new DatabaseService();
export default DatabaseService;