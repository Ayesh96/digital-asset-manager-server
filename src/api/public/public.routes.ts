import { Router } from 'express';
import { publicController } from './public.controller';
import { rateLimitVerify } from '../../core/middleware/rateLimit';

const router = Router();

router.get('/:token', publicController.getShareInfo);
router.post('/:token/verify', rateLimitVerify, publicController.verifyPassword);
router.get('/:token/content', publicController.getFileContent);

router.get('/:token/comments', publicController.getComments);
router.post('/:token/comments', publicController.addGuestComment);
router.post('/:token/status', publicController.updateAssetStatus);

router.get('/storage/:folder/:filename', publicController.getSimpleFile);

export default router;
