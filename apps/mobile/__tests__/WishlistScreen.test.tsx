import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { AccessibilityInfo, LayoutAnimation } from 'react-native';
import WishlistScreen from '../src/screens/WishlistScreen';
import ExploreScreen from '../src/screens/ExploreScreen';
import ProfileScreen from '../src/screens/ProfileScreen';
import { StudentSession } from '../src/StudentSession';

const mockNavigation = { navigate: jest.fn(), setOptions: jest.fn() };
jest.mock('@react-navigation/native', () => ({ useNavigation: () => mockNavigation }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0 }),
  SafeAreaView: 'SafeAreaView',
}));

const ids = ['a', 'b', 'c', 'd', 'e'];
let published = false;
let saveStatus = 200;
let screen: ReactTestRenderer.ReactTestRenderer;
const endSession = jest.fn();

function response(status: number, body?: unknown) {
  return { ok: status < 400, status, json: async () => body } as Response;
}

beforeEach(async () => {
  published = false;
  saveStatus = 200;
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
  jest.spyOn(globalThis, 'fetch').mockImplementation(async (url, options) => {
    expect(options?.headers).toEqual(expect.objectContaining({ Authorization: 'Bearer session' }));
    switch (String(url).split('/api')[1]) {
      case '/universities':
        return response(
          200,
          ids.map(id => ({ id, name: id.toUpperCase(), continent: 'Asia' })),
        );
      case '/me':
        return response(200, { email: 'student@example.test', role: 'student', student_id: 's' });
      case '/me/result':
        return published
          ? response(200, { university_id: null, rank: null, explanation: [] })
          : response(404);
      case '/me/wishes':
        if (options?.method === 'PUT') return response(saveStatus, JSON.parse(String(options.body)));
        return response(200, { wishes: ids.slice(0, 4) });
      case '/auth/logout':
        return response(204);
      default:
        throw new Error('Unexpected request');
    }
  });
  await act(async () => {
    screen = ReactTestRenderer.create(
      <StudentSession token="session" endSession={endSession} tab="Wishlist">
        <WishlistScreen />
        <ExploreScreen />
        <ProfileScreen />
      </StudentSession>,
    );
  });
});

afterEach(async () => {
  await act(() => screen.unmount());
  jest.restoreAllMocks();
  jest.clearAllMocks();
});

function button(label: string) {
  return screen.root.findByProps({ accessibilityLabel: label });
}

async function press(label: string) {
  await act(async () => {
    await button(label).props.onPress();
  });
}

async function completeList() {
  await press('List');
  await press('Add E');
}

test('removes, adds and saves five distinct IDs in displayed order', async () => {
  const animate = jest.spyOn(LayoutAnimation, 'configureNext');
  expect(button('Save five wishes').props.disabled).toBe(true);
  await press('Save five wishes');
  expect(fetch).not.toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ method: 'PUT' }));
  await press('List');
  expect(button('Add A').props.disabled).toBe(true);
  await press('Add A');
  expect(button('Save five wishes').props.disabled).toBe(true);
  await press('Move A down');
  expect(animate).toHaveBeenCalled();
  await press('Remove C');
  await completeList();
  await press('Add C');
  expect(button('Add A').props.disabled).toBe(true);
  await press('Save five wishes');
  expect(fetch).toHaveBeenCalledWith(
    expect.stringMatching(/me\/wishes$/),
    expect.objectContaining({
      method: 'PUT',
      body: JSON.stringify({ wishes: ['b', 'a', 'd', 'e', 'c'] }),
    }),
  );
});

test('a concurrent publication restores saved wishes and locks editing', async () => {
  await completeList();
  published = true;
  saveStatus = 409;
  await press('Save five wishes');
  expect(button('Remove A').props.disabled).toBe(true);
  expect(button('Move A down').props.disabled).toBe(true);
  expect(button('Add E').props.disabled).toBe(true);
  expect(screen.root.findAllByProps({ accessibilityLabel: 'Remove E' })).toHaveLength(0);
});

test('an expired bearer session returns to login', async () => {
  await completeList();
  saveStatus = 401;
  await press('Save five wishes');
  expect(endSession).toHaveBeenCalled();
});

test('sign out revokes the token and ends the session', async () => {
  await press('Sign out');
  expect(fetch).toHaveBeenCalledWith(
    expect.stringMatching(/auth\/logout$/),
    expect.objectContaining({ method: 'POST' }),
  );
  expect(endSession).toHaveBeenCalled();
});

test('switching tabs discovers publication and discards an unsaved draft', async () => {
  await press('Remove B');
  published = true;
  await act(async () => {
    screen.update(
      <StudentSession token="session" endSession={endSession} tab="Result">
        <WishlistScreen />
      </StudentSession>,
    );
  });
  expect(button('Remove B').props.disabled).toBe(true);
  expect(button('Move A down').props.disabled).toBe(true);
});

test('a rejected save keeps the draft available for retry', async () => {
  await completeList();
  saveStatus = 422;
  await press('Save five wishes');
  expect(screen.root.findByProps({ children: 'The information submitted is invalid.' })).toBeTruthy();
  expect(button('Remove E').props.disabled).toBe(false);
  saveStatus = 200;
  await press('Save five wishes');
  expect(screen.root.findByProps({ children: 'Wishes saved.' })).toBeTruthy();
});

test('retrying a failed publication check keeps the draft and enables editing again', async () => {
  await press('Remove B');
  jest.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new Error('Offline'));

  await act(async () => {
    screen.update(
      <StudentSession token="session" endSession={endSession} tab="Explore">
        <WishlistScreen />
      </StudentSession>,
    );
  });

  expect(button('Remove A').props.disabled).toBe(true);
  await act(async () => {
    screen.root.findByProps({ title: 'Retry' }).props.onPress();
  });
  expect(screen.root.findAllByProps({ title: 'Retry' })).toHaveLength(0);
  expect(button('Remove A').props.disabled).toBe(false);
  expect(screen.root.findAllByProps({ accessibilityLabel: 'Remove B' })).toHaveLength(0);
});
