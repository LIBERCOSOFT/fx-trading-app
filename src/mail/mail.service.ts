import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private transporter: nodemailer.Transporter;

  constructor(private config: ConfigService) {
    this.transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: this.config.get<string>('mail.user'),
        pass: this.config.get<string>('mail.pass'),
      },
    });
  }

  async sendOtp(to: string, otp: string, firstName?: string): Promise<void> {
    const name = firstName ?? 'User';

    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 500px; margin: 0 auto;">
        <h2 style="color: #1a1a2e;">FX Trading App — Email Verification</h2>
        <p>Hi ${name},</p>
        <p>Use the OTP below to verify your account. It expires in <strong>10 minutes</strong>.</p>
        <div style="background: #f4f4f4; padding: 20px; text-align: center; border-radius: 8px; margin: 20px 0;">
          <h1 style="letter-spacing: 8px; color: #1a1a2e; font-size: 36px;">${otp}</h1>
        </div>
        <p style="color: #666; font-size: 12px;">
          If you did not create an account, please ignore this email.
        </p>
      </div>
    `;

    try {
      await this.transporter.sendMail({
        from: this.config.get<string>('mail.from'),
        to,
        subject: 'Verify your FX Trading account',
        html,
      });
      this.logger.log(`OTP email sent to ${to}`);
    } catch (error) {
      this.logger.error(`Failed to send OTP email to ${to}`, error);
      throw error;
    }
  }
}
