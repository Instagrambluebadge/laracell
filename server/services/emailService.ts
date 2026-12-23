import nodemailer, { type Transporter } from 'nodemailer';
import { env } from '../config/env.ts';

export interface OutboundEmail {
  to: string;
  subject: string;
  text: string;
  html: string;
  sentAt: string;
}

// Test-only outbox capture (never exposed over HTTP and never populated in production)
export const testEmailOutbox: OutboundEmail[] = [];

class EmailService {
  private transporter: Transporter | null = null;

  constructor() {
    if (env.smtpHost) {
      this.transporter = nodemailer.createTransport({
        host: env.smtpHost,
        port: env.smtpPort,
        secure: env.smtpSecure,
        auth: env.smtpUser
          ? {
              user: env.smtpUser,
              pass: env.smtpPass,
            }
          : undefined,
      });
    }
  }

  async sendMail(to: string, subject: string, text: string, html: string): Promise<{ delivered: boolean; reason?: string }> {
    const entry: OutboundEmail = {
      to,
      subject,
      text,
      html,
      sentAt: new Date().toISOString(),
    };

    if (env.isTest) {
      testEmailOutbox.push(entry);
      return { delivered: true };
    }

    if (!this.transporter) {
      if (env.isProduction) {
        throw new Error('SMTP transport is not configured.');
      }
      console.warn(`[EMAIL DEV] SMTP not configured. Would send "${subject}" to ${to}`);
      return { delivered: false, reason: 'SMTP not configured in development environment' };
    }

    try {
      await this.transporter.sendMail({
        from: env.smtpFrom,
        to,
        subject,
        text,
        html,
      });
      return { delivered: true };
    } catch (err) {
      console.error('[EMAIL ERROR] Failed to deliver email:', err instanceof Error ? err.message : 'Unknown error');
      return { delivered: false, reason: 'SMTP delivery error' };
    }
  }

  async sendPasswordResetEmail(to: string, token: string, expiresMinutes: number): Promise<void> {
    const resetLink = `${env.appUrl}/#/reset-password?token=${encodeURIComponent(token)}`;
    const subject = 'LARACELL — Reset your password';
    const text = `We received a password reset request for your LARACELL account.\n\nUse this single-use link within ${expiresMinutes} minutes:\n${resetLink}\n\nIf you did not request this reset, you can safely ignore this email.`;
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; color: #0f172a;">
        <h2>Reset your LARACELL password</h2>
        <p>We received a request to reset the password for your account. This link is single-use and expires in <strong>${expiresMinutes} minutes</strong>.</p>
        <p style="margin: 24px 0;">
          <a href="${resetLink}" style="background: #0f172a; color: #ffffff; padding: 12px 20px; text-decoration: none; border-radius: 6px; font-weight: bold;">Reset Password</a>
        </p>
        <p style="font-size: 12px; color: #64748b;">If you did not request this email, please ignore it. Your password will remain unchanged.</p>
      </div>
    `;
    await this.sendMail(to, subject, text, html);
  }

  async sendEmailVerification(to: string, token: string): Promise<void> {
    const verifyLink = `${env.appUrl}/#/verify-email?token=${encodeURIComponent(token)}`;
    const subject = 'LARACELL — Verify your email address';
    const text = `Confirm your email address for LARACELL by opening this link:\n${verifyLink}\n\nThis link expires in 24 hours.`;
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; color: #0f172a;">
        <h2>Verify your email address</h2>
        <p>Please confirm your email address to complete your LARACELL account setup.</p>
        <p style="margin: 24px 0;">
          <a href="${verifyLink}" style="background: #0284c7; color: #ffffff; padding: 12px 20px; text-decoration: none; border-radius: 6px; font-weight: bold;">Verify Email</a>
        </p>
      </div>
    `;
    await this.sendMail(to, subject, text, html);
  }

  async sendSecurityAlertEmail(to: string, title: string, detail: string): Promise<void> {
    const subject = `LARACELL Security Alert — ${title}`;
    const text = `${title}\n\n${detail}\n\nIf this was not you, sign in immediately to revoke active sessions and change your password.`;
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; color: #0f172a;">
        <h2 style="color: #be123c;">Security Alert: ${title}</h2>
        <p>${detail}</p>
        <p style="font-size: 12px; color: #64748b;">If this was not you, revoke your active sessions immediately from Profile &amp; Security.</p>
      </div>
    `;
    await this.sendMail(to, subject, text, html);
  }
}

export const emailService = new EmailService();
