import { logger } from './logger.js';

export function validateEnvironment() {
  const requiredEnvVars = [
    'JWT_SECRET',
    'OPENROUTER_API_KEY'
  ];

  const missingVars = requiredEnvVars.filter(varName => !process.env[varName]);

  if (missingVars.length > 0) {
    logger.error(`Missing required environment variables: ${missingVars.join(', ')}`);
    logger.error('Please check your .env file and add the missing variables');
    process.exit(1);
  }

  // Validate OpenRouter API key format
  if (!process.env.OPENROUTER_API_KEY.startsWith('sk-or-')) {
    logger.warn('OpenRouter API key format may be incorrect. Keys should start with "sk-or-"');
  }

  // Validate Perplexity API key format if provided
  if (process.env.PERPLEXITY_API_KEY && !process.env.PERPLEXITY_API_KEY.startsWith('pplx-')) {
    logger.warn('Perplexity API key format may be incorrect. Keys should start with "pplx-"');
  }

  logger.info('Environment validation completed successfully');
}