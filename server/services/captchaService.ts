import { env } from '../config/env.ts';
import { SecuritySettings } from '../config/constants.ts';

/**
 * Verifies CAPTCHA token (Cloudflare Turnstile or hCaptcha) when enabled in admin settings
 * and server CAPTCHA_SECRET_KEY is configured.
 */
export async function verifyCaptchaToken(
  token: string | undefined,
  remoteIp: string,
  settings: SecuritySettings
): Promise<{ valid: boolean; reason?: string }> {
  if (!settings.captchaEnabled || settings.captchaProvider === 'none') {
    return { valid: true };
  }
  if (!env.captchaSecretKey) {
    // Do not break production login/reset if provider secret is not yet supplied,
    // unless in explicit test mode where missing token should fail.
    if (env.isTest) {
      return token ? { valid: true } : { valid: false, reason: 'CAPTCHA verification required.' };
    }
    return { valid: true };
  }
  if (!token) {
    return { valid: false, reason: 'Please complete the CAPTCHA verification challenge.' };
  }

  const endpoint =
    settings.captchaProvider === 'hcaptcha'
      ? 'https://hcaptcha.com/siteverify'
      : 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

  try {
    const body = new URLSearchParams({
      secret: env.captchaSecretKey,
      response: token,
      remoteip: remoteIp,
    });
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
      signal: AbortSignal.timeout(5000),
    });
    const data = (await res.json()) as { success?: boolean };
    return data.success ? { valid: true } : { valid: false, reason: 'CAPTCHA verification failed.' };
  } catch {
    return { valid: false, reason: 'CAPTCHA verification service unreachable.' };
  }
}
