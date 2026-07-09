import { Router } from 'express';
import { shareController } from './share.controller';
import { isAuthenticated } from '../../core/middleware/isAuthenticated';

const router = Router();

import { checkLimit } from '../subscriptions/middleware';

// Create a share link for an asset version
router.post('/asset-versions/:assetVersionId', isAuthenticated, checkLimit('shareLinksCount'), shareController.createShareLink);

// List all share links for the user's team
router.get('/team', isAuthenticated, shareController.getTeamShareLinks);

// Delete/Revoke a share link
router.delete('/:id', isAuthenticated, shareController.deleteShareLink);

// Update share link settings
router.patch('/:id', isAuthenticated, shareController.updateShareLink);

export default router;
