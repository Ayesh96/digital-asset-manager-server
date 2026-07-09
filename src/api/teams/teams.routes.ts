import { Router } from 'express';
import { teamsController } from './teams.controller';
import { isAuthenticated } from '../../core/middleware/isAuthenticated';
import multer from 'multer';
import path from 'path';
import { randomUUID } from 'crypto';

// Configure multer for logo uploads
const upload = multer({
    storage: multer.diskStorage({
        destination: (req, file, cb) => {
            cb(null, 'uploads/');
        },
        filename: (req, file, cb) => {
            const uniqueSuffix = `${Date.now()}-${randomUUID()}`;
            cb(null, `logo-${uniqueSuffix}${path.extname(file.originalname)}`);
        },
    }),
    limits: {
        fileSize: 2 * 1024 * 1024, // 2MB limit for logos
    },
    fileFilter: (req, file, cb) => {
        const allowedMimeTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];
        if (allowedMimeTypes.includes(file.mimetype)) {
            cb(null, true);
        } else {
            cb(new Error('Invalid file type. Only images are allowed for logos.'));
        }
    },
});

import { checkLimit } from '../subscriptions/middleware';

const router = Router();

router.post('/invitations', isAuthenticated, checkLimit('teamMembersCount'), teamsController.inviteUser);
router.get('/invitations', isAuthenticated, teamsController.getPendingInvitations);
router.get('/invitations/:token', teamsController.getInvitation);
router.post('/invitations/:invitationId/resend', isAuthenticated, teamsController.resendInvitation);
router.delete('/invitations/:invitationId', isAuthenticated, teamsController.cancelInvitation);
router.get('/members/:userId', isAuthenticated, teamsController.getTeamMembers);
router.delete('/members/:userId', isAuthenticated, teamsController.removeTeamMember);
router.get('/current-team/members', isAuthenticated, teamsController.getCurrentTeamMembers);
router.patch('/:id/branding', isAuthenticated, upload.single('logo'), teamsController.updateBranding);
router.get('/:id', isAuthenticated, teamsController.getTeam);

export const teamsRoutes = router;
