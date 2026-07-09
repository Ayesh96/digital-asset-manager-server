
import { Router } from 'express';
import { usersController } from './users.controller';
import { isAuthenticated } from '../../core/middleware/isAuthenticated';
import { upload } from '../../core/middleware/upload';

const router = Router();

router.get('/', isAuthenticated, usersController.getAllUsers.bind(usersController));

router.patch('/:id', isAuthenticated, usersController.updateUser.bind(usersController));
router.patch('/:id/password', isAuthenticated, usersController.changePassword.bind(usersController));
router.post('/:id/avatar', isAuthenticated, upload.single('avatar'), usersController.uploadAvatar.bind(usersController));
router.delete('/me', isAuthenticated, usersController.deleteAccount.bind(usersController));
router.get('/me/export', isAuthenticated, usersController.exportUserData.bind(usersController));

export const usersRoutes = router;
