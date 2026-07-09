import { db } from '../../core/db';
import { createStorage, IStorage } from '../../core/storage';
import { generateInvitationEmail } from '../../core/templates/invitation';
import { config } from '../../config';
import { sendEmail } from '../../core/email/mailer'; // Import sendEmail
import { uploadSimpleFile } from '../../core/storage/file-storage';

import { SubscriptionService } from '../subscriptions/subscriptions.service';

class TeamsService {
  private storage: IStorage;
  private subService: SubscriptionService;

  constructor(storage: IStorage) {
    this.storage = storage;
    this.subService = new SubscriptionService(storage);
  }

  async inviteUser(body: any) {
    const { nanoid } = await import('nanoid');
    const { teamId, email, role, inviterId } = body;

    const team = await this.storage.getTeamById(teamId);
    if (!team) {
      throw new Error("Team not found");
    }

    const inviter = await this.storage.getUser(inviterId);
    if (!inviter) {
      throw new Error("Inviter not found");
    }

    if (team.ownerId !== inviterId) {
      throw new Error("Only the team owner can invite users");
    }

    const existingMember = await this.storage.getUserByEmail(email);
    if (existingMember) {
      if (existingMember.role === 'owner') {
        throw new Error("This user already owns a team and cannot be invited");
      }
      const isAlreadyMember = await this.storage.getTeamMember(existingMember.id, teamId);
      if (isAlreadyMember) {
        throw new Error("User is already a member of this team");
      }
    }

    const existingInvitation = await this.storage.getInvitationByEmail(email, teamId);
    if (existingInvitation) {
      throw new Error("An invitation has already been sent to this email address");
    }

    const token = nanoid();
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7);

    const invitation = await this.storage.createInvitation({
      id: nanoid(),
      teamId,
      email,
      role,
      token,
      expiresAt,
    });

    const inviteLink = `${config.clientUrl}/set-password?token=${token}`;
    const emailHtml = generateInvitationEmail({
      inviterName: inviter.name,
      teamName: team.name,
      inviteLink,
      recipientEmail: email,
    });

    try {
      await sendEmail({
        to: email,
        subject: `You're Invited to Join ${team.name} on Digital Asset Manager!`,
        html: emailHtml,
      });
      console.log(`Invitation email sent to ${email}`);
    } catch (emailError) {
      console.error(`Failed to send invitation email to ${email}:`, emailError);
      // Depending on requirements, you might want to throw an error here or just log it.
      // For now, we'll log and continue, assuming the invitation was still created in DB.
    }

    return invitation;
  }

  async getTeamById(teamId: string) {
    return await this.storage.getTeamById(teamId);
  }

  async getInvitation(token: string) {
    const invitation = await this.storage.getInvitationByToken(token);
    if (!invitation || invitation.expiresAt < new Date()) {
      throw new Error("Invalid or expired invitation token");
    }
    return invitation;
  }

  async getTeamMembers(teamId: string) {
    return await this.storage.getTeamMembers(teamId);
  }

  async removeTeamMember(userId: string, removerId: string) {
    const team = await this.storage.getTeamByUserId(removerId);
    if (!team) {
      throw new Error("Team not found");
    }

    if (team.ownerId !== removerId) {
      throw new Error("Only the team owner can remove members");
    }

    if (team.ownerId === userId) {
      throw new Error("The team owner cannot be removed");
    }

    await this.storage.removeTeamMember(userId, team.id);

    // Decrement team member usage
    await this.subService.decrementUsage(team.id, 'teamMembersCount');

    return { message: "Team member removed" };
  }

  async getTeamIdByUserId(userId: string): Promise<string | null> {
    const teamId = await this.storage.getTeamIdByUserId(userId);
    return teamId;
  }

  async getPendingInvitations(teamId: string) {
    return await this.storage.getPendingInvitations(teamId);
  }

  async resendInvitation(invitationId: string, inviterId: string) {
    const { nanoid } = await import('nanoid');
    // Get the invitation
    const invitation = await this.storage.getInvitationById(invitationId);
    if (!invitation) {
      throw new Error("Invitation not found");
    }

    // Verify the inviter is the team owner
    const team = await this.storage.getTeamById(invitation.teamId);
    if (!team) {
      throw new Error("Team not found");
    }

    const inviter = await this.storage.getUser(inviterId);
    if (!inviter) {
      throw new Error("Inviter not found");
    }

    if (team.ownerId !== inviterId) {
      throw new Error("Only the team owner can resend invitations");
    }

    // Generate new token and extend expiry
    const newToken = nanoid();
    const newExpiresAt = new Date();
    newExpiresAt.setDate(newExpiresAt.getDate() + 7);

    // Update the invitation
    const updatedInvitation = await this.storage.updateInvitation(invitationId, {
      token: newToken,
      expiresAt: newExpiresAt,
    });

    if (!updatedInvitation) {
      throw new Error("Failed to update invitation for resend");
    }

    const inviteLink = `${config.clientUrl}/set-password?token=${newToken}`;
    const emailHtml = generateInvitationEmail({
      inviterName: inviter.name,
      teamName: team.name,
      inviteLink,
      recipientEmail: updatedInvitation.email,
    });

    try {
      await sendEmail({
        to: updatedInvitation.email,
        subject: `You're Invited to Join ${team.name} on Digital Asset Manager! (Resend)`,
        html: emailHtml,
      });
      console.log(`Resent invitation email sent to ${updatedInvitation.email}`);
    } catch (emailError) {
      console.error(`Failed to resend invitation email to ${updatedInvitation.email}:`, emailError);
    }

    return updatedInvitation;
  }

  async cancelInvitation(invitationId: string, removerId: string) {
    const invitation = await this.storage.getInvitationById(invitationId);
    if (!invitation) {
      throw new Error("Invitation not found");
    }

    const team = await this.storage.getTeamById(invitation.teamId);
    if (!team) {
      throw new Error("Team not found");
    }

    if (team.ownerId !== removerId) {
      throw new Error("Only the team owner can cancel invitations");
    }

    await this.storage.deleteInvitationById(invitationId);

    return { message: "Invitation canceled" };
  }

  async updateBranding(teamId: string, userId: string, brandingConfig: any, logoFile?: Express.Multer.File) {
    const team = await this.storage.getTeamById(teamId);
    if (!team) throw new Error("Team not found");
    // Verify user belongs to the team and is owner/admin - here we check if owner for simplicity as per existing logic
    if (team.ownerId !== userId) {
      // Double check if user is admin
      const member = await this.storage.getTeamMember(userId, teamId);
      if (!member || member.role !== 'admin') {
        throw new Error("Only team owners or admins can update branding");
      }
    }

    const currentConfig = team.brandingConfig || {};
    const updatedConfig = {
      ...currentConfig,
      ...brandingConfig
    };

    if (logoFile) {
      updatedConfig.logoUrl = await uploadSimpleFile(logoFile, 'logos');
    }

    return await this.storage.updateTeam(teamId, { brandingConfig: updatedConfig });
  }
}
export const teamsService = new TeamsService(createStorage(db));
