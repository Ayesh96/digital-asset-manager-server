import { Router } from 'express';
import { contactController } from './contact.controller';
import { isAuthenticated } from '../../core/middleware/isAuthenticated';
import { isAdmin } from '../../core/middleware/isAdmin';

const router = Router();

// Submit a new contact query - public endpoint
router.post('/', contactController.submitContactQuery.bind(contactController));

// Admin endpoints - protected
router.get('/', isAuthenticated, isAdmin, contactController.getAllContactQueries.bind(contactController));
router.get('/:id', isAuthenticated, isAdmin, contactController.getContactQueryById.bind(contactController));
router.patch('/:id/status', isAuthenticated, isAdmin, contactController.updateContactQueryStatus.bind(contactController));

export default router;