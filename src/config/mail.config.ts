import { registerAs } from '@nestjs/config';

export default registerAs('mail', () => ({
  user: process.env.GOOGLE_MAIL_USER,
  pass: process.env.GOOGLE_MAIL_APP_PASSWORD,
  from: process.env.MAIL_FROM ?? 'FX Trading App <noreply@fxapp.com>',
}));
