import { isAxiosError } from 'axios';
import api from '../config/api';

export interface SubscriptionPlanInfo {
  title: string;
  subtitle: string;
  price: number;
  originalPrice: number;
  durationDays: number;
  features: string[];
  isActive: boolean;
}

export interface CurrentSubscription {
  id: string;
  plan: string;
  amountPaid: number;
  startAt: string;
  expiresAt: string;
  daysLeft: number;
  expiringSoon: boolean;
}

export interface SubscriptionHistoryItem {
  id: string;
  plan: string;
  amountPaid: number;
  startAt: string;
  expiresAt: string;
  status: 'active' | 'expired';
}

export interface MySubscription {
  active: boolean;
  plan: SubscriptionPlanInfo;
  current: CurrentSubscription | null;
  history: SubscriptionHistoryItem[];
}

export interface SubscriptionOrderResponse {
  orderId: string;
  amount: number;
  currency: string;
  keyId: string;
  title: string;
}

export interface SubscriptionVerifyPayload {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

// ─── Admin ─────────────────────────────────────────────────────────────────
export interface AdminSubscriber {
  id: string;
  userId: string;
  name: string;
  email: string;
  mobile: string;
  plan: string;
  amountPaid: number;
  startAt: string;
  expiresAt: string;
  daysLeft: number;
  status: 'active' | 'expired';
  isLatestForUser: boolean;
}

export interface AdminSubscriptionReport {
  plan: SubscriptionPlanInfo;
  stats: {
    activeCount: number;
    expiredCount: number;
    totalSubscriptions: number;
    totalRevenue: number;
  };
  subscribers: AdminSubscriber[];
}

const authHeaders = (token: string) => ({ headers: { Authorization: `Bearer ${token}` } });

const extractError = (err: unknown, fallback: string): string => {
  if (isAxiosError(err) && typeof err.response?.data?.message === 'string') {
    return err.response.data.message;
  }
  if (err instanceof Error) return err.message;
  return fallback;
};

export const getSubscriptionPlan = async (token: string): Promise<SubscriptionPlanInfo> => {
  const res = await api.get('/subscriptions/plan', authHeaders(token));
  return res.data;
};

export const getMySubscription = async (token: string): Promise<MySubscription> => {
  const res = await api.get('/subscriptions/me', authHeaders(token));
  return res.data;
};

export const createSubscriptionOrder = async (
  token: string
): Promise<SubscriptionOrderResponse> => {
  try {
    const res = await api.post('/subscriptions/create-order', {}, authHeaders(token));
    return res.data;
  } catch (err) {
    throw new Error(extractError(err, 'Failed to start subscription payment.'));
  }
};

export const verifySubscriptionPayment = async (
  token: string,
  payload: SubscriptionVerifyPayload
): Promise<{ success: boolean; message: string; current?: CurrentSubscription }> => {
  try {
    const res = await api.post('/subscriptions/verify-payment', payload, authHeaders(token));
    return res.data;
  } catch (err) {
    throw new Error(extractError(err, 'Subscription verification failed.'));
  }
};

export const getAdminSubscriptionPlan = async (token: string): Promise<SubscriptionPlanInfo> => {
  const res = await api.get('/subscriptions/admin/plan', authHeaders(token));
  return res.data;
};

export const updateAdminSubscriptionPlan = async (
  token: string,
  payload: Partial<Omit<SubscriptionPlanInfo, 'isActive'>> & { isActive?: boolean }
): Promise<SubscriptionPlanInfo> => {
  try {
    const res = await api.put('/subscriptions/admin/plan', payload, authHeaders(token));
    return res.data;
  } catch (err) {
    throw new Error(extractError(err, 'Failed to update plan.'));
  }
};

export const getAdminSubscriptionReport = async (
  token: string
): Promise<AdminSubscriptionReport> => {
  try {
    const res = await api.get('/subscriptions/admin/report', authHeaders(token));
    return res.data;
  } catch (err) {
    throw new Error(extractError(err, 'Failed to load subscription report.'));
  }
};
