// Who is signed in, kept by Supabase Auth in the browser (A2, A4, A6).
import { AuthClient, isAuthApiError, isAuthRetryableFetchError, type Session } from "@supabase/auth-js";
import { useSyncExternalStore } from "react";

export type SessionState =
  | { status: "checking" }
  /** `ended` means the session stopped without the person signing out. */
  | { status: "signedOut"; ended: boolean }
  | { status: "signedIn"; userId: string };

export type SignInProblem = "wrongDetails" | "tooManyTries" | "notSetUp" | "noConnection";

const auth = new AuthClient({
  url: `${__SUPABASE_URL__}/auth/v1`,
  headers: { apikey: __SUPABASE_PUBLISHABLE_KEY__ },
  storageKey: "accountable:session",
  detectSessionInUrl: false,
});

let state: SessionState = { status: "checking" };
let signingOut = false;
const listeners = new Set<() => void>();

function setState(next: SessionState): void {
  state = next;
  listeners.forEach((listener) => listener());
}

function follow(session: Session | null): void {
  if (!session) {
    const ended = state.status === "signedIn" ? !signingOut : state.status === "signedOut" && state.ended;
    setState({ status: "signedOut", ended });
  } else if (state.status !== "signedIn" || state.userId !== session.user.id) {
    setState({ status: "signedIn", userId: session.user.id });
  }
}

auth.onAuthStateChange((_event, session) => follow(session));

export function useSession(): SessionState {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => state,
  );
}

/** Throws if the session needs refreshing and Supabase can't be reached, which isn't the same as signed out. */
export async function accessToken(): Promise<string | null> {
  const { data, error } = await auth.getSession();
  if (isAuthRetryableFetchError(error)) throw error;
  return data.session?.access_token ?? null;
}

export async function signIn(email: string, password: string): Promise<SignInProblem | null> {
  const { error } = await auth.signInWithPassword({ email, password });
  if (!error) return null;
  if (error.status === 429) return "tooManyTries";
  // Supabase refuses the app's own key before it looks at the password.
  if (error.status === 401 || error.status === 403) return "notSetUp";
  return isAuthApiError(error) && error.status < 500 ? "wrongDetails" : "noConnection";
}

export async function signOut(): Promise<void> {
  signingOut = true;
  try {
    await auth.signOut({ scope: "local" });
  } finally {
    signingOut = false;
  }
}

/** The server no longer accepts the session, so sign in again. */
export async function endSession(): Promise<void> {
  await auth.signOut({ scope: "local" });
}
