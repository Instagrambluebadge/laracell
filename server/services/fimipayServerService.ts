import { env } from '../config/env.ts';
import { verifyHmacSignature } from '../security/crypto.ts';

export interface FimiPayInitResult {
  configured: boolean;
  checkoutUrl?: string;
  externalTxId?: string;
  instructions?: {
    accountNumber: string;
    accountName: string;
    paybillOrTill?: string;
    note: string;
  };
  message: string;
}

/**
 * Server-side FimiPay Integration
 * - Keeps secret keys and webhook signing secrets strictly in server process.env.
 * - Never marks a deposit as completed from frontend confirmation.
 */
export class FimiPayServerService {
  async createCheckout(params: {
    referenceNumber: string;
    amountUsd: number;
    currency: string;
    customerEmail: string;
    paymentMethod: string;
    providerChannel: string;
    phoneNumber?: string;
  }): Promise<FimiPayInitResult> {
    if (!env.fimipaySecretKey) {
      return {
        configured: false,
        instructions: {
          accountNumber: params.referenceNumber,
          accountName: 'LARACELL (Awaiting Gateway Key)',
          note: 'FimiPay server API credentials (FIMIPAY_SECRET_KEY) are not configured yet. Configure them in server .env to enable automated STK push and checkout.',
        },
        message: 'Deposit order recorded as pending. Configure FIMIPAY_SECRET_KEY on the server to initiate live gateway checkout.',
      };
    }

    try {
      const res = await fetch(`${env.fimipayBaseUrl.replace(/\/+$/, '')}/payments`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${env.fimipaySecretKey}`,
        },
        body: JSON.stringify({
          reference: params.referenceNumber,
          amount: params.amountUsd,
          currency: params.currency,
          customer: {
            email: params.customerEmail,
            phone: params.phoneNumber,
          },
          method: params.paymentMethod,
          channel: params.providerChannel,
          webhook_url: `${env.appUrl}/api/v1/webhooks/fimipay`,
        }),
        signal: AbortSignal.timeout(10_000),
      });

      if (!res.ok) {
        return {
          configured: true,
          message: 'Payment gateway rejected checkout initiation. Deposit remains pending.',
        };
      }

      const data = (await res.json()) as Record<string, unknown>;
      return {
        configured: true,
        checkoutUrl: typeof data.checkout_url === 'string' ? data.checkout_url : undefined,
        externalTxId: typeof data.id === 'string' ? data.id : undefined,
        message: 'FimiPay checkout created. Balance will credit after verified webhook confirmation.',
      };
    } catch {
      return {
        configured: true,
        message: 'Unable to reach FimiPay gateway right now. Deposit remains safely pending.',
      };
    }
  }

  verifyWebhook(rawBody: string, signatureHeader: string | undefined): boolean {
    if (!env.fimipayWebhookSecret) return false;
    return verifyHmacSignature(rawBody, signatureHeader, env.fimipayWebhookSecret);
  }
}

export const fimipayServerService = new FimiPayServerService();
