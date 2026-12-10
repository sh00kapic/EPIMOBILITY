import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { ProfileContent } from '../src/screens/ProfileScreen';
import LoginScreen from '../src/screens/LoginScreen';

const profile = { email: 'test@example.com', role: 'student', student_id: 's1' };

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0 }) }));

test('shows profile data, unavailable actions, and the empty state', async () => {
  let screen: ReactTestRenderer.ReactTestRenderer;
  await act(() => {
    screen = ReactTestRenderer.create(<ProfileContent profile={profile} />);
  });
  expect(screen!.root.findByProps({ children: profile.email })).toBeTruthy();
  expect(
    screen!.root.findByProps({ accessibilityLabel: 'Delete my account' }).props.accessibilityState
      .disabled,
  ).toBe(true);
  await act(() => {
    screen!.update(<ProfileContent profile={null} />);
  });
  expect(screen!.root.findByProps({ children: 'Your profile is not available yet.' })).toBeTruthy();
  await act(() => {
    screen!.unmount();
  });
});

test('validates credentials and passes the returned token to the session', async () => {
  const onLogin = jest.fn();
  const api = jest.spyOn(globalThis, 'fetch').mockResolvedValue({
    ok: true,
    json: async () => ({ token: 'test-token', role: 'student' }),
  } as Response);
  let screen: ReactTestRenderer.ReactTestRenderer;
  await act(() => {
    screen = ReactTestRenderer.create(<LoginScreen onLogin={onLogin} />);
  });
  const signIn = () => screen!.root.findByProps({ accessibilityLabel: 'Sign in' }).props.onPress();
  await act(async () => {
    await signIn();
  });
  expect(
    screen!.root.findByProps({ children: 'Enter an email and password to continue.' }),
  ).toBeTruthy();
  await act(() => {
    screen!.root.findByProps({ accessibilityLabel: 'Email' }).props.onChangeText('test@example.com');
    screen!.root.findByProps({ accessibilityLabel: 'Password' }).props.onChangeText('demo');
  });
  await act(async () => {
    await signIn();
  });
  expect(onLogin).toHaveBeenCalledWith('test-token');
  expect(api).toHaveBeenCalledWith(
    expect.stringMatching(/auth\/login$/),
    expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({ email: 'test@example.com', password: 'demo' }),
    }),
  );
  api.mockRestore();
  await act(() => {
    screen!.unmount();
  });
});
