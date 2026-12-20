import { isAxiosError } from 'axios';
import api from '../../config/api';

export interface AdminPyqCategory {
  id: string;
  name: string;
  iconImage: string | null;
  displayOrder: number;
  isActive: boolean;
  paperCount: number;
  createdAt: string;
}

export interface PyqCategoryPayload {
  name: string;
  iconImage?: string | null;
  displayOrder?: number;
  isActive?: boolean;
}

const authHeaders = (token: string) => ({ headers: { Authorization: `Bearer ${token}` } });

const extractErrorMessage = (error: unknown, fallback: string): string => {
  if (isAxiosError(error) && typeof error.response?.data?.message === 'string') {
    return error.response.data.message;
  }
  return fallback;
};

export const getPyqCategories = async (token: string): Promise<AdminPyqCategory[]> => {
  try {
    const response = await api.get<AdminPyqCategory[]>('/admin/pyq-categories', authHeaders(token));
    return response.data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, 'Failed to load PYQ categories.'));
  }
};

export const createPyqCategory = async (
  token: string,
  payload: PyqCategoryPayload
): Promise<AdminPyqCategory> => {
  try {
    const response = await api.post<AdminPyqCategory>(
      '/admin/pyq-categories',
      payload,
      authHeaders(token)
    );
    return response.data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, 'Failed to save PYQ category.'));
  }
};

export const updatePyqCategory = async (
  token: string,
  id: string,
  payload: Partial<PyqCategoryPayload>
): Promise<AdminPyqCategory> => {
  try {
    const response = await api.put<AdminPyqCategory>(
      `/admin/pyq-categories/${id}`,
      payload,
      authHeaders(token)
    );
    return response.data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, 'Failed to update PYQ category.'));
  }
};

export const deletePyqCategory = async (token: string, id: string): Promise<void> => {
  try {
    await api.delete(`/admin/pyq-categories/${id}`, authHeaders(token));
  } catch (error) {
    throw new Error(extractErrorMessage(error, 'Failed to delete PYQ category.'));
  }
};
