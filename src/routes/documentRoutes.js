import express from 'express';
import multer from 'multer';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { asyncHandler } from '../middleware/errorHandler.js';
import {
  uploadDocument,
  processDocument,
  getDocument,
  getDocuments,
  deleteDocument
} from '../controllers/documentController.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const router = express.Router();

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, join(__dirname, '../../uploads'));
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, file.fieldname + '-' + uniqueSuffix + '.' + file.originalname.split('.').pop());
  }
});

const upload = multer({
  storage,
  limits: {
    fileSize: 50 * 1024 * 1024, // 50MB
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['pdf', 'docx', 'txt', 'png', 'jpg', 'jpeg'];
    const fileExtension = file.originalname.toLowerCase().split('.').pop();
    
    if (allowedTypes.includes(fileExtension)) {
      cb(null, true);
    } else {
      cb(new Error(`File type .${fileExtension} is not supported. Allowed types: ${allowedTypes.join(', ')}`), false);
    }
  }
});

// Routes
router.post('/upload', upload.single('document'), asyncHandler(uploadDocument));
router.post('/:id/process', asyncHandler(processDocument));
router.get('/:id', asyncHandler(getDocument));
router.get('/', asyncHandler(getDocuments));
router.delete('/:id', asyncHandler(deleteDocument));

export default router;