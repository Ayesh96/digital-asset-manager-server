import { Router } from 'express';
import { commentsController } from './comments.controller';
import { isAuthenticated } from '../../core/middleware/isAuthenticated';

const router = Router({ mergeParams: true });

router.get('/', isAuthenticated, commentsController.getComments);
router.post('/', isAuthenticated, commentsController.createComment);

export default router;