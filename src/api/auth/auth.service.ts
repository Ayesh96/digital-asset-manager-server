
import { hash, compare } from 'bcryptjs';
import { db } from '../../core/db';
import { createStorage, IStorage } from '../../core/storage';
import { users } from '../../core/db/schema'; // Import users schema
import { eq } from 'drizzle-orm'; // Import eq for updates
import { firebaseAdmin } from '../../core/auth/firebase';

class AuthService {
  private storage: IStorage;

  constructor(storage: IStorage) {
    this.storage = storage;
  }

  async register(
    name: string,
    username: string,
    email: string,
    password: string,
    teamName: string // Added teamName
  ) {
    const { nanoid } = await import('nanoid');
    const existingUserByEmail = await this.storage.getUserByEmail(email);
    if (existingUserByEmail) {
      throw new Error('Email already exists');
    }
    
    const existingUserByUsername = await this.storage.getUserByUsername(username);
    if (existingUserByUsername) {
      throw new Error('Username already exists');
    }

    const hashedPassword = await hash(password, 10); // Use the passed password
    const verificationToken = nanoid(32);
    const verificationTokenExpiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours

    const user = await this.storage.createUser({
      name, // Use passed name
      username, // Use passed username
      email, // Use passed email
      role: 'owner',
      hashedPassword,
      isVerified: false,
      verificationToken,
      verificationTokenExpiresAt,
    });

    const team = await this.storage.createTeam({
      name: teamName, // Use the passed teamName
      ownerId: user.id,
    });

    const teamMember = await this.storage.createTeamMember({
      teamId: team.id,
      userId: user.id,
      role: 'owner',
    });

    // Create 10-day Pro Trial subscription
    // pro_trial plan has Pro features but Free tier limits (2GB storage)
    // This avoids data deletion when trial expires and user goes to free plan
    const trialStart = new Date();
    const trialEnd = new Date();
    trialEnd.setDate(trialStart.getDate() + 10); // 10 days trial

    await this.storage.createSubscription({
      teamId: team.id,
      planId: 'pro_trial',
      status: 'trialing',
      amount: 0,
      startDate: trialStart,
      currentPeriodStart: trialStart,
      currentPeriodEnd: trialEnd,
      trialStart,
      trialEnd,
    });

    // Initialize usage metrics
    await this.storage.createUsage({
      teamId: team.id,
      periodStart: trialStart,
      periodEnd: trialEnd,
    });

    // Send verification email
    const { sendEmail } = await import('../../core/email/mailer');
    const clientUrl = process.env.CLIENT_URL || 'http://localhost:3002';
    const verificationUrl = `${clientUrl}/verify-email?token=${verificationToken}`;

    await sendEmail({
      to: email,
      subject: 'Verify your email - Digital Asset Manager',
      html: `
        <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
          <h1 style="color: #333;">Welcome to Digital Asset Manager!</h1>
          <p>Please verify your email address by clicking the button below:</p>
          <a href="${verificationUrl}" style="display: inline-block; padding: 12px 24px; background-color: #007bff; color: #fff; text-decoration: none; border-radius: 4px; margin: 20px 0;">Verify Email</a>
          <p>Or copy and paste this link into your browser:</p>
          <p>${verificationUrl}</p>
          <p>This link will expire in 24 hours.</p>
        </div>
      `,
    });

    return user;
  }

  async verifyEmail(token: string) {
    const user = await this.storage.getUserByVerificationToken(token);
    if (!user) {
      throw new Error('Invalid verification token');
    }

    if (user.verificationTokenExpiresAt && new Date() > user.verificationTokenExpiresAt) {
      throw new Error('Verification token has expired');
    }

    await this.storage.updateUser(user.id, {
      isVerified: true,
      verificationToken: null,
      verificationTokenExpiresAt: null,
    });

    return user;
  }

  async verifyUser(username: string, password: string) {
    const user = await this.storage.getUserByUsername(username);
    if (!user || !(await compare(password, user.hashedPassword!))) {
      return null;
    }
    return user;
  }

  async setPassword(name: string, username: string, password: string, token: string) {
    const { nanoid } = await import('nanoid');
    const invitation = await this.storage.getInvitationByToken(token);
    if (!invitation) {
      throw new Error("Invalid token");
    }

    let user = await this.storage.getUserByEmail(invitation.email);
    const isNewUser = !user;

    const hashedPassword = await hash(password, 10);

    if (isNewUser) {
      const existingUserByUsername = await this.storage.getUserByUsername(username);
      if (existingUserByUsername) {
        throw new Error('Username already exists');
      }
      user = await this.storage.createUser({
        username: username,
        email: invitation.email,
        name: name,
        hashedPassword,
        role: "user",
        avatar: null,
      });
    } else {
      await db.update(users).set({ hashedPassword }).where(eq(users.id, user!.id));
    }

    await this.storage.createTeamMember({
      teamId: invitation.teamId,
      userId: user!.id,
      role: invitation.role,
    });

    // Increment team member usage
    const subService = new (await import('../subscriptions/subscriptions.service')).SubscriptionService(this.storage);
    await subService.incrementUsage(invitation.teamId, 'teamMembersCount');

    await this.storage.deleteInvitation(token);
  }

  async verifyFirebaseTokenAndGetUser(idToken: string) {
    const decodedToken = await firebaseAdmin.auth().verifyIdToken(idToken);
    const { email, name, uid } = decodedToken;

    if (!email) {
      throw new Error('Firebase token does not contain an email address');
    }

    let user = await this.storage.getUserByEmail(email);

    if (!user) {
      // Create a username using name without spaces. Append short nanoid if it already exists.
      let baseUsername = name ? name.toLowerCase().replace(/[^a-z0-9]/g, '') : email.split('@')[0].toLowerCase().replace(/[^a-z0-9]/g, '');
      if (!baseUsername) baseUsername = 'user';

      let username = baseUsername;
      let existingUser = await this.storage.getUserByUsername(username);
      
      if (existingUser) {
        const { nanoid } = await import('nanoid');
        let isUnique = false;
        while (!isUnique) {
          username = `${baseUsername}${nanoid(4).toLowerCase()}`;
          existingUser = await this.storage.getUserByUsername(username);
          if (!existingUser) {
            isUnique = true;
          }
        }
      }

      const placeholderPassword = 'placeholder_password';
      const hashedPassword = await hash(placeholderPassword, 10);

      user = await this.storage.createUser({
        email,
        name: name || email.split('@')[0],
        username,
        role: 'owner',
        hashedPassword,
        isVerified: true,
        avatar: decodedToken.picture || null,
      });

      // Create a default team for the new user, as done in register
      const team = await this.storage.createTeam({
        name: `${user.name}'s Team`,
        ownerId: user.id,
      });

      await this.storage.createTeamMember({
        teamId: team.id,
        userId: user.id,
        role: 'owner',
      });

      const trialStart = new Date();
      const trialEnd = new Date();
      trialEnd.setDate(trialStart.getDate() + 10);

      await this.storage.createSubscription({
        teamId: team.id,
        planId: 'pro_trial',
        status: 'trialing',
        amount: 0,
        startDate: trialStart,
        currentPeriodStart: trialStart,
        currentPeriodEnd: trialEnd,
        trialStart,
        trialEnd,
      });

      await this.storage.createUsage({
        teamId: team.id,
        periodStart: trialStart,
        periodEnd: trialEnd,
      });
    }

    return user;
  }
}

export const authService = new AuthService(createStorage(db));
