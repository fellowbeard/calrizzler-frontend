import { useRef, useState } from "react";

import { apiFetch } from "../utils/api.js";

export default function InviteUser({ onboarding = false, onComplete }) {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [isSending, setIsSending] = useState(false);

  const sendingRef = useRef(false);

  async function handleSubmit(event) {
    event.preventDefault();

    if (sendingRef.current) return;

    setError("");
    setSuccessMessage("");

    if (!email.trim()) {
      setError("Enter an email address.");
      return;
    }

    sendingRef.current = true;
    setIsSending(true);

    try {
      await apiFetch("/api/v1/user_invitations", {
        method: "POST",
        body: JSON.stringify({
          invitation: {
            email: email.trim(),
            role: "staff",
          },
        }),
      });

      setEmail("");
      setSuccessMessage("Invitation sent!");
    } catch (requestError) {
      const emailError = requestError.validationErrors?.find((entry) => entry.field === "email");

      if (emailError?.message === "already has a pending invitation") {
        setError("This email address already has a pending invitation.");
      } else if (emailError?.message === "has already been taken") {
        setError("An account already exists for this email address.");
      } else {
        setError(requestError.validationErrors?.[0]?.message || requestError.message || "Unable to send invitation.");
      }
    } finally {
      sendingRef.current = false;
      setIsSending(false);
    }
  }

  function handleContinue() {
    if (sendingRef.current || email.trim()) return;

    onComplete?.();
  }

  return (
    <section className={onboarding ? "invite-user invite-user-onboarding" : "invite-user"}>
      {!onboarding && <h2 className="invite-user-title">Invite Staff</h2>}

      <form className="invite-user-form" onSubmit={handleSubmit} aria-busy={isSending}>
        <div className="invite-user-field">
          <label htmlFor="invite_email">Email</label>

          <input
            id="invite_email"
            type="email"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              setError("");
              setSuccessMessage("");
            }}
            placeholder="Enter email address"
            autoComplete="email"
            disabled={isSending}
            aria-describedby={error ? "invite-user-error" : undefined}
            required
          />
        </div>

        {error && (
          <p id="invite-user-error" className="staff-error" role="alert">
            {error}
          </p>
        )}

        <div className="invite-user-actions">
          {successMessage && (
            <p className="staff-success" role="status">
              <span aria-hidden="true">✓</span>
              {successMessage}
            </p>
          )}

          <button type="submit" className="invite-user-primary" disabled={isSending}>
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <rect x="2" y="4" width="20" height="16" rx="2" />
              <path d="m2 6 10 7L22 6" />
            </svg>

            {isSending ? "Sending..." : "Send Invitation"}
          </button>
        </div>
      </form>

      {onboarding && (
        <div className="onboarding-actions">
          <button
            type="button"
            className="onboarding-primary"
            disabled={isSending || Boolean(email.trim())}
            onClick={handleContinue}
          >
            Continue →
          </button>

          <p className="onboarding-hint">You can always invite more team members later.</p>
        </div>
      )}
    </section>
  );
}
