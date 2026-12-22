import { ApiError, fetchPublishedResult, fetchStudentProfile } from '../src/api';

afterEach(() => jest.restoreAllMocks());

test.each([401, 403, 404, 409, 422, 429])('reports HTTP %i with a readable message', async status => {
  jest.spyOn(globalThis, 'fetch').mockResolvedValue({ ok: false, status } as Response);
  await expect(fetchStudentProfile('token')).rejects.toMatchObject({
    status,
    message: expect.any(String),
  });
});

test('only a result 404 means no publication', async () => {
  const api = jest.spyOn(globalThis, 'fetch');
  api.mockResolvedValueOnce({ status: 404 } as Response);
  await expect(fetchPublishedResult('token')).resolves.toBeNull();
  api.mockResolvedValueOnce({ status: 403 } as Response);
  await expect(fetchPublishedResult('token')).rejects.toBeInstanceOf(ApiError);
});

test('a connection failure remains distinct from an empty result', async () => {
  jest.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Network request failed'));
  await expect(fetchPublishedResult('token')).rejects.toThrow('Check your connection');
});
