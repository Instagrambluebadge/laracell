import { Country, ServiceItem } from '../../types';
import { SMSProvider, ProviderAvailableNumber, PurchaseNumberResult, SMSCheckResult } from './SMSProvider';
import { INITIAL_COUNTRIES, INITIAL_SERVICES } from './catalogData';

/**
 * MockSMSProvider implements SMSProvider for development and demo mode.
 * In accordance with product rules, numbers in demo mode are explicitly tagged
 * as DEMO test numbers to prevent any deception while providing a 100% complete
 * realistic testing experience.
 */
export class MockSMSProvider implements SMSProvider {
  id = 'mock-provider';
  name = 'Laracell Sandbox / Mock SMS Engine';

  // In-memory store for orders created through this mock provider
  private activeSimulations = new Map<string, {
    number: string;
    serviceName: string;
    countryCode: string;
    createdAt: number;
    code: string;
    delivered: boolean;
  }>();

  async getCountries(): Promise<Country[]> {
    return INITIAL_COUNTRIES;
  }

  async getServices(): Promise<ServiceItem[]> {
    return INITIAL_SERVICES;
  }

  async getAvailableNumbers(countryId: string, serviceId: string): Promise<ProviderAvailableNumber> {
    const country = INITIAL_COUNTRIES.find(c => c.id === countryId) || INITIAL_COUNTRIES[0];
    const service = INITIAL_SERVICES.find(s => s.id === serviceId) || INITIAL_SERVICES[0];
    const cost = Number(((country.basePrice + service.basePrice) / 2).toFixed(2));
    
    return {
      countryId,
      serviceId,
      count: Math.floor(Math.random() * 500) + 120,
      providerCost: cost,
    };
  }

  async purchaseNumber(
    countryId: string,
    serviceId: string,
    _numberType: 'activation' | 'rental'
  ): Promise<PurchaseNumberResult> {
    const country = INITIAL_COUNTRIES.find(c => c.id === countryId) || INITIAL_COUNTRIES[0];
    const service = INITIAL_SERVICES.find(s => s.id === serviceId) || INITIAL_SERVICES[0];

    const providerOrderId = `DEMO-ORD-${Date.now().toString(36).toUpperCase()}-${Math.floor(Math.random() * 8999 + 1000)}`;
    
    // Explicit demo number pattern
    const randomSuffix = Math.floor(Math.random() * 8999 + 1000);
    const demoNumber = `${country.dialCode} 555-01${randomSuffix} (DEMO)`;
    const randomOtp = Math.floor(Math.random() * 899999 + 100000).toString();

    this.activeSimulations.set(providerOrderId, {
      number: demoNumber,
      serviceName: service.name,
      countryCode: country.code,
      createdAt: Date.now(),
      code: randomOtp,
      delivered: false,
    });

    return {
      success: true,
      providerOrderId,
      phoneNumber: demoNumber,
      countryCode: country.code,
      dialCode: country.dialCode,
      expiresInSeconds: 1200, // 20 minutes
    };
  }

  async getOrderStatus(providerOrderId: string): Promise<SMSCheckResult> {
    const sim = this.activeSimulations.get(providerOrderId);
    if (!sim) {
      return { status: 'waiting' };
    }

    const elapsed = Date.now() - sim.createdAt;
    // Auto-deliver SMS after 8 seconds in demo mode, or if manually triggered
    if (elapsed > 8000 || sim.delivered) {
      sim.delivered = true;
      return {
        status: 'received',
        smsCode: sim.code,
        sender: sim.serviceName.split(' ')[0].toUpperCase(),
        fullMessage: `Your ${sim.serviceName} verification code is ${sim.code}. Valid for 10 minutes. Do not share this code with anyone. (Laracell Sandbox)`,
        receivedAt: new Date().toISOString(),
      };
    }

    if (elapsed > 1200 * 1000) {
      return { status: 'expired' };
    }

    return { status: 'waiting' };
  }

  async getSMS(providerOrderId: string): Promise<SMSCheckResult> {
    return this.getOrderStatus(providerOrderId);
  }

  /**
   * Helper method for demo UI: instantly trigger SMS delivery
   */
  forceDeliverSMS(providerOrderId: string): boolean {
    const sim = this.activeSimulations.get(providerOrderId);
    if (sim) {
      sim.delivered = true;
      return true;
    }
    return false;
  }

  async cancelOrder(providerOrderId: string): Promise<{ success: boolean; error?: string }> {
    const sim = this.activeSimulations.get(providerOrderId);
    if (!sim) {
      return { success: false, error: 'Order not found' };
    }
    if (sim.delivered) {
      return { success: false, error: 'Cannot cancel an order where SMS has already been received' };
    }
    this.activeSimulations.delete(providerOrderId);
    return { success: true };
  }

  async getBalance(): Promise<{ balance: number; currency: string }> {
    return {
      balance: 1482.50,
      currency: 'USD',
    };
  }
}

export const mockSMSProvider = new MockSMSProvider();
