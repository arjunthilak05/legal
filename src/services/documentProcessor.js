import fs from 'fs/promises';
import path from 'path';
import pdfParse from 'pdf-parse';
import mammoth from 'mammoth';
import { logger } from '../config/logger.js';

export class DocumentProcessor {
  
  async extractFromPDF(filePath) {
    try {
      const dataBuffer = await fs.readFile(filePath);
      const data = await pdfParse(dataBuffer);
      return data.text;
    } catch (error) {
      logger.error('Error extracting text from PDF:', error);
      throw new Error('Failed to extract text from PDF');
    }
  }

  async extractFromDOCX(filePath) {
    try {
      const result = await mammoth.extractRawText({ path: filePath });
      return result.value;
    } catch (error) {
      logger.error('Error extracting text from DOCX:', error);
      throw new Error('Failed to extract text from DOCX');
    }
  }

  async extractFromTXT(filePath) {
    try {
      const text = await fs.readFile(filePath, 'utf-8');
      return text;
    } catch (error) {
      logger.error('Error reading text file:', error);
      throw new Error('Failed to read text file');
    }
  }

  async classifyDocument(text) {
    const lowerText = text.toLowerCase();
    
    // Simple keyword-based classification
    if (lowerText.includes('lease') || lowerText.includes('rental') || lowerText.includes('tenant')) {
      return 'LEASE';
    }
    
    if (lowerText.includes('employment') || lowerText.includes('job') || lowerText.includes('salary')) {
      return 'CONTRACT';
    }
    
    if (lowerText.includes('privacy policy') || lowerText.includes('personal information')) {
      return 'PRIVACY_POLICY';
    }
    
    if (lowerText.includes('terms of service') || lowerText.includes('terms of use')) {
      return 'TERMS_OF_SERVICE';
    }
    
    if (lowerText.includes('patent') || lowerText.includes('invention')) {
      return 'PATENT';
    }
    
    if (lowerText.includes('trademark') || lowerText.includes('service mark')) {
      return 'TRADEMARK';
    }
    
    if (lowerText.includes('agreement') || lowerText.includes('contract')) {
      return 'AGREEMENT';
    }
    
    return 'OTHER';
  }

  estimatePageCount(text) {
    // Rough estimation: ~250 words per page
    const wordCount = text.split(/\s+/).length;
    return Math.ceil(wordCount / 250);
  }

  async deleteFile(filePath) {
    try {
      await fs.unlink(filePath);
      logger.info(`File deleted: ${filePath}`);
    } catch (error) {
      logger.error(`Error deleting file ${filePath}:`, error);
      // Don't throw error if file doesn't exist
      if (error.code !== 'ENOENT') {
        throw error;
      }
    }
  }

  extractMetadata(text) {
    const metadata = {
      wordCount: text.split(/\s+/).length,
      characterCount: text.length,
      paragraphs: text.split(/\n\s*\n/).length,
      sentences: text.split(/[.!?]+/).length,
    };

    // Extract dates (simple regex)
    const datePattern = /\b\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}\b|\b\w+\s+\d{1,2},?\s+\d{4}\b/g;
    const dates = text.match(datePattern) || [];
    metadata.dates = [...new Set(dates)];

    // Extract potential names (capitalized words)
    const namePattern = /\b[A-Z][a-z]+ [A-Z][a-z]+\b/g;
    const names = text.match(namePattern) || [];
    metadata.potentialNames = [...new Set(names)];

    // Extract monetary amounts
    const moneyPattern = /\$[\d,]+(?:\.\d{2})?/g;
    const amounts = text.match(moneyPattern) || [];
    metadata.monetaryAmounts = [...new Set(amounts)];

    return metadata;
  }

  calculateComplexity(text) {
    const words = text.split(/\s+/);
    const sentences = text.split(/[.!?]+/);
    
    // Average sentence length
    const avgSentenceLength = words.length / sentences.length;
    
    // Syllable count (approximation)
    const syllableCount = words.reduce((count, word) => {
      return count + this.countSyllables(word);
    }, 0);
    
    // Flesch Reading Ease Score
    const fleschScore = 206.835 - (1.015 * avgSentenceLength) - (84.6 * (syllableCount / words.length));
    
    // Convert to complexity level
    if (fleschScore >= 90) return 'VERY_LOW';
    if (fleschScore >= 80) return 'LOW';
    if (fleschScore >= 70) return 'MEDIUM';
    if (fleschScore >= 60) return 'HIGH';
    return 'VERY_HIGH';
  }

  countSyllables(word) {
    // Simple syllable counting approximation
    word = word.toLowerCase();
    if (word.length <= 3) return 1;
    
    const vowels = 'aeiouy';
    let count = 0;
    let previousWasVowel = false;
    
    for (let i = 0; i < word.length; i++) {
      const isVowel = vowels.includes(word[i]);
      if (isVowel && !previousWasVowel) {
        count++;
      }
      previousWasVowel = isVowel;
    }
    
    // Handle silent e
    if (word.endsWith('e')) {
      count--;
    }
    
    return Math.max(1, count);
  }
}