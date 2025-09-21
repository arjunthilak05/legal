import axios from 'axios';
import { logger } from '../config/logger.js';
import { APIError } from '../middleware/errorHandler.js';

export class AIAnalysisService {
  constructor() {
    this.apiKey = process.env.OPENROUTER_API_KEY;
    this.baseURL = 'https://openrouter.ai/api/v1';
    this.model = 'x-ai/grok-4-fast:free'; // Using the specified model
  }

  async analyzeDocumentUnderstanding(text) {
    try {
      const prompt = `Analyze this legal document and provide a comprehensive understanding. Return a JSON object with the following structure:

{
  "summary": "A clear, 2-3 sentence summary of what this document is about",
  "documentType": "The type of document (contract, agreement, policy, etc.)",
  "parties": ["List of parties/entities involved"],
  "keyTerms": ["Important legal terms and concepts"],
  "dates": ["Important dates mentioned"],
  "obligations": ["Key obligations for each party"],
  "rights": ["Key rights granted"],
  "restrictions": ["Key restrictions or limitations"],
  "confidence": 0.85
}

Document text:
${text.substring(0, 8000)}`;

      const response = await this.callOpenRouter(prompt);
      return this.parseJSONResponse(response);
    } catch (error) {
      logger.error('Error in document understanding analysis:', error);
      throw error;
    }
  }

  async detectComplexity(text) {
    try {
      const prompt = `Analyze the complexity of this legal document. Consider factors like sentence length, legal jargon, technical terms, and overall readability. Return a JSON object:

{
  "level": "VERY_LOW|LOW|MEDIUM|HIGH|VERY_HIGH",
  "score": 0.75,
  "factors": {
    "readabilityScore": 65,
    "jargonDensity": 0.15,
    "averageSentenceLength": 25,
    "technicalTermCount": 45
  },
  "jargonTerms": ["List of 10-15 most complex legal terms found"],
  "readingLevel": "Grade level (e.g., 'Graduate', 'College', 'High School')",
  "timeToRead": "Estimated reading time in minutes",
  "confidence": 0.9
}

Document text:
${text.substring(0, 8000)}`;

      const response = await this.callOpenRouter(prompt);
      return this.parseJSONResponse(response);
    } catch (error) {
      logger.error('Error in complexity detection:', error);
      throw error;
    }
  }

  async generateContextualExplanations(text) {
    try {
      const prompt = `Identify and explain the most important legal concepts in this document. Focus on terms that would benefit from plain English explanations. Return a JSON object:

{
  "concepts": [
    {
      "term": "Legal term or phrase",
      "definition": "Technical definition",
      "plainEnglish": "Simple explanation in everyday language",
      "importance": "Why this term is important in this context",
      "examples": ["Real-world examples"],
      "position": {"start": 150, "end": 175}
    }
  ],
  "overallComplexity": "Assessment of document complexity",
  "keyInsights": ["3-5 most important things to understand"],
  "confidence": 0.85
}

Document text:
${text.substring(0, 8000)}`;

      const response = await this.callOpenRouter(prompt);
      return this.parseJSONResponse(response);
    } catch (error) {
      logger.error('Error in contextual explanation generation:', error);
      throw error;
    }
  }

  async assessRisk(text, documentType) {
    try {
      const prompt = `Assess the potential risks and red flags in this ${documentType || 'legal'} document. Return a JSON object:

{
  "score": 0.65,
  "level": "LOW|MEDIUM|HIGH|CRITICAL",
  "risks": [
    {
      "type": "Risk category",
      "severity": "LOW|MEDIUM|HIGH|CRITICAL",
      "description": "What the risk is",
      "impact": "Potential consequences",
      "recommendation": "How to address this risk",
      "position": {"start": 1200, "end": 1350}
    }
  ],
  "redFlags": ["List of concerning clauses or terms"],
  "recommendations": [
    "Action items to consider before signing",
    "Things to negotiate or clarify"
  ],
  "overallAssessment": "Summary of risk level",
  "confidence": 0.8
}

Document text:
${text.substring(0, 8000)}`;

      const response = await this.callOpenRouter(prompt);
      return this.parseJSONResponse(response);
    } catch (error) {
      logger.error('Error in risk assessment:', error);
      throw error;
    }
  }

  async identifyJargon(text) {
    try {
      const prompt = `Identify legal jargon and complex terms in this document that would benefit from explanation. Return a JSON array of terms with their positions:

[
  {
    "text": "legal term",
    "category": "contract law|property law|general legal|business",
    "difficulty": "SIMPLE|MODERATE|COMPLEX|EXPERT",
    "position": {"start": 150, "end": 175},
    "context": "Surrounding context where the term appears"
  }
]

Focus on the 20 most important terms that non-lawyers would struggle with.

Document text:
${text.substring(0, 8000)}`;

      const response = await this.callOpenRouter(prompt);
      return this.parseJSONResponse(response);
    } catch (error) {
      logger.error('Error in jargon identification:', error);
      throw error;
    }
  }

  async callOpenRouter(prompt) {
    try {
      const response = await axios.post(
        `${this.baseURL}/chat/completions`,
        {
          model: this.model,
          messages: [
            {
              role: 'system',
              content: 'You are a legal expert AI assistant that analyzes documents and provides clear, accurate insights. Always respond with valid JSON when requested. Be thorough but concise.'
            },
            {
              role: 'user',
              content: prompt
            }
          ],
          max_tokens: 4000,
          temperature: 0.2,
          top_p: 0.9
        },
        {
          headers: {
            'Authorization': `Bearer ${this.apiKey}`,
            'Content-Type': 'application/json',
            'X-Title': 'LegalClarify Analysis Service'
          }
        }
      );

      if (!response.data?.choices?.[0]?.message?.content) {
        throw new APIError('Invalid response from AI service', 500);
      }

      return response.data.choices[0].message.content;
    } catch (error) {
      if (error.response) {
        logger.error('OpenRouter API Error:', error.response.data);
        throw new APIError(`AI service error: ${error.response.data.error?.message || 'Unknown error'}`, error.response.status);
      }
      throw error;
    }
  }

  parseJSONResponse(response) {
    try {
      // Try to extract JSON from the response
      const jsonMatch = response.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        return JSON.parse(jsonMatch[0]);
      }
      
      // If no JSON found, try parsing the entire response
      return JSON.parse(response);
    } catch (error) {
      logger.error('Failed to parse JSON response:', response);
      throw new APIError('Failed to parse AI response', 500);
    }
  }

  async summarizeForUser(text, userExpertiseLevel = 'BEGINNER') {
    try {
      const expertiseLevels = {
        BEGINNER: 'someone with no legal background',
        INTERMEDIATE: 'someone with basic legal knowledge',
        ADVANCED: 'someone with significant legal experience',
        EXPERT: 'a legal professional'
      };

      const targetAudience = expertiseLevels[userExpertiseLevel] || expertiseLevels.BEGINNER;

      const prompt = `Summarize this legal document for ${targetAudience}. Return a JSON object:

{
  "summary": "Main summary tailored to expertise level",
  "keyPoints": ["3-5 most important points"],
  "thingsToKnow": ["Important warnings or considerations"],
  "nextSteps": ["Recommended actions"],
  "readingTime": "Estimated time to review",
  "confidence": 0.85
}

Document text:
${text.substring(0, 6000)}`;

      const response = await this.callOpenRouter(prompt);
      return this.parseJSONResponse(response);
    } catch (error) {
      logger.error('Error in user-tailored summary:', error);
      throw error;
    }
  }
}