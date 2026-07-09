
import { Router } from 'express';
import { commentsController } from './comments.controller';
import { isAuthenticated } from '../../core/middleware/isAuthenticated';

const router = Router();

router.post('/:id/comments', isAuthenticated, commentsController.createComment);

export const commentsRoutes = router;
