import { createContext, useContext, useEffect, useState } from 'react';
import { AppState, Button, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ApiError, errorMessage, getResult, request } from './api';
import type { MobilityResult, StudentProfile, University } from './api';

type StudentData = {
  profile: StudentProfile;
  universities: University[];
  result: MobilityResult | null | undefined;
  choices: string[];
};

type Session = StudentData & {
  locked: boolean;
  saving: boolean;
  updateChoices: (ids: string[]) => void;
  save: () => Promise<void>;
  logout: () => Promise<void>;
  universityName: (id: string) => string;
};

const StudentContext = createContext<Session | null>(null);

export function useStudent() {
  const session = useContext(StudentContext);
  if (!session) throw new Error('Missing student session');
  return session;
}

type Props = {
  token: string;
  onEnd: () => void;
  children: React.ReactNode;
  tab: string;
};

export function StudentSession({ token, onEnd, children, tab }: Props) {
  const [data, setData] = useState<StudentData | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [resultAttempt, setResultAttempt] = useState(0);
  const [message, setMessage] = useState('');
  const [resultError, setResultError] = useState('');
  const [saving, setSaving] = useState(false);
  const [closed, setClosed] = useState(false);
  const [checkedTab, setCheckedTab] = useState('');
  const [saved, setSaved] = useState<string[]>([]);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [profile, universities, wishes] = await Promise.all([
          request<StudentProfile>('/me', token),
          request<University[]>('/universities', token),
          request<{ wishes: string[] }>('/me/wishes', token),
        ]);
        if (active) {
          setSaved(wishes.wishes);
          setData({ profile, universities, choices: wishes.wishes, result: undefined });
        }
      } catch (error) {
        if (!active) return;
        if (error instanceof ApiError && error.status === 401) onEnd();
        else setMessage(errorMessage(error));
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [token, attempt, onEnd]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') setResultAttempt(n => n + 1);
    });
    return () => subscription.remove();
  }, []);

  const loaded = data !== null;
  useEffect(() => {
    if (!loaded) return;
    let active = true;
    setCheckedTab('');
    getResult(token)
      .then(result => {
        if (!active) return;
        setResultError('');
        setData(current => {
          if (!current) return null;
          return { ...current, result, choices: result ? saved : current.choices };
        });
        setCheckedTab(tab);
      })
      .catch(error => {
        if (!active) return;
        if (error instanceof ApiError && error.status === 401) onEnd();
        else setResultError(errorMessage(error));
      });
    return () => {
      active = false;
    };
  }, [loaded, tab, token, saved, onEnd, resultAttempt]);

  async function logout() {
    try {
      await request('/auth/logout', token, 'POST');
      onEnd();
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) onEnd();
      else setMessage(errorMessage(error));
    }
  }

  const locked = closed || !!data?.result || checkedTab !== tab || saving;
  function updateChoices(ids: string[]) {
    if (!data || locked || ids.length > 5 || new Set(ids).size !== ids.length) return;
    setMessage('');
    setData({ ...data, choices: ids });
  }

  async function save() {
    if (!data || locked || data.choices.length !== 5 || new Set(data.choices).size !== 5) return;
    setSaving(true);
    try {
      const response = await request<{ wishes: string[] }>('/me/wishes', token, 'PUT', {
        wishes: data.choices,
      });
      setSaved(response.wishes);
      setData(current => current && { ...current, choices: response.wishes });
      setMessage('Wishes saved.');
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) onEnd();
      if (error instanceof ApiError && error.status === 409) {
        setClosed(true);
        setData(current => current && { ...current, result: undefined, choices: saved });
        setResultAttempt(n => n + 1);
      }
      setMessage(errorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  function retry() {
    setMessage('');
    if (loaded) setResultAttempt(n => n + 1);
    else setAttempt(n => n + 1);
  }

  if (!data) {
    return (
      <SafeAreaView>
        <Text accessibilityRole="alert">{message || 'Loading your account…'}</Text>
        {!!message && <Button title="Retry" onPress={retry} />}
        <Button title="Sign out" onPress={logout} />
      </SafeAreaView>
    );
  }

  function universityName(id: string) {
    return data?.universities.find(u => u.id === id)?.name ?? id;
  }
  return (
    <StudentContext.Provider
      value={{ ...data, locked, saving, updateChoices, save, logout, universityName }}
    >
      {!!(resultError || message) && (
        <SafeAreaView edges={['top']}>
          <Text accessibilityRole="alert">{resultError || message}</Text>
          {!!resultError && <Button title="Retry" onPress={retry} />}
        </SafeAreaView>
      )}
      {children}
    </StudentContext.Provider>
  );
}
