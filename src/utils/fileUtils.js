import fs from 'fs/promises';
import path from 'path';
import { logger } from '../config/logger.js';

export class FileUtils {
  static async ensureDirectoryExists(dirPath) {
    try {
      await fs.access(dirPath);
    } catch (error) {
      if (error.code === 'ENOENT') {
        await fs.mkdir(dirPath, { recursive: true });
        logger.info(`Created directory: ${dirPath}`);
      } else {
        throw error;
      }
    }
  }

  static async cleanupFile(filePath) {
    try {
      await fs.unlink(filePath);
      logger.info(`Cleaned up file: ${filePath}`);
    } catch (error) {
      if (error.code !== 'ENOENT') {
        logger.error(`Failed to cleanup file ${filePath}:`, error);
      }
    }
  }

  static async getFileStats(filePath) {
    try {
      const stats = await fs.stat(filePath);
      return {
        size: stats.size,
        created: stats.birthtime,
        modified: stats.mtime,
        isFile: stats.isFile(),
        isDirectory: stats.isDirectory()
      };
    } catch (error) {
      logger.error(`Failed to get file stats for ${filePath}:`, error);
      return null;
    }
  }

  static getFileExtension(filename) {
    return path.extname(filename).toLowerCase().slice(1);
  }

  static sanitizeFilename(filename) {
    // Remove or replace dangerous characters
    return filename
      .replace(/[<>:"/\\|?*]/g, '_')
      .replace(/\s+/g, '_')
      .replace(/_{2,}/g, '_')
      .trim();
  }

  static async moveFile(sourcePath, destinationPath) {
    try {
      await fs.rename(sourcePath, destinationPath);
      logger.info(`Moved file from ${sourcePath} to ${destinationPath}`);
    } catch (error) {
      // If rename fails (cross-device), try copy and delete
      try {
        await fs.copyFile(sourcePath, destinationPath);
        await fs.unlink(sourcePath);
        logger.info(`Copied and deleted file from ${sourcePath} to ${destinationPath}`);
      } catch (copyError) {
        logger.error(`Failed to move file from ${sourcePath} to ${destinationPath}:`, copyError);
        throw copyError;
      }
    }
  }

  static isValidImageFormat(mimeType) {
    const validFormats = [
      'image/jpeg',
      'image/jpg', 
      'image/png',
      'image/gif',
      'image/bmp',
      'image/webp'
    ];
    return validFormats.includes(mimeType);
  }

  static isValidDocumentFormat(mimeType) {
    const validFormats = [
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'text/plain'
    ];
    return validFormats.includes(mimeType);
  }

  static async scheduleCleanup(filePath, delayMs = 60000) {
    setTimeout(async () => {
      await FileUtils.cleanupFile(filePath);
    }, delayMs);
  }

  static formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }
}