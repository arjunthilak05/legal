import axios from 'axios';
import { logger } from '../config/logger.js';
import { APIError } from '../middleware/errorHandler.js';

export class PerplexityService {
  constructor() {
    this.apiKey = process.env.PERPLEXITY_API_KEY;
    this.baseURL = 'https://api.perplexity.ai';
    this.model = 'sonar'; // Perplexity's search-enabled model
  }

  async explainTerm(term, documentContext) {
    try {
      if (!this.apiKey) {
        logger.warn('Perplexity API key not configured, skipping term explanation');
        return this.generateFallbackExplanation(term, documentContext);
      }

      const prompt = `Explain the legal term "${term}" in the context of this document excerpt. Provide a comprehensive explanation that includes:

1. Technical legal definition
2. Plain English explanation 
3. Why it's important in this context
4. Real-world examples
5. Potential implications

Document context:
${documentContext.substring(0, 2000)}

Term to explain: "${term}"

Please provide current, accurate legal information and cite relevant sources.`;

      const response = await axios.post(
        `${this.baseURL}/chat/completions`,
        {
          model: this.model,
          messages: [
            {
              role: 'system',
              content: 'You are a legal expert who explains complex legal terms in clear, accessible language. Always provide accurate, up-to-date information with proper context.'
            },
            {
              role: 'user',
              content: prompt
            }
          ],
          max_tokens: 1500,
          temperature: 0.1
        },
        {
          headers: {
            'Authorization': `Bearer ${this.apiKey}`,
            'Content-Type': 'application/json'
          }
        }
      );

      if (!response.data?.choices?.[0]?.message?.content) {
        throw new APIError('Invalid response from Perplexity service', 500);
      }

      const explanation = response.data.choices[0].message.content;
      return this.parseExplanation(term, explanation);

    } catch (error) {
      logger.error(`Error explaining term "${term}":`, error);
      
      if (error.response?.status === 401) {
        logger.warn('Perplexity API authentication failed, using fallback explanation');
        return this.generateFallbackExplanation(term, documentContext);
      }
      
      // Return fallback explanation on any error
      return this.generateFallbackExplanation(term, documentContext);
    }
  }

  async searchLegalPrecedents(query, jurisdiction = 'US') {
    try {
      if (!this.apiKey) {
        logger.warn('Perplexity API key not configured, skipping precedent search');
        return [];
      }

      const prompt = `Find relevant legal precedents and case law for: "${query}" in ${jurisdiction} jurisdiction. 

Please provide:
1. Case names and citations
2. Brief summary of relevance
3. Key legal principles established
4. Current status/validity

Focus on the most significant and recent cases.`;

      const response = await axios.post(
        `${this.baseURL}/chat/completions`,
        {
          model: this.model,
          messages: [
            {
              role: 'system',
              content: 'You are a legal research expert specializing in case law and precedents. Provide accurate citations and case summaries.'
            },
            {
              role: 'user',
              content: prompt
            }
          ],
          max_tokens: 2000,
          temperature: 0.1
        },
        {
          headers: {
            'Authorization': `Bearer ${this.apiKey}`,
            'Content-Type': 'application/json'
          }
        }
      );

      if (!response.data?.choices?.[0]?.message?.content) {
        return [];
      }

      const precedents = response.data.choices[0].message.content;
      return this.parsePrecedents(precedents);

    } catch (error) {
      logger.error('Error searching legal precedents:', error);
      return [];
    }
  }

  async getContextualInsights(documentText, userQuestion) {
    try {
      if (!this.apiKey) {
        logger.warn('Perplexity API key not configured, cannot provide contextual insights');
        throw new APIError('Perplexity service not available', 503);
      }

      const prompt = `Based on this legal document and the user's question, provide comprehensive insights with current legal context and relevant information.

Document excerpt:
${documentText.substring(0, 3000)}

User question: "${userQuestion}"

Please provide:
1. Direct answer to the question
2. Relevant legal context
3. Current laws or regulations that apply
4. Potential implications or considerations
5. Recommended next steps

Use current information and cite sources where applicable.`;

      const response = await axios.post(
        `${this.baseURL}/chat/completions`,
        {
          model: this.model,
          messages: [
            {
              role: 'system',
              content: 'You are a legal expert providing contextual insights about legal documents. Provide accurate, current information with proper citations.'
            },
            {
              role: 'user',
              content: prompt
            }
          ],
          max_tokens: 2000,
          temperature: 0.2
        },
        {
          headers: {
            'Authorization': `Bearer ${this.apiKey}`,
            'Content-Type': 'application/json'
          }
        }
      );

      if (!response.data?.choices?.[0]?.message?.content) {
        throw new APIError('Invalid response from Perplexity service', 500);
      }

      return {
        answer: response.data.choices[0].message.content,
        sources: response.data.citations || [],
        confidence: 0.85
      };

    } catch (error) {
      logger.error('Error getting contextual insights:', error);
      throw error;
    }
  }

  parseExplanation(term, explanationText) {
    // Extract structured information from the explanation
    const lines = explanationText.split('\n').filter(line => line.trim());
    
    let definition = '';
    let plainEnglish = '';
    let context = '';
    let examples = [];
    
    let currentSection = '';
    
    for (const line of lines) {
      const lowerLine = line.toLowerCase();
      
      if (lowerLine.includes('definition') || lowerLine.includes('technical')) {
        currentSection = 'definition';
        continue;
      } else if (lowerLine.includes('plain english') || lowerLine.includes('simple')) {
        currentSection = 'plainEnglish';
        continue;
      } else if (lowerLine.includes('context') || lowerLine.includes('important')) {
        currentSection = 'context';
        continue;
      } else if (lowerLine.includes('example')) {
        currentSection = 'examples';
        continue;
      }
      
      switch (currentSection) {
        case 'definition':
          definition += line + ' ';
          break;
        case 'plainEnglish':
          plainEnglish += line + ' ';
          break;
        case 'context':
          context += line + ' ';
          break;
        case 'examples':
          if (line.trim()) examples.push(line.trim());
          break;
        default:
          if (!definition) definition += line + ' ';
          break;
      }
    }

    return {
      definition: definition.trim() || explanationText.substring(0, 200),
      plainEnglish: plainEnglish.trim() || 'Plain English explanation not available',
      context: context.trim() || 'Context not specified',
      examples: examples.length > 0 ? examples : ['No examples provided'],
      difficulty: this.assessDifficulty(term, explanationText),
      category: this.categorizeterm(term, explanationText)
    };
  }

  parsePrecedents(precedentsText) {
    // Parse precedents from the response text
    const lines = precedentsText.split('\n').filter(line => line.trim());
    const precedents = [];
    
    let currentCase = null;
    
    for (const line of lines) {
      // Look for case names (usually in caps or quoted)
      const caseMatch = line.match(/([A-Z][^.]*?v\.?\s*[A-Z][^.]*?)[\s,]/);
      if (caseMatch) {
        if (currentCase) precedents.push(currentCase);
        currentCase = {
          caseName: caseMatch[1],
          citation: '',
          summary: '',
          relevance: ''
        };
      }
      
      // Look for citations
      const citationMatch = line.match(/\d+\s+[A-Za-z.]+\s+\d+/);
      if (citationMatch && currentCase) {
        currentCase.citation = citationMatch[0];
      }
      
      // Add to summary
      if (currentCase && line.trim() && !caseMatch) {
        currentCase.summary += line + ' ';
      }
    }
    
    if (currentCase) precedents.push(currentCase);
    
    return precedents.slice(0, 10); // Limit to 10 precedents
  }

  generateFallbackExplanation(term, context) {
    // Generate a basic explanation when Perplexity is not available
    return {
      definition: `"${term}" is a legal term that appears in your document. For a detailed explanation, please consult a legal professional.`,
      plainEnglish: `This is a legal term that may have specific implications in your document.`,
      context: `This term appears in the context of your document and may be important for understanding your rights and obligations.`,
      examples: [`Please consult legal resources for examples of how "${term}" is used in legal contexts.`],
      difficulty: 'MODERATE',
      category: 'general legal'
    };
  }

  assessDifficulty(term, explanation) {
    const complexWords = ['whereas', 'heretofore', 'aforementioned', 'notwithstanding', 'pursuant'];
    const termLower = term.toLowerCase();
    const explanationLower = explanation.toLowerCase();
    
    if (complexWords.some(word => termLower.includes(word) || explanationLower.includes(word))) {
      return 'EXPERT';
    }
    
    if (term.length > 15 || explanation.includes('technical') || explanation.includes('specialized')) {
      return 'COMPLEX';
    }
    
    if (explanation.includes('basic') || explanation.includes('simple')) {
      return 'SIMPLE';
    }
    
    return 'MODERATE';
  }

  categorizeterm(term, explanation) {
    const categories = {
      'contract law': ['contract', 'agreement', 'breach', 'consideration', 'offer', 'acceptance'],
      'property law': ['property', 'deed', 'title', 'easement', 'zoning'],
      'business law': ['corporation', 'partnership', 'liability', 'fiduciary'],
      'employment law': ['employment', 'termination', 'benefits', 'compensation'],
      'general legal': ['law', 'legal', 'court', 'judge', 'statute']
    };
    
    const termLower = term.toLowerCase();
    const explanationLower = explanation.toLowerCase();
    
    for (const [category, keywords] of Object.entries(categories)) {
      if (keywords.some(keyword => 
        termLower.includes(keyword) || explanationLower.includes(keyword)
      )) {
        return category;
      }
    }
    
    return 'general legal';
  }
}