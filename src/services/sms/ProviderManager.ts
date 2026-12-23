import { ProviderConfig } from '../../types';

/**
 * Frontend SMS Provider Reference
 * IMPORTANT: All external SMS provider calls and API keys are strictly handled
 * by the Node.js backend (/api/v1/orders/* and /api/v1/admin/providers/*).
 * No provider secrets or direct upstream fetches are allowed in browser code.
 */
class ProviderManager {
  private providerConfigs: ProviderConfig[] = [];

  getConfigs(): ProviderConfig[] {
    return this.providerConfigs;
  }

  setConfigs(configs: ProviderConfig[]) {
    this.providerConfigs = configs;
  }

  isDemo(): boolean {
    return false;
  }
}

export const providerManager = new ProviderManager();
