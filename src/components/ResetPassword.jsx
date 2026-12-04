import { useState } from "react";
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

  async function handleSubmit(event) {
    event.preventDefault();

    if (isSubmitting) return;

    setError("");
    setMessage("");

    if (!token) {
      setError("This password reset link is invalid.");
      return;
    }

    if (password.length < MINIMUM_PASSWORD_LENGTH) {
      setError("Password must be at least 15 characters.");
      return;
    }

    if (password !== passwordConfirmation) {
      setError("Passwords do not match.");
      return;
    }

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
      setError(error.validationErrors?.[0]?.message || error.message || "Unable to reset password.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main>
      <h2>Reset Password</h2>

      {error && <p role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}

      {!token ? (
        <p>This password reset link is missing a token. Please request a new link.</p>
      ) : message ? null : (
        <form onSubmit={handleSubmit}>
          <label htmlFor="password">New Password</label>
          <input
            id="password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="new-password"
            aria-describedby="password-requirements"
            minLength={MINIMUM_PASSWORD_LENGTH}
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
