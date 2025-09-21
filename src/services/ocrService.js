import fs from 'fs/promises';
import axios from 'axios';
import { logger } from '../config/logger.js';
import { APIError } from '../middleware/errorHandler.js';

export class OCRService {
  constructor() {
    this.apiKey = process.env.OPENROUTER_API_KEY;
    this.baseURL = 'https://api.openrouter.ai/api/v1';
    this.model = 'openai/gpt-4-vision-preview'; // Vision model for OCR
  }

  async extractTextFromImage(imagePath) {
    try {
      logger.info(`Starting OCR for image: ${imagePath}`);

      // Read and encode image to base64
      const imageBuffer = await fs.readFile(imagePath);
      const base64Image = imageBuffer.toString('base64');
      const mimeType = this.getMimeType(imagePath);

      // Prepare the API request
      const response = await axios.post(
        `${this.baseURL}/chat/completions`,
        {
          model: this.model,
          messages: [
            {
              role: 'user',
              content: [
                {
                  type: 'text',
                  text: 'Please extract all text from this image. Return only the extracted text without any additional comments or formatting. If this appears to be a legal document, preserve the structure and formatting as much as possible.'
                },
                {
                  type: 'image_url',
                  image_url: {
                    url: `data:${mimeType};base64,${base64Image}`
                  }
                }
              ]
            }
          ],
          max_tokens: 4000,
          temperature: 0.1
        },
        {
          headers: {
            'Authorization': `Bearer ${this.apiKey}`,
            'Content-Type': 'application/json',
            'X-Title': 'LegalClarify OCR Service'
          }
        }
      );

      if (!response.data?.choices?.[0]?.message?.content) {
        throw new APIError('Invalid response from OCR service', 500);
      }

      const extractedText = response.data.choices[0].message.content.trim();
      
      logger.info(`OCR completed for ${imagePath}, extracted ${extractedText.length} characters`);
      
      return extractedText;

    } catch (error) {
      logger.error('OCR extraction failed:', error);
      
      if (error.response) {
        logger.error('OCR API Error Response:', error.response.data);
        throw new APIError(`OCR service error: ${error.response.data.error?.message || 'Unknown error'}`, error.response.status);
      }
      
      throw new APIError('Failed to extract text from image', 500);
    }
  }

  async enhanceImageQuality(imagePath) {
    try {
      // For now, return the original path
      // In a production environment, you could use image enhancement services
      logger.info(`Image quality enhancement requested for: ${imagePath}`);
      return imagePath;
    } catch (error) {
      logger.error('Image enhancement failed:', error);
      return imagePath; // Return original if enhancement fails
    }
  }

  getMimeType(filePath) {
    const extension = filePath.toLowerCase().split('.').pop();
    const mimeTypes = {
      'jpg': 'image/jpeg',
      'jpeg': 'image/jpeg',
      'png': 'image/png',
      'gif': 'image/gif',
      'bmp': 'image/bmp',
      'webp': 'image/webp'
    };
    return mimeTypes[extension] || 'image/jpeg';
  }

  async validateImage(imagePath) {
    try {
      const stats = await fs.stat(imagePath);
      const maxSize = 20 * 1024 * 1024; // 20MB

      if (stats.size > maxSize) {
        throw new APIError('Image file too large for OCR processing', 413);
      }

      const extension = imagePath.toLowerCase().split('.').pop();
      const supportedFormats = ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp'];
      
      if (!supportedFormats.includes(extension)) {
        throw new APIError(`Unsupported image format: ${extension}`, 400);
      }

      return true;
    } catch (error) {
      logger.error('Image validation failed:', error);
      throw error;
    }
  }

  async preprocessImage(imagePath) {
    try {
      // Validate the image first
      await this.validateImage(imagePath);
      
      // For now, just return the original path
      // In production, you might want to:
      // - Resize large images
      // - Enhance contrast/brightness
      // - Convert to optimal format
      
      return imagePath;
    } catch (error) {
      logger.error('Image preprocessing failed:', error);
      throw error;
    }
  }

  async batchExtractText(imagePaths) {
    const results = [];
    
    for (const imagePath of imagePaths) {
      try {
        const text = await this.extractTextFromImage(imagePath);
        results.push({
          path: imagePath,
          success: true,
          text
        });
      } catch (error) {
        logger.error(`Batch OCR failed for ${imagePath}:`, error);
        results.push({
          path: imagePath,
          success: false,
          error: error.message
        });
      }
    }
    
    return results;
  }
}