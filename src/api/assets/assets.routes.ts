
import { Router } from 'express';
import { assetsController } from './assets.controller';
import { isAuthenticated } from '../../core/middleware/isAuthenticated';
import { isAdmin } from '../../core/middleware/isAdmin';
import multer from 'multer';
import path from 'path';
import { randomUUID } from 'crypto';

// Configure multer for file uploads
const upload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => {
      cb(null, 'uploads/');
    },
    filename: (req, file, cb) => {
      const uniqueSuffix = `${Date.now()}-${randomUUID()}`;
      cb(null, `${file.fieldname}-${uniqueSuffix}${path.extname(file.originalname)}`);
    },
  }),
  limits: {
    fileSize: 500 * 1024 * 1024, // 500MB limit
  },
  fileFilter: (req, file, cb) => {
    const allowedMimeTypes = [
      'image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp', 'image/svg+xml',
      'video/mp4', 'video/quicktime', 'video/x-msvideo', 'video/avi', 'video/webm',
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-powerpoint',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'text/plain', 'text/csv',
      'application/zip', 'application/x-zip-compressed'
    ];
    
    const allowedExtensions = ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.svg', '.mp4', '.mov', '.avi', '.webm', '.pdf', '.doc', '.docx', '.ppt', '.pptx', '.xls', '.xlsx', '.txt', '.csv', '.zip'];
    const fileExtension = path.extname(file.originalname).toLowerCase();
    
    if (allowedMimeTypes.includes(file.mimetype) || allowedExtensions.includes(fileExtension)) {
      return cb(null, true);
    } else {
      cb(new Error(`Invalid file type: ${file.mimetype}. Allowed types: images, videos, PDFs, and Office documents`));
    }
  },
});

import { checkLimit } from '../subscriptions/middleware';

const router = Router();

router.get('/', isAuthenticated, assetsController.getAssets);
router.post('/',
  isAuthenticated,
  checkLimit('assetsCount'),
  checkLimit('storageUsedBytes'),
  upload.single('file'),
  assetsController.createAsset
);
router.get('/:id', isAuthenticated, assetsController.getAsset);
router.patch('/:id', isAuthenticated, assetsController.updateAsset);
router.delete('/:id', isAuthenticated, isAdmin, assetsController.deleteAsset);
router.post('/:id/versions',
  isAuthenticated,
  checkLimit('storageUsedBytes'),
  upload.single('file'),
  assetsController.createAssetVersion
);
router.get('/:id/versions', isAuthenticated, assetsController.getAssetVersions);
router.patch('/versions/:id', isAuthenticated, assetsController.updateAssetVersion);
router.get('/file/:id/hls/:file', isAuthenticated, assetsController.getHlsFile);
router.get('/file/:id', isAuthenticated, assetsController.getFile);

export const assetsRoutes = router;
