import { Router } from 'express';
import { foundingMemberController } from './founding-members.controller';
import { isAuthenticated } from '../../core/middleware/isAuthenticated';
import { isAdmin } from '../../core/middleware/isAdmin';

const router = Router();

// Submit a new application - public endpoint
router.post('/', foundingMemberController.submitApplication.bind(foundingMemberController));

// Admin endpoints - protected
router.get('/', isAuthenticated, isAdmin, foundingMemberController.getAllApplications.bind(foundingMemberController));

export default router;
