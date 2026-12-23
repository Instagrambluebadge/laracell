/**
 * Analytics abstraction for Laracell.
 * Compatible with Google Analytics 4 (gtag.js) and custom telemetry.
 */

declare global {
  interface Window {
    gtag?: (...args: any[]) => void;
    dataLayer?: any[];
  }
}

export const analytics = {
  pageView(path: string, title?: string) {
    if (typeof window !== 'undefined' && window.gtag) {
      window.gtag('event', 'page_view', {
        page_path: path,
        page_title: title || document.title,
      });
    }
  },

  trackOrder(orderId: string, serviceName: string, countryName: string, price: number) {
    if (typeof window !== 'undefined' && window.gtag) {
      window.gtag('event', 'purchase', {
        transaction_id: orderId,
        value: price,
        currency: 'USD',
        items: [{ item_name: serviceName, item_category: countryName, price }],
      });
    }
  },

  trackDeposit(depositId: string, amount: number, paymentMethod: string) {
    if (typeof window !== 'undefined' && window.gtag) {
      window.gtag('event', 'deposit_initiated', {
        deposit_id: depositId,
        value: amount,
        payment_method: paymentMethod,
      });
    }
  },
};
