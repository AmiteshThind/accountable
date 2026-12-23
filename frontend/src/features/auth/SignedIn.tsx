import type { ReactNode } from "react";
import { Providers } from "../../app/providers";
import { useSession } from "../../shared/api/session";
import { SignInPage } from "./SignInPage";

/**
 * Shows the app to someone signed in, and the sign-in screen to anyone else (A1). Each person gets
 * their own `Providers`, so signing out drops every record that was loaded (A6). The address doesn't
 * change, so signing in shows the page that was asked for.
 */
export function SignedIn({ children }: { children: ReactNode }) {
  const session = useSession();
  if (session.status === "checking") {
    return (
      <p className="muted" role="status">
        Loading…
      </p>
    );
  }
  if (session.status === "signedOut") return <SignInPage ended={session.ended} />;
  return <Providers key={session.userId}>{children}</Providers>;
}
