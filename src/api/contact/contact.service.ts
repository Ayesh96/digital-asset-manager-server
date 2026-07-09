import { db } from '../../core/db';
import { createStorage, IStorage } from '../../core/storage';
import { insertContactQuerySchema, ContactQuery, contactQueries } from '../../core/db/schema';
import { eq, desc } from 'drizzle-orm';
import { sendEmail } from '../../core/email/mailer';

class ContactService {
  private storage: IStorage;

  constructor() {
    this.storage = createStorage(db);
  }

  async createContactQuery(data: any): Promise<ContactQuery> {
    // Validate the input data
    const validatedData = insertContactQuerySchema.parse({
      name: data.name,
      email: data.email,
      subject: data.subject,
      message: data.message,
      consentedAt: data.consentedAt,
    });

    // Insert the contact query into the database
    const [contactQuery] = await db.insert(contactQueries)
      .values(validatedData)
      .returning();

    // Send email notification to admin
    await this.sendNotificationEmail(contactQuery);

    return contactQuery;
  }

  private async sendNotificationEmail(query: ContactQuery): Promise<void> {
    try {
      const adminEmail = process.env.ADMIN_EMAIL || process.env.MAIL_USER;

      if (!adminEmail) {
        console.error('Admin email not configured. Cannot send notification.');
        return;
      }

      const emailHtml = `
        <h2>New Contact Query Received</h2>
        <p><strong>Name:</strong> ${query.name}</p>
        <p><strong>Email:</strong> ${query.email}</p>
        <p><strong>Subject:</strong> ${query.subject}</p>
        <p><strong>Message:</strong></p>
        <p>${query.message}</p>
        <hr>
        <p>This is an automated message from Digital Asset Manager Contact Form.</p>
      `;

      await sendEmail({
        to: adminEmail,
        subject: `New Contact Query: ${query.subject}`,
        html: emailHtml,
      });

      console.log(`Notification email sent for query ID: ${query.id}`);
    } catch (error) {
      console.error('Error sending notification email:', error);
      // Don't throw error as this shouldn't fail the contact submission
    }
  }

  async getAllContactQueries(): Promise<ContactQuery[]> {
    return await db.select().from(contactQueries)
      .orderBy(desc(contactQueries.createdAt));
  }

  async getContactQueryById(id: string): Promise<ContactQuery | undefined> {
    const [query] = await db.select().from(contactQueries)
      .where(eq(contactQueries.id, id));

    return query;
  }

  async updateContactQueryStatus(id: string, status: 'open' | 'in-progress' | 'closed'): Promise<ContactQuery | undefined> {
    const [updatedQuery] = await db.update(contactQueries)
      .set({
        status,
        updatedAt: new Date(),
        ...(status !== 'open' ? { repliedAt: new Date() } : {})
      })
      .where(eq(contactQueries.id, id))
      .returning();

    return updatedQuery;
  }
}

export const contactService = new ContactService();