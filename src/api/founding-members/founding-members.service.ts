import { db } from '../../core/db';
import { insertFoundingMemberSchema, FoundingMember, foundingMembers } from '../../core/db/schema';
import { desc } from 'drizzle-orm';
import { sendEmail } from '../../core/email/mailer';

class FoundingMemberService {
  async createFoundingMember(data: any): Promise<FoundingMember> {
    // Validate the input data
    const validatedData = insertFoundingMemberSchema.parse({
      name: data.name,
      email: data.email,
      company: data.company,
      role: data.role,
      bottleneck: data.bottleneck,
      source: data.source,
      subject: data.subject,
      consentedAt: data.consentedAt,
    });

    // Insert into database
    const [foundingMember] = await db.insert(foundingMembers)
      .values(validatedData)
      .returning();

    // Send email notification to admin
    await this.sendNotificationEmail(foundingMember);

    return foundingMember;
  }

  private async sendNotificationEmail(member: FoundingMember): Promise<void> {
    try {
      const adminEmail = process.env.ADMIN_EMAIL || process.env.MAIL_USER;

      if (!adminEmail) {
        console.error('Admin email not configured. Cannot send notification.');
        return;
      }

      const emailHtml = `
        <h2>New Founding Member Application</h2>
        <p><strong>Name:</strong> ${member.name}</p>
        <p><strong>Email:</strong> ${member.email}</p>
        <p><strong>Company:</strong> ${member.company || 'N/A'}</p>
        <p><strong>Role:</strong> ${member.role || 'N/A'}</p>
        <p><strong>Bottleneck:</strong> ${member.bottleneck || 'N/A'}</p>
        <p><strong>Source:</strong> ${member.source || 'N/A'}</p>
        <p><strong>Subject:</strong> ${member.subject}</p>
        <hr>
        <p>This is an automated message from Digital Asset Manager Founding Member Form.</p>
      `;

      await sendEmail({
        to: adminEmail,
        subject: `New Founding Member Application: ${member.name}`,
        html: emailHtml,
      });

      console.log(`Notification email sent for founding member ID: ${member.id}`);
    } catch (error) {
      console.error('Error sending notification email:', error);
    }
  }

  async getAllFoundingMembers(): Promise<FoundingMember[]> {
    return await db.select().from(foundingMembers)
      .orderBy(desc(foundingMembers.createdAt));
  }
}

export const foundingMemberService = new FoundingMemberService();
