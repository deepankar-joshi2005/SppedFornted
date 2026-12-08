import { isAxiosError } from 'axios';
import api from '../../config/api';

export interface AdminStudentListItem {
  id: string;
  name: string;
  email: string;
  mobile: string;
  city: string;
  state: string;
  isCoachingStudent: boolean;
  joinedAt: string;
  attemptCount: number;
  avgScore: number;
  purchasesCount?: number;
  totalSpent?: number;
}

export interface AdminSectionBreakdown {
  name: string;
  correct: number;
  total: number;
  timeSpentSeconds: number;
}

export interface AdminStudentAttempt {
  attemptId: string;
  title: string;
  status: 'in-progress' | 'completed';
  score: number | null;
  scorePercent: number | null;
  timeTakenSeconds: number | null;
  submittedAt: string | null;
  sectionBreakdown: AdminSectionBreakdown[];
}

export interface AdminStudentWeakArea {
  name: string;
  accuracy: number;
  correct: number;
  total: number;
}

export interface AdminStudentPurchasedSeries {
  purchaseId: string;
  seriesId: string;
  title: string;
  amountPaid: number;
  purchasedAt: string;
}

export interface AdminStudentDetail {
  id: string;
  name: string;
  email: string;
  mobile: string;
  city: string;
  state: string;
  isCoachingStudent: boolean;
  joinedAt: string;
  stats: {
    attemptCount: number;
    avgScore: number;
    avgAccuracy: number;
    purchasesCount?: number;
    totalSpent?: number;
  };
  purchasedSeries?: AdminStudentPurchasedSeries[];
  weakAreas: AdminStudentWeakArea[];
  attempts: AdminStudentAttempt[];
}

export interface AdminAttemptSolutionQuestion {
  index: number;
  total: number;
  id: string;
  subject: string;
  text: string;
  textHindi: string | null;
  image: string | null;
  options: string[];
  optionsHindi: string[] | null;
  optionImages: (string | null)[] | null;
  correctOptionIndex: number;
  explanation: string;
  explanationHindi: string | null;
  explanationImage: string | null;
  selectedOption: number | null;
  markedForReview: boolean;
  isCorrect: boolean | null;
}

export interface AdminAttemptSubjectSection {
  name: string;
  startNo: number;
  endNo: number;
}

export interface AdminAttemptReview {
  student: { id: string; name: string };
  testTitle: string;
  status: 'in-progress' | 'completed';
  submittedAt: string | null;
  timeTakenSeconds: number | null;
  scorePercent: number | null;
  score: number | null;
  subjectSections: AdminAttemptSubjectSection[];
  summary: {
    totalQuestions: number;
    correctCount: number;
    wrongCount: number;
    skippedCount: number;
  };
  questions: AdminAttemptSolutionQuestion[];
}

const authHeaders = (token: string) => ({ headers: { Authorization: `Bearer ${token}` } });

const extractErrorMessage = (error: unknown, fallback: string): string => {
  if (isAxiosError(error) && typeof error.response?.data?.message === 'string') {
    return error.response.data.message;
  }
  return fallback;
};

export const listStudents = async (
  token: string,
  search?: string
): Promise<AdminStudentListItem[]> => {
  try {
    const response = await api.get<AdminStudentListItem[]>('/admin/students', {
      ...authHeaders(token),
      params: search ? { search } : undefined,
    });
    return response.data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, 'Failed to load students.'));
  }
};

export const getStudentDetail = async (
  token: string,
  studentId: string
): Promise<AdminStudentDetail> => {
  try {
    const response = await api.get<AdminStudentDetail>(
      `/admin/students/${studentId}`,
      authHeaders(token)
    );
    return response.data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, 'Failed to load student.'));
  }
};

export const getAttemptReview = async (
  token: string,
  studentId: string,
  attemptId: string
): Promise<AdminAttemptReview> => {
  try {
    const response = await api.get<AdminAttemptReview>(
      `/admin/students/${studentId}/attempts/${attemptId}/solutions`,
      authHeaders(token)
    );
    return response.data;
  } catch (error) {
    throw new Error(extractErrorMessage(error, 'Failed to load attempt answers.'));
  }
};

export const setCoachingTag = async (
  token: string,
  studentId: string,
  isCoachingStudent: boolean
): Promise<void> => {
  try {
    await api.patch(
      `/admin/students/${studentId}/coaching-tag`,
      { isCoachingStudent },
      authHeaders(token)
    );
  } catch (error) {
    throw new Error(extractErrorMessage(error, 'Failed to update student tag.'));
  }
};

export const deleteStudent = async (token: string, studentId: string): Promise<void> => {
  try {
    await api.delete(`/admin/students/${studentId}`, authHeaders(token));
  } catch (error) {
    throw new Error(extractErrorMessage(error, 'Failed to delete student.'));
  }
};
