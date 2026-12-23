import { env } from '../config/env.ts';
import { db } from '../db/repository.ts';
import { getProviderCredential, listSmsProviders } from '../db/storeHelpers.ts';
import { decryptSecret } from '../security/crypto.ts';
import { isSafeExternalUrl } from '../security/validators.ts';
import { DbSmsProvider } from '../db/types.ts';

export interface ProviderPurchaseResult {
  success: boolean;
  providerId?: string;
  providerOrderId?: string;
  phoneNumber?: string;
  error?: string;
}

export interface ProviderStatusResult {
  status: 'waiting' | 'received' | 'expired' | 'failed';
  smsCode?: string;
  fullMessage?: string;
  sender?: string;
}

async function fetchWithTimeoutAndRetry(
  url: string,
  options: RequestInit,
  timeoutMs: number,
  maxRetries: number
): Promise<Response> {
  const safe = isSafeExternalUrl(url);
  if (!safe.safe) {
    throw new Error(`Unsafe provider URL blocked: ${safe.reason}`);
  }

  let lastErr: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const res = await fetch(url, {
        ...options,
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (res.status >= 500 && attempt < maxRetries) {
        const delay = 250 * Math.pow(2, attempt);
        await new Promise(r => setTimeout(r, delay));
        continue;
      }
      return res;
    } catch (err) {
      lastErr = err;
      if (attempt < maxRetries) {
        const delay = 250 * Math.pow(2, attempt);
        await new Promise(r => setTimeout(r, delay));
      }
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error('Provider request failed');
}

function getProviderHeaders(provider: DbSmsProvider, apiKey: string, apiSecret?: string): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };
  if (provider.protocol === 'rest_bearer') {
    headers.Authorization = `Bearer ${apiKey}`;
    if (apiSecret) headers['X-Api-Secret'] = apiSecret;
  } else if (provider.protocol === 'basic_auth') {
    const token = Buffer.from(`${apiKey}:${apiSecret || ''}`).toString('base64');
    headers.Authorization = `Basic ${token}`;
  } else if (provider.protocol === 'custom') {
    headers['X-API-Key'] = apiKey;
    if (apiSecret) headers['X-API-Secret'] = apiSecret;
  }
  return headers;
}

/**
 * Server-side SMS Provider Proxy
 * - All external provider calls stay strictly on the Node.js backend.
 * - API credentials are decrypted from encrypted server-side storage or process.env.
 * - Enforces SSRF guards, timeouts, exponential backoff retries, and failover.
 * - Never enables mock SMS responses in production.
 */
export class SmsProxyService {
  private async getActiveProvidersSorted(): Promise<DbSmsProvider[]> {
    const all = await listSmsProviders();
    return all
      .filter(p => p.status === 'active' && (!env.isProduction || !p.isSandbox))
      .sort((a, b) => a.priority - b.priority);
  }

  async purchaseNumber(
    countryCode: string,
    serviceId: string,
    numberType: 'activation' | 'rental'
  ): Promise<ProviderPurchaseResult> {
    const providers = await this.getActiveProvidersSorted();

    // Production: fail closed if no real provider is configured
    if (providers.length === 0) {
      if (env.isProduction) {
        await db.recordSecurityEvent({
          eventType: 'provider_failure',
          severity: 'high',
          userId: null,
          summary: 'No active SMS provider configured in production.',
        });
        return {
          success: false,
          error: 'SMS number provisioning is temporarily unavailable. No active carrier provider is configured.',
        };
      }
      // Strictly non-production test/dev placeholder line
      const digits = `${Math.floor(100 + Math.random() * 899)}-${Math.floor(1000 + Math.random() * 8999)}`;
      return {
        success: true,
        providerId: 'dev_test_pool',
        providerOrderId: `dev_${Date.now()}`,
        phoneNumber: `+1 (555) ${digits}`,
      };
    }

    for (const provider of providers) {
      try {
        const cred = await getProviderCredential(provider.id);
        if (!cred) continue;
        const apiKey = decryptSecret(cred.apiKeyEncrypted);
        const apiSecret = cred.apiSecretEncrypted ? decryptSecret(cred.apiSecretEncrypted) : undefined;

        const targetUrl =
          provider.protocol === 'query_token'
            ? `${provider.apiUrl}?action=getNumber&api_key=${encodeURIComponent(apiKey)}&country=${encodeURIComponent(countryCode)}&service=${encodeURIComponent(serviceId)}`
            : `${provider.apiUrl.replace(/\/+$/, '')}/numbers/buy`;

        const res = await fetchWithTimeoutAndRetry(
          targetUrl,
          {
            method: provider.protocol === 'query_token' ? 'GET' : 'POST',
            headers: getProviderHeaders(provider, apiKey, apiSecret),
            body:
              provider.protocol === 'query_token'
                ? undefined
                : JSON.stringify({ country: countryCode, service: serviceId, numberType }),
          },
          provider.timeoutMs || 8000,
          Math.min(provider.maxRetries ?? 2, 3)
        );

        if (!res.ok) {
          await db.recordSecurityEvent({
            eventType: 'provider_failure',
            severity: 'medium',
            userId: null,
            summary: `Provider "${provider.name}" returned HTTP ${res.status} on purchase.`,
          });
          continue; // Failover to next priority provider
        }

        const data = (await res.json()) as Record<string, unknown>;
        const phoneNumber = typeof data.phoneNumber === 'string' ? data.phoneNumber : typeof data.phone === 'string' ? data.phone : '';
        const providerOrderId = typeof data.orderId === 'string' ? data.orderId : typeof data.id === 'string' ? data.id : '';

        if (!phoneNumber || !providerOrderId) {
          await db.recordSecurityEvent({
            eventType: 'provider_failure',
            severity: 'medium',
            userId: null,
            summary: `Provider "${provider.name}" returned malformed purchase response.`,
          });
          continue;
        }

        return {
          success: true,
          providerId: provider.id,
          providerOrderId,
          phoneNumber,
        };
      } catch {
        // Never log credentials on failure
        await db.recordSecurityEvent({
          eventType: 'provider_failure',
          severity: 'medium',
          userId: null,
          summary: `Provider "${provider.name}" request failed during number purchase; attempting failover.`,
        });
      }
    }

    return {
      success: false,
      error: 'All upstream SMS providers failed to allocate a number. Please try again shortly.',
    };
  }

  async cancelOrder(providerId: string | undefined, providerOrderId: string | undefined): Promise<{ success: boolean }> {
    if (!providerId || !providerOrderId || providerId === 'dev_test_pool') {
      return { success: true };
    }
    const allProviders = await listSmsProviders();
    const provider = allProviders.find(p => p.id === providerId);
    const cred = await getProviderCredential(providerId);
    if (!provider || !cred) return { success: true };

    try {
      const apiKey = decryptSecret(cred.apiKeyEncrypted);
      const apiSecret = cred.apiSecretEncrypted ? decryptSecret(cred.apiSecretEncrypted) : undefined;
      await fetchWithTimeoutAndRetry(
        `${provider.apiUrl.replace(/\/+$/, '')}/orders/${encodeURIComponent(providerOrderId)}/cancel`,
        {
          method: 'POST',
          headers: getProviderHeaders(provider, apiKey, apiSecret),
        },
        provider.timeoutMs || 8000,
        1
      );
      return { success: true };
    } catch {
      await db.recordSecurityEvent({
        eventType: 'provider_failure',
        severity: 'low',
        userId: null,
        summary: `Provider cancel request failed for provider "${provider.name}".`,
      });
      return { success: false };
    }
  }
}

export const smsProxyService = new SmsProxyService();
