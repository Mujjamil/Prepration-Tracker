import { useState } from "react";
import { cloud } from "./storage";
import { RequestReset } from "./PasswordRecovery";
export default function Auth() {
  const [recovering, setRecovering] = useState(false);
  const [signup, setSignup] = useState(false),
    [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [msg, setMsg] = useState(""),
    [busy, setBusy] = useState(false);
  if (recovering)
    return (
      <RequestReset
        email={email}
        back={() => {
          setMsg("");
          setRecovering(false);
        }}
      />
    );
  return (
    <section className="auth panel">
      <h1>{signup ? "Create an account" : "Welcome back"}</h1>
      <p>Sign in to keep your study progress across devices.</p>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!cloud || busy) return;
          setBusy(true);
          setMsg("");
          try {
            const result = signup
              ? await cloud.auth.signUp({
                  email,
                  password,
                  options: { emailRedirectTo: location.href.split("#")[0] },
                })
              : await cloud.auth.signInWithPassword({ email, password });
            if (result.error) throw result.error;
            if (signup && !result.data.session)
              setMsg("Check your email to confirm your account and continue.");
          } catch (err) {
            setMsg(
              err instanceof Error
                ? err.message
                : "Sign-in failed. Please retry.",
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
        <label>
          Password
          <input
            required
            minLength={signup ? 6 : 1}
            type="password"
            autoComplete={signup ? "new-password" : "current-password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        <button className="primary" disabled={busy}>
          {busy ? "Please wait…" : signup ? "Create account" : "Sign in"}
        </button>
      </form>
      {!signup && (
        <button
          className="text-btn"
          onClick={() => {
            setPassword("");
            setRecovering(true);
          }}
        >
          Forgot password?
        </button>
      )}
      <button
        className="text-btn"
        onClick={() => {
          setSignup(!signup);
          setMsg("");
        }}
      >
        {signup
          ? "Already have an account? Sign in"
          : "New here? Create an account"}
      </button>
      {msg && <p role="status">{msg}</p>}
    </section>
  );
}
