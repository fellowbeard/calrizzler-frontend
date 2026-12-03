import { useState } from "react";

import { apiFetch } from "../utils/api.js";

export default function InviteUser({ onboarding = false, onComplete }) {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [isSending, setIsSending] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();

    setError("");
    setSuccessMessage("");
    setIsSending(true);

    try {
      await apiFetch("/api/v1/user_invitations", {
        method: "POST",
        body: JSON.stringify({
          invitation: {
            email,
            role: "staff",
          },
        }),
      });

      setEmail("");
      setSuccessMessage("Invitation sent.");
    } catch (requestError) {
      setError(requestError.validationErrors?.[0]?.message || requestError.message);
    } finally {
      setIsSending(false);
    }
  }

  return (
    <section>
      {!onboarding && <h2>Invite User</h2>}

      {error && <p className="error">{error}</p>}
      {successMessage && <p>{successMessage}</p>}

      <form onSubmit={handleSubmit}>
        <div>
          <label htmlFor="invite_email">Email</label>
          <input id="invite_email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} />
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
            onClick={onComplete}
          >
            Continue →
          </button>

          <p className="onboarding-hint">You can always invite more team members later.</p>
        </div>
      )}
    </section>
  );
}
