// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";

import userEvent from "@testing-library/user-event";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { MemoryRouter, Route, Routes } from "react-router-dom";

import InviteUser from "./InviteUser.jsx";
import AcceptInvitation from "./AcceptInvitation.jsx";
import ForgotPassword from "./ForgotPassword.jsx";
import ResetPassword from "./ResetPassword.jsx";
import Login from "./Login.jsx";

import { apiFetch } from "../utils/api.js";

vi.mock("../utils/api.js", () => ({
  apiFetch: vi.fn(),
}));

const validPassword = "test-password-123";

const rateLimitError = {
  status: 429,
  code: "too_many_requests",
  message: "You have exceeded the rate limit. Please try again later.",
  retryAfterSeconds: 60,
};

function deferredRequest() {
  let resolve;

  const promise = new Promise((resolvePromise) => {
    resolve = resolvePromise;
  });

  return { promise, resolve };
}

function renderPage(component, path = "/") {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/" element={<h1>Login destination</h1>} />

        <Route path="/userdashboard" element={<h1>Dashboard destination</h1>} />

        <Route path="*" element={component} />
      </Routes>
    </MemoryRouter>
  );
}

function submitForm(buttonName) {
  const button = screen.getByRole("button", {
    name: buttonName,
  });

  fireEvent.submit(button.closest("form"));
}

async function fillInvitation(user, password = validPassword) {
  await user.type(screen.getByLabelText("First Name"), "Jane");

  await user.type(screen.getByLabelText("Last Name"), "Staff");

  await user.type(screen.getByLabelText("Password", { exact: true }), password);

  await user.type(screen.getByLabelText("Confirm Password"), password);
}

async function fillReset(user, password = validPassword) {
  await user.type(screen.getByLabelText("New Password", { exact: true }), password);

  await user.type(screen.getByLabelText("Confirm New Password"), password);
}

beforeEach(() => {
  apiFetch.mockReset();
  localStorage.clear();
});

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe("InviteUser", () => {
  it("sends a staff invitation and clears the email", async () => {
    const user = userEvent.setup();

    apiFetch.mockResolvedValue({ id: 1 });

    render(<InviteUser />);

    await user.type(screen.getByLabelText("Email"), "staff@example.com");

    await user.click(screen.getByRole("button", { name: "Send Invitation" }));

    expect(apiFetch).toHaveBeenCalledWith("/api/v1/user_invitations", {
      method: "POST",
      body: JSON.stringify({
        invitation: {
          email: "staff@example.com",
          role: "staff",
        },
      }),
    });

    expect(screen.getByRole("status").textContent).toContain("Invitation sent!");

    expect(screen.getByLabelText("Email").value).toBe("");
  });

  it("rejects a blank email without making a request", () => {
    render(<InviteUser />);

    submitForm("Send Invitation");

    expect(apiFetch).not.toHaveBeenCalled();

    expect(screen.getByRole("alert").textContent).toBe("Enter an email address.");
  });

  it.each([
    ["already has a pending invitation", "This email address already has a pending invitation."],
    ["has already been taken", "An account already exists for this email address."],
  ])("displays a friendly email error for %s", async (message, expected) => {
    const user = userEvent.setup();

    apiFetch.mockRejectedValue({
      status: 422,
      code: "validation_failed",
      validationErrors: [
        {
          field: "email",
          type: "invalid",
          message,
        },
      ],
    });

    render(<InviteUser />);

    await user.type(screen.getByLabelText("Email"), "staff@example.com");

    await user.click(screen.getByRole("button", { name: "Send Invitation" }));

    expect(screen.getByRole("alert").textContent).toBe(expected);

    expect(screen.getByLabelText("Email").value).toBe("staff@example.com");
  });

  it("allows retrying after invitation delivery fails", async () => {
    const user = userEvent.setup();

    apiFetch
      .mockRejectedValueOnce({
        status: 503,
        code: "invitation_delivery_failed",
        message: "We could not send the invitation. Please try again.",
      })
      .mockResolvedValueOnce({ id: 1 });

    render(<InviteUser />);

    await user.type(screen.getByLabelText("Email"), "staff@example.com");

    await user.click(screen.getByRole("button", { name: "Send Invitation" }));

    expect(screen.getByRole("alert").textContent).toContain("We could not send the invitation.");

    await user.click(screen.getByRole("button", { name: "Send Invitation" }));

    expect(apiFetch).toHaveBeenCalledTimes(2);
    expect(screen.getByRole("status").textContent).toContain("Invitation sent!");
  });

  it("prevents duplicate invitations and onboarding continuation while sending", async () => {
    const user = userEvent.setup();
    const request = deferredRequest();
    const onComplete = vi.fn();

    apiFetch.mockReturnValue(request.promise);

    render(<InviteUser onboarding onComplete={onComplete} />);

    await user.type(screen.getByLabelText("Email"), "staff@example.com");

    const form = screen.getByRole("button", { name: "Send Invitation" }).closest("form");

    act(() => {
      fireEvent.submit(form);
      fireEvent.submit(form);
    });

    expect(apiFetch).toHaveBeenCalledTimes(1);

    expect(screen.getByRole("button", { name: "Sending..." }).disabled).toBe(true);

    expect(screen.getByRole("button", { name: /Continue/ }).disabled).toBe(true);

    await act(async () => {
      request.resolve({ id: 1 });
    });

    await user.click(screen.getByRole("button", { name: /Continue/ }));

    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it("allows onboarding to continue without inviting staff", async () => {
    const user = userEvent.setup();
    const onComplete = vi.fn();

    render(<InviteUser onboarding onComplete={onComplete} />);

    await user.click(screen.getByRole("button", { name: /Continue/ }));

    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(apiFetch).not.toHaveBeenCalled();
  });
});

describe("AcceptInvitation", () => {
  const path = "/accept-invitation?token=invite-token";

  it("accepts an invitation and returns to login", async () => {
    const user = userEvent.setup();

    apiFetch.mockResolvedValue({ id: 2 });

    renderPage(<AcceptInvitation />, path);

    await fillInvitation(user);

    await user.click(screen.getByRole("button", { name: "Create Account" }));

    expect(apiFetch).toHaveBeenCalledWith("/api/v1/user_invitations/accept", {
      method: "POST",
      auth: false,
      body: JSON.stringify({
        token: "invite-token",
        user: {
          first_name: "Jane",
          last_name: "Staff",
          password: validPassword,
          password_confirmation: validPassword,
        },
      }),
    });

    expect(screen.getByRole("heading", { name: "Login destination" })).toBeTruthy();
  });

  it("displays recovery instructions when the token is missing", () => {
    renderPage(<AcceptInvitation />, "/accept-invitation");

    expect(screen.getByRole("heading", { name: "Invalid Invitation" })).toBeTruthy();

    expect(screen.queryByRole("button", { name: "Create Account" })).toBeNull();

    expect(apiFetch).not.toHaveBeenCalled();
  });

  it("requires a first name", () => {
    renderPage(<AcceptInvitation />, path);

    submitForm("Create Account");

    expect(screen.getByRole("alert").textContent).toBe("Enter your first name.");

    expect(apiFetch).not.toHaveBeenCalled();
  });

  it("requires a last name", async () => {
    const user = userEvent.setup();

    renderPage(<AcceptInvitation />, path);

    await user.type(screen.getByLabelText("First Name"), "Jane");

    submitForm("Create Account");

    expect(screen.getByRole("alert").textContent).toBe("Enter your last name.");

    expect(apiFetch).not.toHaveBeenCalled();
  });

  it("rejects passwords shorter than 15 characters", async () => {
    const user = userEvent.setup();

    renderPage(<AcceptInvitation />, path);

    await fillInvitation(user, "short");

    submitForm("Create Account");

    expect(screen.getByRole("alert").textContent).toBe("Password must be at least 15 characters.");

    expect(apiFetch).not.toHaveBeenCalled();
  });

  it("rejects mismatched passwords", async () => {
    const user = userEvent.setup();

    renderPage(<AcceptInvitation />, path);

    await fillInvitation(user);

    await user.clear(screen.getByLabelText("Confirm Password"));

    await user.type(screen.getByLabelText("Confirm Password"), "different-password");

    submitForm("Create Account");

    expect(screen.getByRole("alert").textContent).toBe("Passwords do not match.");

    expect(apiFetch).not.toHaveBeenCalled();
  });

  it("removes the form when an invitation is expired or consumed", async () => {
    const user = userEvent.setup();

    apiFetch.mockRejectedValue({
      status: 422,
      code: "invalid_invitation",
      message: "Invitation has expired or has already been accepted.",
    });

    renderPage(<AcceptInvitation />, path);

    await fillInvitation(user);

    await user.click(screen.getByRole("button", { name: "Create Account" }));

    expect(screen.getByRole("heading", { name: "Invalid Invitation" })).toBeTruthy();

    expect(screen.queryByRole("button", { name: "Create Account" })).toBeNull();

    expect(screen.getByText(/Contact your business owner/)).toBeTruthy();
  });

  it("prevents duplicate acceptance requests", async () => {
    const user = userEvent.setup();
    const request = deferredRequest();

    apiFetch.mockReturnValue(request.promise);

    renderPage(<AcceptInvitation />, path);

    await fillInvitation(user);

    const form = screen.getByRole("button", { name: "Create Account" }).closest("form");

    act(() => {
      fireEvent.submit(form);
      fireEvent.submit(form);
    });

    expect(apiFetch).toHaveBeenCalledTimes(1);

    expect(screen.getByRole("button", { name: "Creating Account..." }).disabled).toBe(true);

    await act(async () => {
      request.resolve({ id: 2 });
    });
  });
});

describe("ForgotPassword", () => {
  const genericMessage = "If an account exists for that email, password reset instructions have been sent.";

  it.each(["existing@example.com", "unknown@example.com", "inactive@example.com"])(
    "displays the same generic response for %s",
    async (email) => {
      const user = userEvent.setup();

      apiFetch.mockResolvedValue({
        message: genericMessage,
      });

      renderPage(<ForgotPassword />, "/forgot-password");

      await user.type(screen.getByLabelText("Email"), email);

      await user.click(screen.getByRole("button", { name: "Send Reset Link" }));

      expect(apiFetch).toHaveBeenCalledWith("/api/v1/password_resets", {
        method: "POST",
        auth: false,
        body: JSON.stringify({ email }),
      });

      expect(screen.getByRole("status").textContent).toBe(genericMessage);
    }
  );

  it("displays rate limit errors and allows retrying", async () => {
    const user = userEvent.setup();

    apiFetch.mockRejectedValue(rateLimitError);

    renderPage(<ForgotPassword />, "/forgot-password");

    await user.type(screen.getByLabelText("Email"), "staff@example.com");

    await user.click(screen.getByRole("button", { name: "Send Reset Link" }));

    expect(screen.getByRole("alert").textContent).toBe(rateLimitError.message);

    expect(screen.getByRole("button", { name: "Send Reset Link" }).disabled).toBe(false);
  });

  it("prevents duplicate reset requests", async () => {
    const user = userEvent.setup();
    const request = deferredRequest();

    apiFetch.mockReturnValue(request.promise);

    renderPage(<ForgotPassword />, "/forgot-password");

    await user.type(screen.getByLabelText("Email"), "staff@example.com");

    const form = screen.getByRole("button", { name: "Send Reset Link" }).closest("form");

    act(() => {
      fireEvent.submit(form);
      fireEvent.submit(form);
    });

    expect(apiFetch).toHaveBeenCalledTimes(1);

    expect(screen.getByRole("button", { name: "Sending..." }).disabled).toBe(true);

    await act(async () => {
      request.resolve({ message: genericMessage });
    });
  });
});

describe("ResetPassword", () => {
  const path = "/reset-password?token=reset-token";

  it("resets the password and removes the completed form", async () => {
    const user = userEvent.setup();

    apiFetch.mockResolvedValue({
      message: "Password has been reset successfully.",
    });

    renderPage(<ResetPassword />, path);

    await fillReset(user);

    await user.click(screen.getByRole("button", { name: "Reset Password" }));

    expect(apiFetch).toHaveBeenCalledWith("/api/v1/password_resets/confirm", {
      method: "POST",
      auth: false,
      body: JSON.stringify({
        token: "reset-token",
        password: validPassword,
        password_confirmation: validPassword,
      }),
    });

    expect(screen.getByRole("status").textContent).toBe("Password has been reset successfully.");

    expect(screen.queryByRole("button", { name: "Reset Password" })).toBeNull();
  });

  it("provides a recovery link when the token is missing", () => {
    renderPage(<ResetPassword />, "/reset-password");

    expect(
      screen
        .getByRole("link", {
          name: "Request a New Reset Link",
        })
        .getAttribute("href")
    ).toBe("/forgot-password");

    expect(apiFetch).not.toHaveBeenCalled();
  });

  it("rejects short passwords", async () => {
    const user = userEvent.setup();

    renderPage(<ResetPassword />, path);

    await fillReset(user, "short");

    submitForm("Reset Password");

    expect(screen.getByRole("alert").textContent).toBe("Password must be at least 15 characters.");

    expect(apiFetch).not.toHaveBeenCalled();
  });

  it("rejects mismatched passwords", async () => {
    const user = userEvent.setup();

    renderPage(<ResetPassword />, path);

    await fillReset(user);

    await user.clear(screen.getByLabelText("Confirm New Password"));

    await user.type(screen.getByLabelText("Confirm New Password"), "different-password");

    submitForm("Reset Password");

    expect(screen.getByRole("alert").textContent).toBe("Passwords do not match.");

    expect(apiFetch).not.toHaveBeenCalled();
  });

  it("provides recovery instructions for an expired or consumed token", async () => {
    const user = userEvent.setup();

    apiFetch.mockRejectedValue({
      status: 422,
      code: "invalid_token",
      message: "Invalid or expired password reset token.",
    });

    renderPage(<ResetPassword />, path);

    await fillReset(user);

    await user.click(screen.getByRole("button", { name: "Reset Password" }));

    expect(screen.getByRole("alert").textContent).toBe("Invalid or expired password reset token.");

    expect(
      screen.getByRole("link", {
        name: "Request a New Reset Link",
      })
    ).toBeTruthy();

    expect(screen.queryByRole("button", { name: "Reset Password" })).toBeNull();
  });

  it("preserves the form after rate limiting", async () => {
    const user = userEvent.setup();

    apiFetch.mockRejectedValue(rateLimitError);

    renderPage(<ResetPassword />, path);

    await fillReset(user);

    await user.click(screen.getByRole("button", { name: "Reset Password" }));

    expect(screen.getByRole("alert").textContent).toBe(rateLimitError.message);

    expect(screen.getByRole("button", { name: "Reset Password" }).disabled).toBe(false);
  });

  it("prevents duplicate password reset confirmations", async () => {
    const user = userEvent.setup();
    const request = deferredRequest();

    apiFetch.mockReturnValue(request.promise);

    renderPage(<ResetPassword />, path);

    await fillReset(user);

    const form = screen.getByRole("button", { name: "Reset Password" }).closest("form");

    act(() => {
      fireEvent.submit(form);
      fireEvent.submit(form);
    });

    expect(apiFetch).toHaveBeenCalledTimes(1);

    await act(async () => {
      request.resolve({
        message: "Password has been reset successfully.",
      });
    });
  });
});

describe("Login", () => {
  it("authenticates users with existing shorter passwords", async () => {
    const user = userEvent.setup();
    const setCurrentUser = vi.fn();

    const authenticatedUser = {
      id: 1,
      role: "owner",
    };

    apiFetch.mockResolvedValue({
      token: "test-token",
      user: authenticatedUser,
    });

    renderPage(<Login setCurrentUser={setCurrentUser} />, "/login");

    await user.type(screen.getByLabelText("Email"), "owner@example.com");

    await user.type(screen.getByLabelText("Password"), "old-password");

    await user.click(screen.getByRole("button", { name: "Log in" }));

    expect(apiFetch).toHaveBeenCalledWith("/api/v1/login", {
      method: "POST",
      auth: false,
      body: JSON.stringify({
        email: "owner@example.com",
        password: "old-password",
      }),
    });

    expect(localStorage.getItem("token")).toBe("test-token");

    expect(setCurrentUser).toHaveBeenCalledWith(authenticatedUser);

    expect(
      screen.getByRole("heading", {
        name: "Dashboard destination",
      })
    ).toBeTruthy();
  });

  it("displays authentication errors without storing a token", async () => {
    const user = userEvent.setup();
    const setCurrentUser = vi.fn();

    apiFetch.mockRejectedValue({
      status: 401,
      code: "invalid_credentials",
      message: "Invalid email or password.",
    });

    renderPage(<Login setCurrentUser={setCurrentUser} />, "/login");

    await user.type(screen.getByLabelText("Email"), "owner@example.com");

    await user.type(screen.getByLabelText("Password"), "incorrect");

    await user.click(screen.getByRole("button", { name: "Log in" }));

    expect(screen.getByRole("alert").textContent).toBe("Invalid email or password.");

    expect(localStorage.getItem("token")).toBeNull();
    expect(setCurrentUser).not.toHaveBeenCalled();
  });

  it("displays rate limit errors", async () => {
    const user = userEvent.setup();

    apiFetch.mockRejectedValue(rateLimitError);

    renderPage(<Login setCurrentUser={vi.fn()} />, "/login");

    await user.type(screen.getByLabelText("Email"), "owner@example.com");

    await user.type(screen.getByLabelText("Password"), validPassword);

    await user.click(screen.getByRole("button", { name: "Log in" }));

    expect(screen.getByRole("alert").textContent).toBe(rateLimitError.message);
  });

  it("prevents duplicate login requests", async () => {
    const user = userEvent.setup();
    const request = deferredRequest();

    apiFetch.mockReturnValue(request.promise);

    renderPage(<Login setCurrentUser={vi.fn()} />, "/login");

    await user.type(screen.getByLabelText("Email"), "owner@example.com");

    await user.type(screen.getByLabelText("Password"), validPassword);

    const form = screen.getByRole("button", { name: "Log in" }).closest("form");

    act(() => {
      fireEvent.submit(form);
      fireEvent.submit(form);
    });

    expect(apiFetch).toHaveBeenCalledTimes(1);

    expect(screen.getByRole("button", { name: "Logging In..." }).disabled).toBe(true);

    await act(async () => {
      request.resolve({
        token: "test-token",
        user: { id: 1, role: "owner" },
      });
    });
  });
});
