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
      setSuccessMessage("Invitation sent.");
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
    <section>
      {!onboarding && <h2>Invite User</h2>}

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      {successMessage && <p role="status">{successMessage}</p>}

      <form onSubmit={handleSubmit} aria-busy={isSending}>
        <div>
          <label htmlFor="invite_email">Email</label>

          <input
            id="invite_email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="email"
            disabled={isSending}
            required
          />
        </div>

        <button type="submit" disabled={isSending}>
          {isSending ? "Sending..." : "Send Invitation"}
        </button>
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
