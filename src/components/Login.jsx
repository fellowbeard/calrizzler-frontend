import { useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { setToken } from "../utils/auth.js";
import { apiFetch } from "../utils/api.js";

export default function Login({ setCurrentUser }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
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
    <main className="auth-page grid min-h-svh w-full text-left lg:grid-cols-2">
      {/* Brand panel */}
      <section
        aria-label="About Calrizzler"
        className="flex flex-col justify-between gap-8 bg-midnight-blue p-6 text-antique-white sm:p-10 lg:p-12"
      >
        <div className="text-3xl font-bold tracking-tight">
          calrizzler<span className="text-hot-pink">.</span>
        </div>

        {/* Abstract calendar artwork */}
        <div aria-hidden="true" className="mx-auto hidden w-full max-w-sm lg:block">
          <svg viewBox="0 0 350 250" className="block h-auto w-full" focusable="false">
            <defs>
              <clipPath id="calrizzler-brand-calendar">
                <rect width="350" height="250" rx="8" />
              </clipPath>
            </defs>

            <g clipPath="url(#calrizzler-brand-calendar)">
              {/* Calendar background */}
              <rect width="350" height="250" fill="var(--antique-white)" />

              {/* Bauhaus circular composition */}
              <rect x="0" y="50" width="100" height="100" fill="var(--hot-pink)" />

              <circle cx="50" cy="100" r="50" fill="var(--yellow)" />

              <path d="M0 100 A50 50 0 0 0 100 100Z" fill="var(--orange)" />

              {/* Upper semicircle */}
              <rect x="150" y="0" width="100" height="50" fill="var(--royal-blue)" />

              <path d="M150 50 A50 50 0 0 1 250 50Z" fill="var(--purple)" />

              {/* Upper-right circle */}
              <rect x="300" y="0" width="50" height="50" fill="var(--deep-teal)" />

              <circle cx="325" cy="25" r="13" fill="var(--yellow)" />

              {/* Central diagonal composition */}
              <rect x="100" y="100" width="100" height="100" fill="var(--deep-teal)" />

              <path d="M100 100 H200 L100 200Z" fill="var(--purple)" />

              <rect x="150" y="150" width="50" height="50" fill="var(--antique-white)" />

              {/* Quarter circle with Memphis zigzag */}
              <rect x="250" y="50" width="100" height="100" fill="var(--yellow)" />

              <path d="M250 150 A100 100 0 0 1 350 50 V150Z" fill="var(--hot-pink)" />

              <path
                d="M262 115 L278 100 L294 115 L310 100 L326 115 L342 100"
                stroke="var(--midnight-blue)"
                strokeWidth="5"
                fill="none"
              />

              {/* Lower-left wave */}
              <rect x="0" y="150" width="50" height="100" fill="var(--royal-blue)" />

              <path d="M0 150 Q50 175 0 200 Q50 225 0 250Z" fill="var(--orange)" />

              {/* Lower Memphis squiggle */}
              <rect x="200" y="200" width="100" height="50" fill="var(--purple)" />

              <path
                d="M210 225 Q220 205 230 225 T250 225 T270 225 T290 225"
                stroke="var(--yellow)"
                strokeWidth="5"
                fill="none"
              />

              {/* Lower-right circle */}
              <circle cx="325" cy="225" r="19" fill="var(--hot-pink)" />

              {/* Vertical calendar grid lines */}
              {[50, 100, 150, 200, 250, 300].map((x) => (
                <path
                  key={`vertical-${x}`}
                  d={`M${x} 0 V250`}
                  stroke="var(--midnight-blue)"
                  strokeWidth="1.5"
                  opacity="0.9"
                />
              ))}

              {/* Horizontal calendar grid lines */}
              {[50, 100, 150, 200].map((y) => (
                <path
                  key={`horizontal-${y}`}
                  d={`M0 ${y} H350`}
                  stroke="var(--midnight-blue)"
                  strokeWidth="1.5"
                  opacity="0.9"
                />
              ))}
            </g>
          </svg>
        </div>

        {/* Brand messaging */}
        <div className="flex flex-col gap-4">
          <p className="text-3xl leading-tight font-bold text-yellow sm:text-4xl lg:text-5xl">Your time.</p>

          <p className="text-3xl leading-tight font-bold text-yellow sm:text-4xl lg:text-5xl">Your people.</p>

          <p className="text-3xl leading-tight font-bold text-yellow sm:text-4xl lg:text-5xl">Your business.</p>
        </div>
      </section>

      {/* Authentication panel */}
      <section
        aria-labelledby="login-heading"
        className="flex items-center justify-center bg-background px-6 py-10 sm:p-10 lg:p-12"
      >
        <div className="flex w-full max-w-md flex-col gap-6">
          <header className="flex flex-col gap-2">
            <h1 id="login-heading" className="m-0! text-3xl! leading-tight! font-bold! tracking-tight! text-heading!">
              Hello there.
            </h1>

            <p className="text-base text-body">Log in to your Calrizzler account.</p>
          </header>

          {error && (
            <p role="alert" className="rounded-lg border-2 border-error-text p-4 text-base text-error-text">
              {error}
            </p>
          )}

          <form onSubmit={handleSubmit} aria-busy={isSubmitting} className="flex flex-col gap-5">
            {/* Email */}
            <div className="flex flex-col gap-2">
              <label htmlFor="email" className="text-base font-medium text-heading">
                Email
              </label>

              <input
                id="email"
                name="email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                autoComplete="email"
                autoCapitalize="none"
                spellCheck={false}
                disabled={isSubmitting}
                required
                className="auth-input"
              />
            </div>

            {/* Password */}
            <div className="flex flex-col gap-2">
              <label htmlFor="password" className="text-base font-medium text-heading">
                Password
              </label>

              <div className="auth-password-field">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  autoComplete="current-password"
                  autoCapitalize="none"
                  spellCheck={false}
                  disabled={isSubmitting}
                  required
                  className="auth-input"
                />

                <button
                  type="button"
                  aria-controls="password"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  title={showPassword ? "Hide password" : "Show password"}
                  onClick={() => setShowPassword((previous) => !previous)}
                  disabled={isSubmitting}
                  className="auth-password-toggle"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="24"
                    height="24"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                    focusable="false"
                  >
                    {showPassword ? (
                      <>
                        <path d="M10.73 5.08A10.94 10.94 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" />

                        <path d="M6.61 6.61C3.62 8.62 2 12 2 12s3 7 10 7a10.94 10.94 0 0 0 5.39-1.39" />

                        <path d="M14.12 14.12a3 3 0 0 1-4.24-4.24" />

                        <path d="m2 2 20 20" />
                      </>
                    ) : (
                      <>
                        <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7S2 12 2 12Z" />

                        <circle cx="12" cy="12" r="3" />
                      </>
                    )}
                  </svg>
                </button>
              </div>
            </div>

            <Link to="/forgot-password" className="auth-link self-start">
              Forgot password?
            </Link>

            <button type="submit" disabled={isSubmitting} className="auth-submit">
              {isSubmitting ? "Logging In..." : "Log in"}
            </button>
          </form>

          <p role="status" className="sr-only">
            {isSubmitting ? "Logging in. Please wait." : ""}
          </p>

          <p className="text-base leading-relaxed text-body">
            New to Calrizzler?{" "}
            <Link to="/register" className="auth-link">
              Create an account
            </Link>
          </p>
        </div>
      </section>
    </main>
  );
}
