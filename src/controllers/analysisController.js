import { PrismaClient } from '@prisma/client';
import { logger } from '../config/logger.js';
import { APIError } from '../middleware/errorHandler.js';
import { AIAnalysisService } from '../services/aiAnalysisService.js';
import { PerplexityService } from '../services/perplexityService.js';

const prisma = new PrismaClient();
const aiAnalysisService = new AIAnalysisService();
const perplexityService = new PerplexityService();

export const analyzeDocument = async (req, res) => {
  try {
    const { documentId } = req.params;
    const { stages = ['all'] } = req.body;
    
    const document = await prisma.document.findUnique({
      where: { id: documentId }
    });

    if (!document) {
      throw new APIError('Document not found', 404);
    }

    if (!document.extractedText) {
      throw new APIError('Document text not available. Please process the document first.', 400);
    }

    logger.info(`Starting AI analysis for document ${documentId}`);

    // Start analysis in background
    analyzeDocumentAsync(documentId, stages);

    res.json({
      success: true,
      message: 'Analysis started',
      data: {
        documentId,
        stages: stages.includes('all') ? ['understanding', 'complexity', 'explanation', 'risk'] : stages
      }
    });

  } catch (error) {
    logger.error('Error starting document analysis:', error);
    throw error;
  }
};

async function analyzeDocumentAsync(documentId, stages) {
  try {
    const document = await prisma.document.findUnique({
      where: { id: documentId }
    });

    if (!document) {
      logger.error(`Document ${documentId} not found for analysis`);
      return;
    }

    const analysisStages = stages.includes('all') 
      ? ['DOCUMENT_UNDERSTANDING', 'COMPLEXITY_DETECTION', 'CONTEXTUAL_EXPLANATION', 'RISK_ASSESSMENT']
      : stages.map(s => s.toUpperCase());

    for (const stage of analysisStages) {
      try {
        logger.info(`Running ${stage} analysis for document ${documentId}`);
        
        const startTime = Date.now();
        let result;
        
        switch (stage) {
          case 'DOCUMENT_UNDERSTANDING':
            result = await aiAnalysisService.analyzeDocumentUnderstanding(document.extractedText);
            break;
          case 'COMPLEXITY_DETECTION':
            result = await aiAnalysisService.detectComplexity(document.extractedText);
            break;
          case 'CONTEXTUAL_EXPLANATION':
            result = await aiAnalysisService.generateContextualExplanations(document.extractedText);
            break;
          case 'RISK_ASSESSMENT':
            result = await aiAnalysisService.assessRisk(document.extractedText, document.documentType);
            break;
          default:
            logger.warn(`Unknown analysis stage: ${stage}`);
            continue;
        }
        
        const processingTime = Date.now() - startTime;

        // Save analysis result
        await prisma.analysis.create({
          data: {
            documentId,
            stage,
            result,
            confidence: result.confidence || 0.8,
            processingTime,
            model: result.model || 'grok-4-fast',
            provider: 'openrouter',
            cost: result.cost || 0
          }
        });

        // Update document with key insights
        if (stage === 'DOCUMENT_UNDERSTANDING') {
          await prisma.document.update({
            where: { id: documentId },
            data: {
              summary: result.summary,
              parties: result.parties,
              dates: result.dates,
              keyTerms: result.keyTerms
            }
          });
        }

        if (stage === 'COMPLEXITY_DETECTION') {
          await prisma.document.update({
            where: { id: documentId },
            data: {
              complexity: result.level
            }
          });
        }

        if (stage === 'RISK_ASSESSMENT') {
          await prisma.document.update({
            where: { id: documentId },
            data: {
              riskScore: result.score
            }
          });
        }

        logger.info(`${stage} analysis completed for document ${documentId} in ${processingTime}ms`);

      } catch (error) {
        logger.error(`Error in ${stage} analysis for document ${documentId}:`, error);
        
        // Save failed analysis
        await prisma.analysis.create({
          data: {
            documentId,
            stage,
            result: { error: error.message },
            confidence: 0,
            model: 'error',
            provider: 'error'
          }
        });
      }
    }

    logger.info(`All analysis stages completed for document ${documentId}`);

  } catch (error) {
    logger.error(`Error in document analysis pipeline for ${documentId}:`, error);
  }
}

export const getAnalysis = async (req, res) => {
  try {
    const { documentId } = req.params;
    
    const analyses = await prisma.analysis.findMany({
      where: { documentId },
      orderBy: { createdAt: 'desc' }
    });

    const document = await prisma.document.findUnique({
      where: { id: documentId },
      select: {
        id: true,
        originalName: true,
        summary: true,
        complexity: true,
        riskScore: true,
        keyTerms: true,
        parties: true,
        dates: true
      }
    });

    if (!document) {
      throw new APIError('Document not found', 404);
    }

    // Group analyses by stage
    const analysesByStage = analyses.reduce((acc, analysis) => {
      acc[analysis.stage] = analysis;
      return acc;
    }, {});

    res.json({
      success: true,
      data: {
        document,
        analyses: analysesByStage,
        totalAnalyses: analyses.length
      }
    });

  } catch (error) {
    logger.error('Error getting analysis:', error);
    throw error;
  }
};

export const generateExplanations = async (req, res) => {
  try {
    const { documentId } = req.params;
    const { terms, mode = 'auto' } = req.body;
    
    const document = await prisma.document.findUnique({
      where: { id: documentId }
    });

    if (!document) {
      throw new APIError('Document not found', 404);
    }

    if (!document.extractedText) {
      throw new APIError('Document text not available', 400);
    }

    logger.info(`Generating explanations for document ${documentId}`);

    let termsToExplain = terms;
    
    if (mode === 'auto' || !terms) {
      // Auto-detect jargon and complex terms
      const complexTerms = await aiAnalysisService.identifyJargon(document.extractedText);
      termsToExplain = complexTerms.slice(0, 20); // Limit to top 20 terms
    }

    // Generate explanations
    const explanations = await generateExplanationsAsync(documentId, document.extractedText, termsToExplain);

    res.json({
      success: true,
      data: {
        documentId,
        explanations,
        totalTerms: termsToExplain.length
      }
    });

  } catch (error) {
    logger.error('Error generating explanations:', error);
    throw error;
  }
};

async function generateExplanationsAsync(documentId, text, terms) {
  const explanations = [];

  for (const term of terms) {
    try {
      const explanation = await perplexityService.explainTerm(term, text);
      
      if (explanation) {
        const created = await prisma.explanation.create({
          data: {
            documentId,
            term: term.text || term,
            definition: explanation.definition,
            context: explanation.context,
            plainEnglish: explanation.plainEnglish,
            examples: explanation.examples,
            difficulty: explanation.difficulty,
            category: explanation.category,
            startPosition: term.position?.start,
            endPosition: term.position?.end
          }
        });
        
        explanations.push(created);
      }
    } catch (error) {
      logger.error(`Error explaining term "${term}":`, error);
    }
  }

  return explanations;
}

export const getExplanations = async (req, res) => {
  try {
    const { documentId } = req.params;
    const { category, difficulty } = req.query;
    
    const where = { documentId };
    if (category) where.category = category;
    if (difficulty) where.difficulty = difficulty;

    const explanations = await prisma.explanation.findMany({
      where,
      orderBy: { term: 'asc' }
    });

    const document = await prisma.document.findUnique({
      where: { id: documentId },
      select: { id: true, originalName: true }
    });

    if (!document) {
      throw new APIError('Document not found', 404);
    }

    res.json({
      success: true,
      data: {
        document,
        explanations,
        totalExplanations: explanations.length
      }
    });

  } catch (error) {
    logger.error('Error getting explanations:', error);
    throw error;
  }
};