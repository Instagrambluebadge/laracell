import { DepositRequest, PaymentMethodType, TransactionStatus } from '../../types';
import { fimipayService, FimiPayPaymentResponse } from './FimiPayService';

export interface PaymentGatewayResponse {
  success: boolean;
  depositId: string;
  referenceNumber: string;
  status: TransactionStatus;
  checkoutUrl?: string;
  gatewayProvider?: string;
  paymentInstructions?: {
    accountNumber?: string;
    accountName?: string;
    tillOrPaybill?: string;
    cryptoAddress?: string;
    network?: string;
    networkName?: string;
    qrData?: string;
    promptMessage?: string;
  };
  message: string;
}

export interface PaymentGatewayProvider {
  name: string;
  supportedMethods: PaymentMethodType[];
  initiateDeposit(req: Omit<DepositRequest, 'id' | 'createdAt' | 'status' | 'referenceNumber'>): Promise<PaymentGatewayResponse>;
  checkPaymentStatus(referenceNumber: string): Promise<TransactionStatus>;
}

/**
 * Standard Payment Gateway Implementation for Laracell with native FimiPay Gateway routing
 * Enforces real-world lifecycle: All newly initiated payments start in 'pending' status.
 * Payments require either webhook verification from an upstream provider or admin approval.
 */
export class LaracellPaymentService {
  private activeGatewayName: string = 'FimiPay African & Global Gateway';

  async initiateDeposit(
    userId: string,
    userEmail: string,
    amount: number,
    currency: string,
    method: PaymentMethodType,
    channel: string,
    phoneOrAccount?: string,
    useFimiPay: boolean = true
  ): Promise<PaymentGatewayResponse> {
    const isFimipayChannel = useFimiPay || channel.toLowerCase().includes('fimi') || method === 'mobile_money';
    const ref = isFimipayChannel
      ? `FIMI-${Date.now().toString(36).toUpperCase()}-${Math.floor(Math.random() * 8999 + 1000)}`
      : `LRC-PAY-${Date.now().toString(36).toUpperCase()}-${Math.floor(Math.random() * 8999 + 1000)}`;
    const depositId = `dep_${Date.now()}`;

    if (isFimipayChannel) {
      const fimiRes = await fimipayService.createPaymentSession({
        amount,
        currency,
        customerEmail: userEmail,
        customerName: userEmail.split('@')[0],
        customerPhone: phoneOrAccount,
        paymentMethod: method,
        carrier: channel,
        reference: ref,
      });

      return {
        success: true,
        depositId,
        referenceNumber: ref,
        status: 'pending',
        checkoutUrl: fimiRes.checkoutUrl,
        gatewayProvider: 'FimiPay',
        paymentInstructions: {
          accountNumber: fimiRes.instructions.accountNumber || ref,
          accountName: fimiRes.instructions.accountName || 'LARACELL via FimiPay',
          tillOrPaybill: fimiRes.instructions.paybillOrTill || '542910',
          networkName: fimiRes.instructions.networkName,
          promptMessage: fimiRes.instructions.promptMessage,
        },
        message: fimiRes.message,
      };
    }

    // Fallback direct instructions based on method
    let instructions: PaymentGatewayResponse['paymentInstructions'] = {};

    if (method === 'crypto') {
      instructions = {
        cryptoAddress: 'TXs5a9eX7vB3mYqLw1kZ4pE6rT8nF2cD1a',
        network: 'Tron (TRC-20)',
        qrData: 'tron:TXs5a9eX7vB3mYqLw1kZ4pE6rT8nF2cD1a',
      };
    } else if (method === 'bank') {
      instructions = {
        accountName: 'LARACELL GLOBAL SERVICES INC',
        accountNumber: '9840 2311 0048 2911',
      };
    }

    // Always starts as 'pending' - never automatically completed on client
    return {
      success: true,
      depositId,
      referenceNumber: ref,
      status: 'pending',
      checkoutUrl: undefined,
      gatewayProvider: 'Laracell Unified Router',
      paymentInstructions: instructions,
      message: `Deposit request initiated (${channel}). Payment reference generated. Awaiting confirmation.`
    };
  }

  getGatewayName(): string {
    return this.activeGatewayName;
  }
}

export const paymentService = new LaracellPaymentService();
export { fimipayService };

