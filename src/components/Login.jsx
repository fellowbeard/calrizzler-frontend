import { useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { setToken } from "../utils/auth.js";
import { apiFetch } from "../utils/api.js";

export default function Login({ setCurrentUser }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const submittingRef = useRef(false);
  const navigate = useNavigate();

  async function handleSubmit(event) {
    event.preventDefault();

    if (submittingRef.current) return;

    setError("");

    if (!email.trim() || !password) {
      setError("Enter your email address and password.");
      return;
    }

    submittingRef.current = true;
    setIsSubmitting(true);

    try {
      const data = await apiFetch("/api/v1/login", {
        method: "POST",
        auth: false,
        body: JSON.stringify({
          email: email.trim(),
          password,
        }),
      });

      setToken(data.token);
      setCurrentUser(data.user);
      navigate("/userdashboard", { replace: true });
    } catch (error) {
      setError(error.message || "Unable to log in.");
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  }

  return (
    <main>
      <h2>Log In</h2>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      <form onSubmit={handleSubmit} aria-busy={isSubmitting}>
        <label htmlFor="email">Email</label>

        <input
          id="email"
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          autoComplete="email"
          disabled={isSubmitting}
          required
        />

        <label htmlFor="password">Password</label>

        <input
          id="password"
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          autoComplete="current-password"
          disabled={isSubmitting}
          required
        />

        <button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Logging In..." : "Log in"}
        </button>
      </form>

      <p>
        <Link to="/forgot-password">Forgot password?</Link>
      </p>

      <p>
        New to Calrizzler? <Link to="/register">Create an account</Link>
      </p>
    </main>
  );
}
