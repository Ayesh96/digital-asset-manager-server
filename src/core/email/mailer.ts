import { Resend } from 'resend';
import dotenv from 'dotenv';

dotenv.config();

// Authentication: Uses RESEND_API_KEY or falls back to MAIL_PASS if you kept it named that
const RESEND_API_KEY = process.env.RESEND_API_KEY || process.env.MAIL_PASS || '';
const MAIL_FROM = process.env.MAIL_FROM || 'onboarding@resend.dev';

if (!RESEND_API_KEY) {
  console.warn('Warning: RESEND_API_KEY is not defined in environment variables.');
}

const resend = new Resend(RESEND_API_KEY);

console.log('Mailer Config (Resend SDK):', {
  from: MAIL_FROM,
  authSet: !!RESEND_API_KEY
});

interface EmailOptions {
  to: string | string[];
  subject: string;
  html: string;
  from?: string;
  reply_to?: string;
  cc?: string | string[];
  bcc?: string | string[];
}

export async function sendEmail(options: EmailOptions) {
  try {
    const { data, error } = await resend.emails.send({
      from: options.from || `"Digital Asset Manager" <${MAIL_FROM}>`,
      to: options.to,
      subject: options.subject,
      html: options.html,
      replyTo: options.reply_to,
      cc: options.cc,
      bcc: options.bcc,
    });

    if (error) {
      console.error('Resend SDK Error:', error);
      throw error;
    }

    console.log('Email sent successfully via Resend SDK:', data?.id);
    return data;
  } catch (error) {
    console.error('Unexpected error in sendEmail:', error);
    throw error;
  }
}
