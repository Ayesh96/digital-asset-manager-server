import { Router } from 'express';
import { oauthController } from './oauth.controller';

const router = Router();

router.get('/authorize', oauthController.authorize);
router.post('/token', oauthController.token);

export default router;