import Constants, { ExecutionEnvironment } from 'expo-constants';
import type { ConfirmationResult } from '@react-native-firebase/auth';

export type OtpConfirmation = ConfirmationResult;

// Native Firebase (@react-native-firebase) is NOT bundled into Expo Go — only
// into a development/production build. Detect Expo Go so we can show a clear
// message instead of the cryptic "native module not found" crash, letting the
// whole UI still be previewed in Expo Go (log in with an existing account;
// only phone-OTP signup needs a real build).
export const isExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

// True only in a dev/production build where the native Firebase SDK exists.
export const isFirebaseAuthAvailable = !isExpoGo;

const EXPO_GO_OTP_MESSAGE =
  'Phone OTP verification only works in a development or production build, not in Expo Go. ' +
  'To preview the app here, log in with an existing account.';

// Loaded lazily (not at app startup) — importing this module at the top level
// of SignUpScreen triggered the native Auth module before React Native's
// bridge had finished initializing, hanging the app on launch. Deferring the
// import to first use (when the user actually taps "Send OTP") gives the
// bridge time to settle first.
const loadAuth = () => require('@react-native-firebase/auth') as typeof import('@react-native-firebase/auth');

export const sendFirebaseOtp = async (mobile: string): Promise<OtpConfirmation> => {
  if (isExpoGo) throw new Error(EXPO_GO_OTP_MESSAGE);
  const { getAuth, signInWithPhoneNumber } = loadAuth();
  return signInWithPhoneNumber(getAuth(), `+91${mobile}`);
};

export const confirmFirebaseOtp = async (
  confirmation: OtpConfirmation,
  code: string
): Promise<string> => {
  if (isExpoGo) throw new Error(EXPO_GO_OTP_MESSAGE);
  const { getAuth, signOut } = loadAuth();
  const credential = await confirmation.confirm(code);
  const idToken = await credential?.user.getIdToken();
  if (!idToken) {
    throw new Error('Could not verify OTP. Please try again.');
  }
  // Only used to prove phone ownership to our backend during signup —
  // sign out right away so it doesn't linger as a separate Firebase session.
  await signOut(getAuth());
  return idToken;
};

const FIREBASE_ERROR_MESSAGES: Record<string, string> = {
  'auth/invalid-phone-number': 'Enter a valid 10-digit mobile number',
  'auth/too-many-requests': 'Too many attempts. Please wait a while and try again.',
  'auth/invalid-verification-code': 'Incorrect OTP. Please try again.',
  'auth/code-expired': 'OTP has expired. Please request a new one.',
  'auth/network-request-failed': 'Network error. Please check your internet connection.',
  'auth/missing-phone-number': 'Enter a valid 10-digit mobile number',
  'auth/quota-exceeded': 'SMS limit reached for today. Please try again later.',
};

export const describeOtpError = (error: unknown, fallback: string): string => {
  const code = (error as { code?: string })?.code;
  if (code && FIREBASE_ERROR_MESSAGES[code]) return FIREBASE_ERROR_MESSAGES[code];
  if (error instanceof Error && error.message) return error.message;
  return fallback;
};
