import { isAxiosError } from 'axios';
import api from '../config/api';

export interface QrPayment {
  id: string;
  status: 'pending' | 'paid' | 'expired';
  secondsLeft: number;
  imageUrl: string;
  amount: number;
}

const authHeaders = (token: string) => ({ headers: { Authorization: `Bearer ${token}` } });

/** Gets the payment QR for an order made by any of the create-order APIs. */
export const createQrPayment = async (token: string, orderId: string): Promise<QrPayment> => {
  try {
    // Razorpay draws the QR while we wait, so allow longer than usual.
    const res = await api.post(
      '/qr-payments/create',
      { orderId },
      { ...authHeaders(token), timeout: 25000 }
    );
    return res.data;
  } catch (err) {
    const message = isAxiosError(err) ? err.response?.data?.message : null;
    throw new Error(
      typeof message === 'string'
        ? message
        : 'Could not create the QR code. Please check your internet and try again.'
    );
  }
};

export const getQrPaymentStatus = async (token: string, id: string): Promise<QrPayment> => {
  const res = await api.get(`/qr-payments/${id}/status`, authHeaders(token));
  return res.data;
};
