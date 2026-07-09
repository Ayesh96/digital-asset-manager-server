import express from 'express';
import { foldersController } from './folders.controller';
import { isAuthenticated } from '@core/middleware/isAuthenticated';
import { isAdmin } from '@core/middleware/isAdmin';

const router = express.Router();

import { checkLimit } from '../subscriptions/middleware';

// List folders (filter by parentId and teamId)
router.get('/', isAuthenticated, foldersController.getFolders);

// Create a new folder
router.post('/', isAuthenticated, checkLimit('foldersCount'), foldersController.createFolder);

// Get folder details
router.get('/:id', isAuthenticated, foldersController.getFolderById);

// Update folder (rename, move)
router.patch('/:id', isAuthenticated, foldersController.updateFolder);

// Get folder ancestry
router.get('/:id/ancestry', isAuthenticated, foldersController.getFolderAncestry);

// Delete folder
router.delete('/:id', isAuthenticated, isAdmin, foldersController.deleteFolder);

export default router;
