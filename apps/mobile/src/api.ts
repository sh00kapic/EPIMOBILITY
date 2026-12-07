import { Platform } from 'react-native';

export const API_URL =
  Platform.OS === 'android' ? 'http://10.0.2.2:8000/api' : 'http://localhost:8000/api';

export type StudentProfile = { email: string; role: string; student_id: string | null };
export type University = { id: string; name: string; continent: string };
export type MobilityResult = {
  university_id: string | null;
  rank: number | null;
  explanation: {
    university: string;
    rank: number;
    status: string;
    score: number;
    cutoff?: number | null;
    failed?: { key: string; value: unknown; op: string; threshold: unknown }[];
  }[];
};

const messages: Record<number, string> = {
  401: 'Sign in again or check your credentials.',
  403: 'Your account does not have access.',
  404: 'The requested information was not found.',
  409: 'Wishes are closed because results are published.',
  422: 'The information submitted is invalid.',
  429: 'Too many requests. Please try again later.',
};

export class ApiError extends Error {
  constructor(public status: number) {
    super(messages[status] ?? 'The API is unavailable. Please try again.');
  }
}

export function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'Something went wrong.';
}

export async function request<T>(path: string, token = '', method = 'GET', body?: object): Promise<T> {
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body) headers['Content-Type'] = 'application/json';
  let response;
  try {
    response = await fetch(API_URL + path, {
      method,
      headers,
      credentials: 'omit',
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error('Cannot reach the API. Check your connection and try again.');
  }
  if (!response.ok) throw new ApiError(response.status);
  if (response.status === 204) return undefined as T;
  return response.json();
}

export async function getResult(token: string) {
  try {
    return await request<MobilityResult>('/me/result', token);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}
