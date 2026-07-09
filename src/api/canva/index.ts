import { Router } from 'express';
import { canvaController } from './canva.controller';
import { authenticateOAuth } from '../../core/middleware/authenticateOAuth';

const router = Router();

router.get('/assets', authenticateOAuth, canvaController.getCanvaAssets);
router.post('/import-design', authenticateOAuth, canvaController.importCanvaDesign);

export default router;