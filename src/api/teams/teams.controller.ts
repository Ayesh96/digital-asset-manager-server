import { Request, Response, NextFunction } from 'express';
import { teamsService } from './teams.service';

class TeamsController {
  async inviteUser(req: Request, res: Response, next: NextFunction) {
    try {
      const inviterId = req.user!.id;
      const invitation = await teamsService.inviteUser({ ...req.body, inviterId });
      res.json(invitation);
    } catch (error) {
      next(error);
    }
  }

  async getTeam(req: Request, res: Response, next: NextFunction) {
    try {
      const team = await teamsService.getTeamById(req.params.id);
      if (!team) {
        return res.status(404).json({ message: 'Team not found' });
      }
      res.json(team);
    } catch (error) {
      next(error);
    }
  }

  async getInvitation(req: Request, res: Response, next: NextFunction) {
    try {
      const invitation = await teamsService.getInvitation(req.params.token);
      res.json(invitation);
    } catch (error) {
      next(error);
    }
  }

  async getTeamMembers(req: Request, res: Response, next: NextFunction) {
    try {
      const teamId = await teamsService.getTeamIdByUserId(req.params.userId);
      if (!teamId) {
        return res
          .status(404)
          .json({ message: 'Team not found for the user.' });
      }
      const members = await teamsService.getTeamMembers(teamId);
      const pending = await teamsService.getPendingInvitations(teamId);

      const acceptedMembers = members.map(m => ({ ...m, status: 'accepted' }));
      const pendingMembers = pending.map(p => ({
        id: p.id,
        role: p.role,
        status: 'pending',
        user: {
          name: "-", // Use email as name for pending users
          email: p.email,
        }
      }));

      const allMembers = [...acceptedMembers, ...pendingMembers];
      res.json(allMembers);
    } catch (error) {
      next(error);
    }
  }

  async removeTeamMember(req: Request, res: Response, next: NextFunction) {
    try {
      if (!req.user) {
        return res.status(401).json({ message: 'Unauthorized' });
      }
      const result = await teamsService.removeTeamMember(
        req.params.userId,
        req.user.id
      );
      res.json(result);
    } catch (error) {
      next(error);
    }
  }

  async resendInvitation(req: Request, res: Response, next: NextFunction) {
    try {
      const { invitationId } = req.params;
      const inviterId = req.user!.id;
      const invitation = await teamsService.resendInvitation(invitationId, inviterId);
      res.json(invitation);
    } catch (error) {
      next(error);
    }
  }

  async cancelInvitation(req: Request, res: Response, next: NextFunction) {
    try {
      const { invitationId } = req.params;
      const removerId = req.user!.id;
      const result = await teamsService.cancelInvitation(invitationId, removerId);
      res.json(result);
    } catch (error) {
      next(error);
    }
  }

  async getPendingInvitations(req: Request, res: Response, next: NextFunction) {
    try {
      const { teamId } = req.query;
      if (!teamId || typeof teamId !== 'string') {
        return res.status(400).json({ message: 'Team ID is required' });
      }
      const invitations = await teamsService.getPendingInvitations(teamId);
      res.json(invitations);
    } catch (error) {
      next(error);
    }
  }

  async getCurrentTeamMembers(req: Request, res: Response, next: NextFunction) {
    try {
      const teamId = req.user!.teamId;

      if (!teamId) {
        return res.status(404).json({ message: 'Team not found for the current user.' });
      }

      const members = await teamsService.getTeamMembers(teamId);
      const pending = await teamsService.getPendingInvitations(teamId);

      const acceptedMembers = members.map(m => ({ ...m, status: 'accepted' }));
      const pendingMembers = pending.map(p => ({
        id: p.id,
        role: p.role,
        status: 'pending',
        user: {
          name: "-", // Use email as name for pending users
          email: p.email,
        }
      }));

      const allMembers = [...acceptedMembers, ...pendingMembers];

      res.json(allMembers);
    } catch (error) {
      next(error);
    }
  }

  async updateBranding(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const userId = req.user!.id;

      // If data is sent via FormData, brandingConfig might be a string
      let brandingConfig = req.body.brandingConfig;
      if (typeof brandingConfig === 'string') {
        try {
          brandingConfig = JSON.parse(brandingConfig);
        } catch (e) {
          // Keep as is or handle error
        }
      }

      const result = await teamsService.updateBranding(id, userId, brandingConfig, req.file);
      res.json(result);
    } catch (error) {
      next(error);
    }
  }
}

export const teamsController = new TeamsController();
