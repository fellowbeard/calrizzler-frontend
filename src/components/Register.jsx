import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { setToken } from "../utils/auth.js";
import { apiFetch } from "../utils/api.js";

export default function Register({ setCurrentUser }) {
  const [businessName, setBusinessName] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirmation, setPasswordConfirmation] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const navigate = useNavigate();

  async function handleSubmit(event) {
    event.preventDefault();

    if (isSubmitting) return;

    setError("");

    if (password.length < 15) {
      setError("Password must be at least 15 characters.");
      return;
    }

    if (password !== passwordConfirmation) {
      setError("Passwords do not match.");
      return;
    }

    setIsSubmitting(true);

    try {
      const data = await apiFetch("/api/v1/register", {
        method: "POST",
        auth: false,
        body: JSON.stringify({
          account: {
            business_name: businessName.trim(),
          },
          user: {
            first_name: firstName.trim(),
            last_name: lastName.trim(),
            email: email.trim(),
            password,
            password_confirmation: passwordConfirmation,
          },
        }),
      });

      setToken(data.token);
      setCurrentUser(data.user);
      navigate("/onboarding", { replace: true });
    } catch (error) {
      setError(error.message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main>
      <h2>Create Your Account</h2>

      <p>Let's get your business set up with Calrizzler.</p>

      {error && <p role="alert">{error}</p>}

      <form onSubmit={handleSubmit}>
        <label htmlFor="businessName">Business Name</label>
        <input
          id="businessName"
          value={businessName}
          onChange={(event) => setBusinessName(event.target.value)}
          autoComplete="organization"
          required
        />

        <label htmlFor="firstName">First Name</label>
        <input
          id="firstName"
          value={firstName}
          onChange={(event) => setFirstName(event.target.value)}
          autoComplete="given-name"
          required
        />

        <label htmlFor="lastName">Last Name</label>
        <input
          id="lastName"
          value={lastName}
          onChange={(event) => setLastName(event.target.value)}
          autoComplete="family-name"
          required
        />

        <label htmlFor="email">Email</label>
        <input
          id="email"
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          autoComplete="email"
          required
        />

        <label htmlFor="password">Password</label>
        <input
          id="password"
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          autoComplete="new-password"
          aria-describedby="password-hint"
          minLength={15}
          required
        />

        <small id="password-hint">Use at least 15 characters.</small>

        <label htmlFor="passwordConfirmation">Confirm Password</label>
        <input
          id="passwordConfirmation"
          type="password"
          value={passwordConfirmation}
          onChange={(event) => setPasswordConfirmation(event.target.value)}
          autoComplete="new-password"
          minLength={15}
          required
        />

        <button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Creating Account..." : "Create Account"}
        </button>
      </form>

      <p>
        Already have an account? <Link to="/">Log in</Link>
      </p>
    </main>
  );
}
