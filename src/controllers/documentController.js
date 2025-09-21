import { PrismaClient } from '@prisma/client';
import { logger } from '../config/logger.js';
import { APIError } from '../middleware/errorHandler.js';
import { DocumentProcessor } from '../services/documentProcessor.js';
import { OCRService } from '../services/ocrService.js';

const prisma = new PrismaClient();
const documentProcessor = new DocumentProcessor();
const ocrService = new OCRService();

export const uploadDocument = async (req, res) => {
  try {
    if (!req.file) {
      throw new APIError('No file uploaded', 400);
    }

    // For demo purposes, create a default user if none exists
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

    const document = await prisma.document.create({
      data: {
        filename: req.file.filename,
        originalName: req.file.originalname,
        mimeType: req.file.mimetype,
        size: req.file.size,
        filePath: req.file.path,
        userId: user.id,
        status: 'UPLOADED'
      }
    });

    logger.info(`Document uploaded: ${document.id}`);

    res.status(201).json({
      success: true,
      data: {
        id: document.id,
        filename: document.originalName,
        size: document.size,
        status: document.status,
        uploadedAt: document.createdAt
      }
    });
  } catch (error) {
    logger.error('Error uploading document:', error);
    throw error;
  }
};

export const processDocument = async (req, res) => {
  try {
    const { id } = req.params;
    
    const document = await prisma.document.findUnique({
      where: { id }
    });

    if (!document) {
      throw new APIError('Document not found', 404);
    }

    if (document.status !== 'UPLOADED') {
      throw new APIError('Document is already being processed or completed', 400);
    }

    // Update status to processing
    await prisma.document.update({
      where: { id },
      data: { status: 'PROCESSING' }
    });

    // Start processing in background
    processDocumentAsync(id);

    res.json({
      success: true,
      message: 'Document processing started',
      data: {
        id: document.id,
        status: 'PROCESSING'
      }
    });
  } catch (error) {
    logger.error('Error starting document processing:', error);
    throw error;
  }
};

async function processDocumentAsync(documentId) {
  try {
    const document = await prisma.document.findUnique({
      where: { id: documentId }
    });

    if (!document) {
      logger.error(`Document ${documentId} not found for processing`);
      return;
    }

    logger.info(`Starting processing for document ${documentId}`);

    // Step 1: Extract text (OCR if needed)
    let extractedText;
    
    if (document.mimeType === 'application/pdf') {
      extractedText = await documentProcessor.extractFromPDF(document.filePath);
    } else if (document.mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
      extractedText = await documentProcessor.extractFromDOCX(document.filePath);
    } else if (document.mimeType === 'text/plain') {
      extractedText = await documentProcessor.extractFromTXT(document.filePath);
    } else if (document.mimeType.startsWith('image/')) {
      // Use OCR for images
      extractedText = await ocrService.extractTextFromImage(document.filePath);
    } else {
      throw new Error(`Unsupported file type: ${document.mimeType}`);
    }

    // Update document with extracted text
    await prisma.document.update({
      where: { id: documentId },
      data: {
        extractedText,
        status: 'OCR_COMPLETE'
      }
    });

    logger.info(`Text extraction completed for document ${documentId}`);

    // Step 2: Basic document analysis
    const documentType = await documentProcessor.classifyDocument(extractedText);
    const pageCount = await documentProcessor.estimatePageCount(extractedText);

    await prisma.document.update({
      where: { id: documentId },
      data: {
        documentType,
        pageCount,
        status: 'COMPLETED'
      }
    });

    logger.info(`Document processing completed for ${documentId}`);

  } catch (error) {
    logger.error(`Error processing document ${documentId}:`, error);
    
    // Update document status to failed
    await prisma.document.update({
      where: { id: documentId },
      data: { status: 'FAILED' }
    });
  }
}

export const getDocument = async (req, res) => {
  try {
    const { id } = req.params;
    
    const document = await prisma.document.findUnique({
      where: { id },
      include: {
        user: {
          select: { id: true, name: true, email: true }
        },
        analyses: true,
        explanations: true
      }
    });

    if (!document) {
      throw new APIError('Document not found', 404);
    }

    res.json({
      success: true,
      data: document
    });
  } catch (error) {
    logger.error('Error getting document:', error);
    throw error;
  }
};

export const getDocuments = async (req, res) => {
  try {
    const { page = 1, limit = 10, status, type } = req.query;
    
    const where = {};
    if (status) where.status = status;
    if (type) where.documentType = type;

    const documents = await prisma.document.findMany({
      where,
      include: {
        user: {
          select: { id: true, name: true }
        }
      },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: parseInt(limit)
    });

    const total = await prisma.document.count({ where });

    res.json({
      success: true,
      data: documents,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    logger.error('Error getting documents:', error);
    throw error;
  }
};

export const deleteDocument = async (req, res) => {
  try {
    const { id } = req.params;
    
    const document = await prisma.document.findUnique({
      where: { id }
    });

    if (!document) {
      throw new APIError('Document not found', 404);
    }

    // Delete file from filesystem
    await documentProcessor.deleteFile(document.filePath);

    // Delete from database (cascade will handle related records)
    await prisma.document.delete({
      where: { id }
    });

    logger.info(`Document deleted: ${id}`);

    res.json({
      success: true,
      message: 'Document deleted successfully'
    });
  } catch (error) {
    logger.error('Error deleting document:', error);
    throw error;
  }
};