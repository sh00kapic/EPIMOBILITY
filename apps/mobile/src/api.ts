import { Platform } from 'react-native';

// The Android emulator reaches the development computer at 10.0.2.2. The iOS simulator uses localhost.
export const API_URL =
  Platform.OS === 'android' ? 'http://10.0.2.2:8000/api' : 'http://localhost:8000/api';

// These fields use the same names as the JSON returned by FastAPI.
export type StudentProfile = { email: string; role: string; student_id: string | null };
export type University = { id: string; name: string; continent: string };
// A published result can include per-wish explanations even when the student has no assignment.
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

// Use the HTTP status code to choose a message the screen can show to the student.
const errorMessagesByStatus: Record<number, string> = {
  401: 'Sign in again or check your credentials.',
  403: 'Your account does not have access.',
  404: 'The requested information was not found.',
  409: 'Wishes are closed because results are published.',
  422: 'The information submitted is invalid.',
  429: 'Too many requests. Please try again later.',
};

// Keep the status code with the message so a screen can react to an expired session or a closed wishlist.
export class ApiError extends Error {
  constructor(public status: number) {
    super(errorMessagesByStatus[status] ?? 'The API is unavailable. Please try again.');
  }
}

// Turn a caught error into text that is safe to render in a screen alert.
export function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'Something went wrong.';
}

// Send a request with native fetch and check its HTTP status before the caller reads the response.
async function sendApiRequest(
  path: string,
  token = '',
  method = 'GET',
  requestBody?: object,
): Promise<Response> {
  // Authenticated requests carry the token. Requests with a body also tell FastAPI to expect JSON.
  const headers: Record<string, string> = {};
  if (token !== '') headers.Authorization = 'Bearer ' + token;
  if (requestBody) headers['Content-Type'] = 'application/json';
  let response;
  try {
    response = await fetch(API_URL + path, {
      method,
      headers,
      credentials: 'omit',
      body: JSON.stringify(requestBody),
    });
  } catch {
    throw new Error('Cannot reach the API. Check your connection and try again.');
  }
  if (!response.ok) throw new ApiError(response.status);
  return response;
}

// Exchange the login form’s credentials for the token used by the student screens.
export async function logInWithPassword(email: string, password: string): Promise<{ token: string }> {
  const response = await sendApiRequest('/auth/login', '', 'POST', { email, password });
  return response.json();
}

// End the session on the server. A successful logout has an empty response body.
export async function revokeSessionToken(token: string) {
  await sendApiRequest('/auth/logout', token, 'POST');
}

// Read the account associated with this token.
export async function fetchStudentProfile(token: string): Promise<StudentProfile> {
  const response = await sendApiRequest('/me', token);
  return response.json();
}

// Load the catalogue used for searching universities and looking up their names.
export async function fetchUniversities(token: string): Promise<University[]> {
  const response = await sendApiRequest('/universities', token);
  return response.json();
}

// FastAPI returns university IDs in preference order, with the first choice at index zero.
type WishlistResponse = { wishes: string[] };

// Load the saved order that the student can edit as a draft.
export async function fetchWishlist(token: string): Promise<WishlistResponse> {
  const response = await sendApiRequest('/me/wishes', token);
  return response.json();
}

// Replace the saved wishlist with the five IDs in the order chosen by the student.
export async function submitWishlist(token: string, rankedUniversityIds: string[]): Promise<WishlistResponse> {
  const response = await sendApiRequest('/me/wishes', token, 'PUT', { wishes: rankedUniversityIds });
  return response.json();
}

// Read the student’s allocation, or return null if results have yet to be published.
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
