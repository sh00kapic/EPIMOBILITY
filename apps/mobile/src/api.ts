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

async function sendApiRequest(
  path: string,
  token = '',
  method = 'GET',
  body?: object,
): Promise<Response> {
  const headers: Record<string, string> = {};
  if (token !== '') headers.Authorization = 'Bearer ' + token;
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
  return response;
}

export async function logInWithPassword(email: string, password: string): Promise<{ token: string }> {
  const response = await sendApiRequest('/auth/login', '', 'POST', { email, password });
  return response.json();
}

export async function revokeSessionToken(token: string) {
  // FastAPI returns an empty response after signing the user out.
  await sendApiRequest('/auth/logout', token, 'POST');
}

export async function fetchStudentProfile(token: string): Promise<StudentProfile> {
  const response = await sendApiRequest('/me', token);
  return response.json();
}

export async function fetchUniversities(token: string): Promise<University[]> {
  const response = await sendApiRequest('/universities', token);
  return response.json();
}

type WishlistResponse = { wishes: string[] };

export async function fetchWishlist(token: string): Promise<WishlistResponse> {
  const response = await sendApiRequest('/me/wishes', token);
  return response.json();
}

export async function submitWishlist(token: string, wishes: string[]): Promise<WishlistResponse> {
  const response = await sendApiRequest('/me/wishes', token, 'PUT', { wishes });
  return response.json();
}

export async function fetchPublishedResult(token: string): Promise<MobilityResult | null> {
  try {
    const response = await sendApiRequest('/me/result', token);
    return await response.json();
  } catch (error) {
    // This endpoint returns 404 until results are published.
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}
