import { useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";

import { apiFetch } from "../utils/api.js";

const MINIMUM_PASSWORD_LENGTH = 15;

export default function ResetPassword() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");

  const [password, setPassword] = useState("");
  const [passwordConfirmation, setPasswordConfirmation] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isInvalidToken, setIsInvalidToken] = useState(false);

  const submittingRef = useRef(false);

  async function handleSubmit(event) {
    event.preventDefault();

    if (submittingRef.current || !token || isInvalidToken || message) return;

    setError("");
    setMessage("");

    if (password.length < MINIMUM_PASSWORD_LENGTH) {
      setError("Password must be at least 15 characters.");
      return;
    }

    if (password !== passwordConfirmation) {
      setError("Passwords do not match.");
      return;
    }

    submittingRef.current = true;
    setIsSubmitting(true);

    try {
      const data = await apiFetch("/api/v1/password_resets/confirm", {
        method: "POST",
        auth: false,
        body: JSON.stringify({
          token,
          password,
          password_confirmation: passwordConfirmation,
        }),
      });

      setMessage(data.message);
      setPassword("");
      setPasswordConfirmation("");
    } catch (error) {
      if (error.code === "invalid_token") {
        setIsInvalidToken(true);
        setPassword("");
        setPasswordConfirmation("");
      }

      setError(error.validationErrors?.[0]?.message || error.message || "Unable to reset password.");
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  }

  return (
    <main>
      <h2>Reset Password</h2>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      {message && <p role="status">{message}</p>}

      {!token || isInvalidToken ? (
        <>
          {!token && <p role="alert">This password reset link is missing a token.</p>}

          <p>
            <Link to="/forgot-password">Request a New Reset Link</Link>
          </p>
        </>
      ) : message ? null : (
        <form onSubmit={handleSubmit} aria-busy={isSubmitting}>
          <label htmlFor="password">New Password</label>

          <input
            id="password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="new-password"
            aria-describedby="password-requirements"
            minLength={MINIMUM_PASSWORD_LENGTH}
            disabled={isSubmitting}
            required
          />

          <small id="password-requirements">Password must be at least 15 characters.</small>

          <label htmlFor="passwordConfirmation">Confirm New Password</label>

          <input
            id="passwordConfirmation"
            type="password"
            value={passwordConfirmation}
            onChange={(event) => setPasswordConfirmation(event.target.value)}
            autoComplete="new-password"
            disabled={isSubmitting}
            required
          />

          <button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Resetting..." : "Reset Password"}
          </button>
        </form>
      )}

      <p>
        <Link to="/">Back to Log In</Link>
      </p>
    </main>
  );
}
