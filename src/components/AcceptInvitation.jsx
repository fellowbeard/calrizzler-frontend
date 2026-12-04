import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

import { apiFetch } from "../utils/api.js";

const MINIMUM_PASSWORD_LENGTH = 15;

export default function AcceptInvitation() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const token = searchParams.get("token");

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirmation, setPasswordConfirmation] = useState("");
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();

    if (isSaving) return;

    setError("");

    if (password.length < MINIMUM_PASSWORD_LENGTH) {
      setError("Password must be at least 15 characters.");
      return;
    }

    if (password !== passwordConfirmation) {
      setError("Passwords do not match.");
      return;
    }

    setIsSaving(true);

    try {
      await apiFetch("/api/v1/user_invitations/accept", {
        method: "POST",
        auth: false,
        body: JSON.stringify({
          token,
          user: {
            first_name: firstName,
            last_name: lastName,
            password,
            password_confirmation: passwordConfirmation,
          },
        }),
      });

      navigate("/");
    } catch (requestError) {
      setError(requestError.validationErrors?.[0]?.message || requestError.message || "Unable to accept invitation.");
    } finally {
      setIsSaving(false);
    }
  }

  if (!token) {
    return (
      <main>
        <h1>Invalid Invitation</h1>
        <p>This invitation link is missing its token.</p>
      </main>
    );
  }

  return (
    <main>
      <h1>Accept Invitation</h1>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      <form onSubmit={handleSubmit}>
        <div>
          <label htmlFor="first_name">First Name</label>
          <input
            id="first_name"
            value={firstName}
            onChange={(event) => setFirstName(event.target.value)}
            autoComplete="given-name"
          />
        </div>

        <div>
          <label htmlFor="last_name">Last Name</label>
          <input
            id="last_name"
            value={lastName}
            onChange={(event) => setLastName(event.target.value)}
            autoComplete="family-name"
          />
        </div>

        <div>
          <label htmlFor="password">Password</label>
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
        </div>

        <div>
          <label htmlFor="password_confirmation">Confirm Password</label>
          <input
            id="password_confirmation"
            type="password"
            value={passwordConfirmation}
            onChange={(event) => setPasswordConfirmation(event.target.value)}
            autoComplete="new-password"
            required
          />
        </div>

        <button type="submit" disabled={isSaving}>
          {isSaving ? "Creating Account..." : "Create Account"}
        </button>
      </form>
    </main>
  );
}
