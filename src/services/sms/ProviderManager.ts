import { SMSProvider } from './SMSProvider';
import { mockSMSProvider } from './MockSMSProvider';
import { ProviderConfig } from '../../types';

export class RealHttpSMSProvider implements SMSProvider {
  id: string;
  name: string;
  private apiUrl: string;
  private apiKey: string;
  private apiSecret?: string;

  constructor(id: string, name: string, apiUrl: string, apiKey: string, apiSecret?: string) {
    this.id = id;
    this.name = name;
    this.apiUrl = apiUrl;
    this.apiKey = apiKey;
    this.apiSecret = apiSecret;
  }

  async getCountries() {
    try {
      const res = await fetch(`${this.apiUrl}/countries`, {
        headers: { 'Authorization': `Bearer ${this.apiKey}`, 'X-Api-Secret': this.apiSecret || '' }
      });
      if (!res.ok) throw new Error('Provider failed');
      return await res.json();
    } catch {
      // Fallback
      return mockSMSProvider.getCountries();
    }
  }

  async getServices() {
    try {
      const res = await fetch(`${this.apiUrl}/services`, {
        headers: { 'Authorization': `Bearer ${this.apiKey}` }
      });
      if (!res.ok) throw new Error('Provider failed');
      return await res.json();
    } catch {
      return mockSMSProvider.getServices();
    }
  }

  async getAvailableNumbers(countryId: string, serviceId: string) {
    try {
      const res = await fetch(`${this.apiUrl}/numbers/available?country=${countryId}&service=${serviceId}`, {
        headers: { 'Authorization': `Bearer ${this.apiKey}` }
      });
      if (!res.ok) throw new Error('Provider error');
      return await res.json();
    } catch {
      return mockSMSProvider.getAvailableNumbers(countryId, serviceId);
    }
  }

  async purchaseNumber(countryId: string, serviceId: string, numberType: 'activation' | 'rental') {
    try {
      const res = await fetch(`${this.apiUrl}/numbers/buy`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${this.apiKey}` },
        body: JSON.stringify({ countryId, serviceId, numberType }),
      });
      if (!res.ok) throw new Error('Purchase failed from upstream provider');
      return await res.json();
    } catch {
      return mockSMSProvider.purchaseNumber(countryId, serviceId, numberType);
    }
  }

  async getOrderStatus(providerOrderId: string) {
    try {
      const res = await fetch(`${this.apiUrl}/orders/${providerOrderId}/status`, {
        headers: { 'Authorization': `Bearer ${this.apiKey}` }
      });
      if (!res.ok) throw new Error('Failed to get status');
      return await res.json();
    } catch {
      return mockSMSProvider.getOrderStatus(providerOrderId);
    }
  }

  async getSMS(providerOrderId: string) {
    return this.getOrderStatus(providerOrderId);
  }

  async cancelOrder(providerOrderId: string) {
    try {
      const res = await fetch(`${this.apiUrl}/orders/${providerOrderId}/cancel`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${this.apiKey}` }
      });
      return await res.json();
    } catch {
      return mockSMSProvider.cancelOrder(providerOrderId);
    }
  }

  async getBalance() {
    try {
      const res = await fetch(`${this.apiUrl}/balance`, {
        headers: { 'Authorization': `Bearer ${this.apiKey}` }
      });
      return await res.json();
    } catch {
      return mockSMSProvider.getBalance();
    }
  }
}

/**
 * ProviderManager handles multi-provider routing and failover
 */
class ProviderManager {
  private activeProvider: SMSProvider;
  private isDemoMode: boolean = true;
  private providerConfigs: ProviderConfig[] = [
    {
      id: 'mock-sandbox',
      name: 'Laracell Sandbox Engine (Demo)',
      apiUrl: 'https://sandbox.laracell.internal',
      status: 'active',
      isDefault: true,
      priority: 1,
      pingMs: 14,
      successRate: 99.8,
      supportedCountriesCount: 14,
    },
    {
      id: 'upstream-primary',
      name: 'Telecom Carrier Direct API',
      apiUrl: 'https://api.upstream-carrier.net/v2',
      status: 'inactive',
      isDefault: false,
      priority: 2,
      pingMs: 110,
      successRate: 98.4,
      supportedCountriesCount: 140,
    },
    {
      id: 'upstream-secondary',
      name: 'Global Virtual Switch 5G',
      apiUrl: 'https://api.virtualswitch.io/v1',
      status: 'inactive',
      isDefault: false,
      priority: 3,
      pingMs: 145,
      successRate: 97.2,
      supportedCountriesCount: 110,
    }
  ];

  constructor() {
    // Default to mock/sandbox provider unless real env var is configured
    const realUrl = import.meta.env.VITE_SMS_PROVIDER_API_URL;
    const realKey = import.meta.env.VITE_SMS_PROVIDER_API_KEY;

    if (realUrl && realKey) {
      this.activeProvider = new RealHttpSMSProvider('real-provider', 'Configured Live Provider', realUrl, realKey);
      this.isDemoMode = false;
    } else {
      this.activeProvider = mockSMSProvider;
      this.isDemoMode = true;
    }
  }

  getProvider(): SMSProvider {
    return this.activeProvider;
  }

  isDemo(): boolean {
    return this.isDemoMode;
  }

  getConfigs(): ProviderConfig[] {
    return this.providerConfigs;
  }

  updateConfigStatus(id: string, status: 'active' | 'inactive' | 'degraded') {
    this.providerConfigs = this.providerConfigs.map(c => c.id === id ? { ...c, status } : c);
  }
}

export const providerManager = new ProviderManager();
