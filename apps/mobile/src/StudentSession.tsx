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

// Give each student screen access to the same account data and wishlist draft.
export function useStudent() {
  const session = useContext(StudentContext);
  if (!session) throw new Error('Missing student session');
  return session;
}

type Props = {
  token: string;
  // App clears the local token when logout succeeds or the API reports an expired session.
  endSession: () => void;
  children: React.ReactNode;
  tab: string;
};

// Keep the signed-in student’s data available while they move between tabs.
export function StudentSession({ token, endSession, children, tab }: Props) {
  // The screens read their account details and current wishlist draft from this state.
  const [data, setData] = useState<StudentData | null>(null);
  // Increasing an attempt count runs its loading effect again.
  const [accountLoadAttempt, setAccountLoadAttempt] = useState(0);
  const [resultCheckAttempt, setResultCheckAttempt] = useState(0);
  // A failed result check has its own message so the screen can offer a Retry button.
  const [message, setMessage] = useState('');
  const [resultError, setResultError] = useState('');
  const [isSavingWishlist, setIsSavingWishlist] = useState(false);
  const [serverClosedWishlist, setServerClosedWishlist] = useState(false);
  const [lastCheckedTab, setLastCheckedTab] = useState('');
  // Keep the last order confirmed by the API in case publication closes an unfinished draft.
  const [savedWishes, setSavedWishes] = useState<string[]>([]);

  useEffect(() => {
    let active = true;
    // Load the profile, catalogue, and saved wishes together when the session starts or the student retries.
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
        if (error instanceof ApiError && error.status === 401) endSession();
        else setMessage(errorMessage(error));
      }
    }
    loadStudentAccount();
    // Ignore late responses if the user signs out or starts another account request.
    return () => {
      active = false;
    };
  }, [token, accountLoadAttempt, endSession]);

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
    // Check whether results are published before allowing edits on the current tab.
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
        if (error instanceof ApiError && error.status === 401) endSession();
        else setResultError(errorMessage(error));
      }
    }
    refreshPublishedResult();
    return () => {
      active = false;
    };
  }, [hasLoadedAccount, tab, token, savedWishes, endSession, resultCheckAttempt]);

  // Ask the API to revoke the token, then return the student to the login screen.
  async function logout() {
    try {
      await revokeSessionToken(token);
      endSession();
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) endSession();
      else setMessage(errorMessage(error));
    }
  }

  const result = data?.result;
  const resultIsPublished = result !== undefined && result !== null;
  // Wait for this tab's publication check before allowing edits.
  const isWishlistLocked =
    serverClosedWishlist || resultIsPublished || lastCheckedTab !== tab || isSavingWishlist;
  // Keep edits in memory until the student presses Save.
  function updateDraftWishes(ids: string[]) {
    if (data === null || isWishlistLocked) return;
    if (ids.length > 5 || new Set(ids).size !== ids.length) return;
    setMessage('');
    setData({ ...data, choices: ids });
  }

  // Send five distinct university IDs to the API in the order chosen by the student.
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
      if (error instanceof ApiError && error.status === 401) endSession();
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

  // Run the initial account request again after it fails.
  function retryLoadingAccount() {
    setMessage('');
    setAccountLoadAttempt(count => count + 1);
  }

  // Check publication again while keeping the current wishlist draft.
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

  // Show the university ID if its name is missing from the catalogue.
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
