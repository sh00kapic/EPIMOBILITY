import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { ResultContent } from '../src/screens/ResultScreen';
const result = {
  university_id: 'uni-1',
  rank: 1,
  explanation: [{ university: 'uni-1', rank: 1, status: 'assigned', score: 0 }],
};
const name = (id: string) => (id === 'uni-1' ? 'University of Toronto' : id);

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0 }) }));

test('renders result data and the empty state', async () => {
  let screen: ReactTestRenderer.ReactTestRenderer;
  await act(() => {
    screen = ReactTestRenderer.create(<ResultContent universityName={name} result={result} />);
  });
  expect(screen!.root.findByProps({ children: 'University of Toronto' })).toBeTruthy();
  expect(screen!.root.findByProps({ children: 0 })).toBeTruthy();
  await act(() => {
    screen!.update(
      <ResultContent
        universityName={name}
        result={{ university_id: null, rank: null, explanation: [] }}
      />,
    );
  });
  expect(screen!.root.findByProps({ children: 'No university assigned' })).toBeTruthy();
  await act(() => {
    screen!.update(<ResultContent universityName={name} result={null} />);
  });
  expect(screen!.root.findByProps({ children: 'No result available' })).toBeTruthy();
  expect(screen!.root.findAllByProps({ children: 'University of Toronto' })).toHaveLength(0);
  await act(() => {
    screen!.unmount();
  });
});
