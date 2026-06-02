import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface PushInput {
  to: string;
  title: string;
  body: string;
  data?: Record<string, unknown>;
}

export interface SmsInput {
  to: string;
  message: string;
}

export interface EmailInput {
  to: string;
  subject: string;
  body: string;
}

async function retryAndLog(
  logger: Logger,
  label: string,
  operation: () => Promise<void>,
) {
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    try {
      await operation();
      return;
    } catch (error) {
      logger.warn(
        `${label} attempt ${attempt} failed: ${
          error instanceof Error ? error.message : error
        }`,
      );
    }
  }
}

@Injectable()
export class ExpoPushAdapter {
  private readonly logger = new Logger(ExpoPushAdapter.name);

  async send(input: PushInput) {
    await retryAndLog(this.logger, 'Expo push', async () => {
      const response = await fetch('https://exp.host/--/api/v2/push/send', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          to: input.to,
          title: input.title,
          body: input.body,
          data: input.data ?? {},
        }),
      });
      if (!response.ok) throw new Error(`Expo responded ${response.status}`);
    });
  }
}

@Injectable()
export class TwilioAdapter {
  private readonly logger = new Logger(TwilioAdapter.name);

  constructor(private readonly config: ConfigService) {}

  getOnCallNumber() {
    return this.config.get<string>('SOS_ON_CALL_PHONE') ?? null;
  }

  async send(input: SmsInput) {
    await retryAndLog(this.logger, 'Twilio SMS', async () => {
      const sid = this.config.get<string>('TWILIO_ACCOUNT_SID');
      const token = this.config.get<string>('TWILIO_AUTH_TOKEN');
      const from = this.config.get<string>('TWILIO_FROM_PHONE');
      if (!sid || !token || !from) {
        this.logger.log(`Twilio not configured; would send SMS to ${input.to}`);
        return;
      }
      const body = new URLSearchParams({
        To: input.to,
        From: from,
        Body: input.message,
      });
      const response = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`,
        {
          method: 'POST',
          headers: {
            authorization: `Basic ${Buffer.from(`${sid}:${token}`).toString('base64')}`,
            'content-type': 'application/x-www-form-urlencoded',
          },
          body,
        },
      );
      if (!response.ok) throw new Error(`Twilio responded ${response.status}`);
    });
  }
}

@Injectable()
export class EmailAdapter {
  private readonly logger = new Logger(EmailAdapter.name);

  constructor(private readonly config: ConfigService) {}

  async send(input: EmailInput) {
    await retryAndLog(this.logger, 'Email', async () => {
      const apiKey = this.config.get<string>('RESEND_API_KEY');
      const from =
        this.config.get<string>('EMAIL_FROM') ?? 'alerts@bigbros.app';
      if (!apiKey) {
        this.logger.log(
          `Email not configured; would send email to ${input.to}`,
        );
        return;
      }
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          authorization: `Bearer ${apiKey}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          from,
          to: input.to,
          subject: input.subject,
          text: input.body,
        }),
      });
      if (!response.ok) throw new Error(`Email responded ${response.status}`);
    });
  }
}
