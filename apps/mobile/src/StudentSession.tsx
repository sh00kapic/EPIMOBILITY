import { createContext, useContext, useEffect, useState } from 'react';
import { AppState, Button, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  ApiError,
  errorMessage,
  fetchPublishedResult,
  fetchStudentProfile,
  fetchUniversities,
  fetchWishlist,
  revokeSessionToken,
  submitWishlist,
} from './api';
import type { MobilityResult, StudentProfile, University } from './api';

type StudentData = {
  profile: StudentProfile;
  universities: University[];
  // undefined while publication is unknown, and null after the API confirms there is no result.
  result: MobilityResult | null | undefined;
  choices: string[];
};

type Session = StudentData & {
  isWishlistLocked: boolean;
  isSavingWishlist: boolean;
  updateDraftWishes: (ids: string[]) => void;
  saveWishlist: () => Promise<void>;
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
  // Increasing an attempt count runs its loading effect again.
  const [accountLoadAttempt, setAccountLoadAttempt] = useState(0);
  const [resultCheckAttempt, setResultCheckAttempt] = useState(0);
  const [message, setMessage] = useState('');
  const [resultError, setResultError] = useState('');
  const [isSavingWishlist, setIsSavingWishlist] = useState(false);
  const [serverClosedWishlist, setServerClosedWishlist] = useState(false);
  const [lastCheckedTab, setLastCheckedTab] = useState('');
  const [savedWishes, setSavedWishes] = useState<string[]>([]);

  useEffect(() => {
    let active = true;
    async function loadStudentAccount() {
      try {
        const [profile, universities, wishlist] = await Promise.all([
          fetchStudentProfile(token),
          fetchUniversities(token),
          fetchWishlist(token),
        ]);
        if (active) {
          setSavedWishes(wishlist.wishes);
          setData({ profile, universities, choices: wishlist.wishes, result: undefined });
        }
      } catch (error) {
        if (!active) return;
        if (error instanceof ApiError && error.status === 401) onEnd();
        else setMessage(errorMessage(error));
      }
    }
    loadStudentAccount();
    // Ignore late responses if the user signs out or starts another account request.
    return () => {
      active = false;
    };
  }, [token, accountLoadAttempt, onEnd]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') setResultCheckAttempt(n => n + 1);
    });
    return () => subscription.remove();
  }, []);

  const hasLoadedAccount = data !== null;
  useEffect(() => {
    if (!hasLoadedAccount) return;
    let active = true;
    setLastCheckedTab('');
    async function refreshPublishedResult() {
      try {
        const result = await fetchPublishedResult(token);
        if (!active) return;

        setResultError('');
        setData(current => {
          if (current === null) return null;
          // Publication closes editing, so replace any unsaved draft with the last saved order.
          if (result !== null) return { ...current, result, choices: savedWishes };
          return { ...current, result };
        });
        setLastCheckedTab(tab);
      } catch (error) {
        if (!active) return;
        if (error instanceof ApiError && error.status === 401) onEnd();
        else setResultError(errorMessage(error));
      }
    }
    refreshPublishedResult();
    return () => {
      active = false;
    };
  }, [hasLoadedAccount, tab, token, savedWishes, onEnd, resultCheckAttempt]);

  async function logout() {
    try {
      await revokeSessionToken(token);
      onEnd();
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) onEnd();
      else setMessage(errorMessage(error));
    }
  }

  const result = data?.result;
  const resultIsPublished = result !== undefined && result !== null;
  // Wait for this tab's publication check before allowing edits.
  const isWishlistLocked =
    serverClosedWishlist || resultIsPublished || lastCheckedTab !== tab || isSavingWishlist;
  function updateDraftWishes(ids: string[]) {
    if (data === null || isWishlistLocked) return;
    if (ids.length > 5 || new Set(ids).size !== ids.length) return;
    setMessage('');
    setData({ ...data, choices: ids });
  }

  async function saveWishlist() {
    if (data === null || isWishlistLocked) return;
    const universityIds = data.choices;
    const distinctUniversityIds = new Set(universityIds);
    if (universityIds.length !== 5 || distinctUniversityIds.size !== 5) return;
    setIsSavingWishlist(true);
    try {
      const response = await submitWishlist(token, universityIds);
      setSavedWishes(response.wishes);
      setData(current => {
        if (current === null) return null;
        return { ...current, choices: response.wishes };
      });
      setMessage('Wishes saved.');
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) onEnd();
      if (error instanceof ApiError && error.status === 409) {
        // Results can be published between opening the tab and pressing Save.
        setServerClosedWishlist(true);
        setData(current => {
          if (current === null) return null;
          return { ...current, result: undefined, choices: savedWishes };
        });
        setResultCheckAttempt(n => n + 1);
      }
      setMessage(errorMessage(error));
    } finally {
      setIsSavingWishlist(false);
    }
  }

  function retryLoadingAccount() {
    setMessage('');
    setAccountLoadAttempt(count => count + 1);
  }

  function retryLoadingResult() {
    setMessage('');
    setResultCheckAttempt(count => count + 1);
  }

  if (!data) {
    return (
      <SafeAreaView>
        <Text accessibilityRole="alert">{message || 'Loading your account…'}</Text>
        {message !== '' && <Button title="Retry" onPress={retryLoadingAccount} />}
        <Button title="Sign out" onPress={logout} />
      </SafeAreaView>
    );
  }

  function universityName(id: string) {
    return data?.universities.find(u => u.id === id)?.name ?? id;
  }
  const hasResultError = resultError !== '';
  const statusMessage = hasResultError ? resultError : message;

  return (
    <StudentContext.Provider
      value={{
        ...data,
        isWishlistLocked,
        isSavingWishlist,
        updateDraftWishes,
        saveWishlist,
        logout,
        universityName,
      }}
    >
      {statusMessage !== '' && (
        <SafeAreaView edges={['top']}>
          <Text accessibilityRole="alert">{statusMessage}</Text>
          {hasResultError && <Button title="Retry" onPress={retryLoadingResult} />}
        </SafeAreaView>
      )}
      {children}
    </StudentContext.Provider>
  );
}
