import { useState } from "react";
import { cloud } from "./storage";

export const recoveryPath = "/reset-password";

// Read callback errors before the auth client cleans up the URL.
const callbackError = [location.search, location.hash].some((part) =>
  new URLSearchParams(part.slice(1)).has("error"),
);

export function RequestReset({
  email: initialEmail = "",
  back,
}: {
  email?: string;
  back: () => void;
}) {
  const [email, setEmail] = useState(initialEmail);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  return (
    <section className="auth panel">
      <h1>Reset your password</h1>
      <p>Enter the email address you use for Prepration Tracker.</p>
      <form
        onSubmit={async (event) => {
          event.preventDefault();
          if (!cloud || busy) return;
          setBusy(true);
          setMessage("");
          try {
            const { error } = await cloud.auth.resetPasswordForEmail(
              email.trim(),
              {
                redirectTo: new URL(recoveryPath, location.origin).href,
              },
            );
            if (error) throw error;
            setMessage(
              "If an account uses this address, check your inbox for a password reset link.",
            );
          } catch (error) {
            setMessage(
              error instanceof Error
                ? error.message
                : "Could not send the request. Please retry.",
            );
          } finally {
            setBusy(false);
          }
        }}
      >
        <label>
          Email address
          <input
            required
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <button className="primary" disabled={busy}>
          {busy ? "Sending…" : "Send reset link"}
        </button>
      </form>
      <button className="text-btn" onClick={back}>
        Back to sign in
      </button>
      {message && <p role="status">{message}</p>}
    </section>
  );
}

export function ChangePassword({ email }: { email?: string }) {
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [done, setDone] = useState(false);
  const [requestNew, setRequestNew] = useState(false);
  if (requestNew) return <RequestReset back={() => location.replace("/")} />;
  if (done)
    return (
      <section className="auth panel">
        <h1>Password updated</h1>
        <p>Your new password is ready to use.</p>
        <a className="text-btn" href="/">
          Continue to My Trackers
        </a>
      </section>
    );
  if (!email || callbackError)
    return (
      <section className="auth panel">
        <h1>Reset link unavailable</h1>
        <p>
          This link may have expired or already been used. Request a new link
          and open the latest email.
        </p>
        <button className="text-btn" onClick={() => setRequestNew(true)}>
          Request a new link
        </button>
        <a className="text-btn" href="/">
          Return to Prepration Tracker
        </a>
      </section>
    );
  return (
    <section className="auth panel">
      <h1>Choose a new password</h1>
      <p>Updating the password for {email}.</p>
      <form
        onSubmit={async (event) => {
          event.preventDefault();
          if (!cloud || busy) return;
          if (password !== confirmation) {
            setMessage(
              "The passwords don’t match. Enter your new password again.",
            );
            return;
          }
          setBusy(true);
          setMessage("");
          try {
            const { error } = await cloud.auth.updateUser({ password });
            if (error) throw error;
            setPassword("");
            setConfirmation("");
            setDone(true);
          } catch (error) {
            setMessage(
              error instanceof Error
                ? error.message
                : "Could not update your password. Please retry.",
            );
          } finally {
            setBusy(false);
          }
        }}
      >
        <label>
          New password
          <input
            type="password"
            autoComplete="new-password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        <label>
          Confirm new password
          <input
            type="password"
            autoComplete="new-password"
            required
            minLength={6}
            value={confirmation}
            onChange={(e) => setConfirmation(e.target.value)}
          />
        </label>
        <button className="primary" disabled={busy}>
          {busy ? "Saving…" : "Save new password"}
        </button>
      </form>
      {message && <p role="alert">{message}</p>}
    </section>
  );
}
