import { errorMessage, logInWithPassword } from '../api';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// Collect the credentials and give App the session token after a successful login.
export default function LoginScreen({ onLogin }: { onLogin: (token: string) => void }) {
  const insets = useSafeAreaInsets();
  // Keep the typed credentials and any validation or sign-in error on this screen.
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');

  // Disable the button while the server is checking the credentials.
  const [isSigningIn, setIsSigningIn] = useState(false);

  // Check both fields before sending the email and password to the API.
  async function submitLoginForm() {
    if (isSigningIn) return;
    if (!email.trim() || !password) {
      setLoginError('Enter an email and password to continue.');
      return;
    }
    setLoginError('');
    setIsSigningIn(true);
    try {
      const loginResponse = await logInWithPassword(email.trim(), password);
      onLogin(loginResponse.token);
    } catch (error) {
      setLoginError(errorMessage(error));
    } finally {
      setIsSigningIn(false);
    }
  }

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 20 }]}
      >
        <Text style={styles.title}>Profile</Text>
        <View style={styles.formContainer}>
          <View style={styles.card}>
            <Text style={styles.heading}>Welcome back</Text>
            <Text style={styles.description}>Sign in to view your profile.</Text>
            <Text style={styles.label}>Email</Text>
            <TextInput
              style={styles.input}
              value={email}
              onChangeText={setEmail}
              accessibilityLabel="Email"
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              autoComplete="email"
              placeholder="you@example.com"
              placeholderTextColor="#69717b"
            />
            <Text style={styles.label}>Password</Text>
            <TextInput
              style={styles.input}
              value={password}
              onChangeText={setPassword}
              accessibilityLabel="Password"
              secureTextEntry
              autoComplete="password"
              onSubmitEditing={submitLoginForm}
              returnKeyType="go"
            />
            {loginError !== '' && (
              <Text style={styles.error} accessibilityRole="alert">
                {loginError}
              </Text>
            )}
            <Pressable
              style={styles.button}
              disabled={isSigningIn}
              accessibilityState={{ disabled: isSigningIn }}
              onPress={submitLoginForm}
              accessibilityRole="button"
              accessibilityLabel="Sign in"
            >
              <Text style={styles.buttonText}>Sign in</Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f4f2eb' },
  content: { flexGrow: 1, paddingHorizontal: 24, paddingBottom: 32 },
  formContainer: { flexGrow: 1, justifyContent: 'center' },
  title: { color: '#191e29', fontSize: 30, marginLeft: 6, marginBottom: 16 },
  card: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#ded5c6', borderRadius: 14, padding: 20, gap: 10 },
  heading: { color: '#191e29', fontFamily: 'serif', fontSize: 25, fontWeight: '700' },
  description: { color: '#465064', fontSize: 16, lineHeight: 23 },
  notice: { color: '#204e3d', backgroundColor: '#e3eee8', borderRadius: 8, overflow: 'hidden', padding: 12, fontSize: 14, lineHeight: 20, marginVertical: 4 },
  label: { color: '#191e29', fontSize: 16, fontWeight: '700', marginTop: 4 },
  input: { color: '#191e29', borderWidth: 1, borderColor: '#7b818b', borderRadius: 8, paddingHorizontal: 12, minHeight: 48, fontSize: 16 },
  error: { color: '#a52f18', fontSize: 14 },
  button: { backgroundColor: '#204e3d', borderRadius: 9, minHeight: 48, alignItems: 'center', justifyContent: 'center', marginTop: 8 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
