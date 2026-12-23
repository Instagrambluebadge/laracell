import { Country, ServiceItem } from '../../types';

export interface ProviderAvailableNumber {
  countryId: string;
  serviceId: string;
  count: number;
  providerCost: number;
}

export interface PurchaseNumberResult {
  success: boolean;
  providerOrderId: string;
  phoneNumber: string;
  countryCode: string;
  dialCode: string;
  expiresInSeconds: number;
  error?: string;
}

export interface SMSCheckResult {
  status: 'waiting' | 'received' | 'expired' | 'cancelled';
  smsCode?: string;
  fullMessage?: string;
  sender?: string;
  receivedAt?: string;
}

export interface SMSProvider {
  id: string;
  name: string;
  getCountries(): Promise<Country[]>;
  getServices(): Promise<ServiceItem[]>;
  getAvailableNumbers(countryId: string, serviceId: string): Promise<ProviderAvailableNumber>;
  purchaseNumber(countryId: string, serviceId: string, numberType: 'activation' | 'rental'): Promise<PurchaseNumberResult>;
  getOrderStatus(providerOrderId: string): Promise<SMSCheckResult>;
  getSMS(providerOrderId: string): Promise<SMSCheckResult>;
  cancelOrder(providerOrderId: string): Promise<{ success: boolean; error?: string }>;
  getBalance(): Promise<{ balance: number; currency: string }>;
}
