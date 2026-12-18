// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";

import userEvent from "@testing-library/user-event";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import MyProfile from "./MyProfile.jsx";
import { apiFetch } from "../utils/api.js";

vi.mock("../utils/api.js", () => ({
  apiFetch: vi.fn(),
}));

const currentUser = {
  id: 1,
  account_id: 10,
  role: "owner",
  first_name: "Jane",
  last_name: "Doe",
  email: "jane@example.com",
  phone: "5045551234",
  bio: "Business owner",
  avatar_url: null,
};

const currentPassword = "test-password-123";
const newPassword = "new-test-password-123";

function deferredRequest() {
  let resolve;

  const promise = new Promise((resolvePromise) => {
    resolve = resolvePromise;
  });

  return { promise, resolve };
}

async function renderProfile() {
  const setCurrentUser = vi.fn();

  apiFetch.mockResolvedValueOnce(currentUser);

  render(<MyProfile currentUser={currentUser} setCurrentUser={setCurrentUser} />);

  await screen.findByRole("heading", {
    name: "My Profile",
  });

  return { setCurrentUser };
}

async function fillPasswords(user, password = newPassword, confirmation = password) {
  await user.type(screen.getByLabelText("Current Password"), currentPassword);

  await user.type(screen.getByLabelText("New Password", { exact: true }), password);

  await user.type(screen.getByLabelText("Confirm New Password"), confirmation);
}

function submitPasswordForm() {
  fireEvent.submit(screen.getByRole("button", { name: "Change Password" }).closest("form"));
}

beforeEach(() => {
  apiFetch.mockReset();
});

afterEach(() => {
  cleanup();
});

describe("MyProfile", () => {
  it("loads existing profile information", async () => {
    await renderProfile();

    expect(apiFetch).toHaveBeenCalledWith("/api/v1/me");

    expect(screen.getByLabelText("First Name").value).toBe("Jane");

    expect(screen.getByLabelText("Last Name").value).toBe("Doe");

    expect(screen.getByLabelText("Email").value).toBe("jane@example.com");

    expect(screen.getByLabelText("Bio").value).toBe("Business owner");
  });

  it("saves profile information and displays normalized values", async () => {
    const user = userEvent.setup();
    const { setCurrentUser } = await renderProfile();

    const updatedUser = {
      ...currentUser,
      first_name: "Janet",
    };

    apiFetch.mockResolvedValueOnce(updatedUser);

    await user.clear(screen.getByLabelText("First Name"));

    await user.type(screen.getByLabelText("First Name"), "janet");

    await user.click(screen.getByRole("button", { name: "Save Profile" }));

    const [url, options] = apiFetch.mock.calls[1];

    expect(url).toBe("/api/v1/users/1");
    expect(options.method).toBe("PATCH");

    expect(options.body.get("user[first_name]")).toBe("janet");

    expect(setCurrentUser).toHaveBeenCalledWith(updatedUser);

    expect(screen.getByLabelText("First Name").value).toBe("Janet");

    expect(screen.getByRole("status").textContent).toBe("Profile updated successfully.");
  });

  it("uploads an avatar and clears the file input after success", async () => {
    const user = userEvent.setup();

    await renderProfile();

    const avatar = new File(["avatar"], "avatar.png", {
      type: "image/png",
    });

    const avatarUrl = "https://example.com/avatar.png";

    apiFetch.mockResolvedValueOnce({
      ...currentUser,
      avatar_url: avatarUrl,
    });

    const input = screen.getByLabelText("Profile Photo");

    await user.upload(input, avatar);

    await user.click(screen.getByRole("button", { name: "Save Profile" }));

    const [, options] = apiFetch.mock.calls[1];

    expect(options.body.get("user[avatar]").name).toBe("avatar.png");

    expect(input.value).toBe("");

    expect(
      screen
        .getByRole("img", {
          name: "Your profile avatar",
        })
        .getAttribute("src")
    ).toBe(avatarUrl);
  });

  it("requires the current password", async () => {
    await renderProfile();

    submitPasswordForm();

    expect(screen.getByRole("alert").textContent).toBe("Enter your current password.");

    expect(apiFetch).toHaveBeenCalledTimes(1);
  });

  it("rejects new passwords shorter than 15 characters", async () => {
    const user = userEvent.setup();

    await renderProfile();

    await fillPasswords(user, "short");

    submitPasswordForm();

    expect(screen.getByRole("alert").textContent).toBe("Password must be at least 15 characters.");

    expect(apiFetch).toHaveBeenCalledTimes(1);
  });

  it("rejects mismatched new passwords", async () => {
    const user = userEvent.setup();

    await renderProfile();

    await fillPasswords(user, newPassword, "different-password");

    submitPasswordForm();

    expect(screen.getByRole("alert").textContent).toBe("Passwords do not match.");

    expect(apiFetch).toHaveBeenCalledTimes(1);
  });

  it("changes the password and clears all password fields", async () => {
    const user = userEvent.setup();

    await renderProfile();

    apiFetch.mockResolvedValueOnce(currentUser);

    await fillPasswords(user);

    await user.click(screen.getByRole("button", { name: "Change Password" }));

    expect(apiFetch).toHaveBeenLastCalledWith("/api/v1/users/1", {
      method: "PATCH",
      body: JSON.stringify({
        user: {
          current_password: currentPassword,
          password: newPassword,
          password_confirmation: newPassword,
        },
      }),
    });

    expect(screen.getByRole("status").textContent).toContain("Password updated successfully.");

    expect(screen.getByLabelText("Current Password").value).toBe("");

    expect(screen.getByLabelText("New Password", { exact: true }).value).toBe("");

    expect(screen.getByLabelText("Confirm New Password").value).toBe("");
  });

  it("displays incorrect current password errors and allows retrying", async () => {
    const user = userEvent.setup();

    await renderProfile();

    apiFetch
      .mockRejectedValueOnce({
        status: 422,
        code: "invalid_current_password",
        message: "Current password is incorrect.",
      })
      .mockResolvedValueOnce(currentUser);

    await fillPasswords(user);

    await user.click(screen.getByRole("button", { name: "Change Password" }));

    expect(screen.getByRole("alert").textContent).toBe("Current password is incorrect.");

    await user.click(screen.getByRole("button", { name: "Change Password" }));

    expect(screen.queryByRole("alert")).toBeNull();

    expect(screen.getByRole("status").textContent).toContain("Password updated successfully.");

    expect(apiFetch).toHaveBeenCalledTimes(3);
  });

  it("prevents password submissions while a profile update is pending", async () => {
    const user = userEvent.setup();
    const request = deferredRequest();

    await renderProfile();

    await fillPasswords(user);

    apiFetch.mockReturnValueOnce(request.promise);

    const profileForm = screen.getByRole("button", { name: "Save Profile" }).closest("form");

    const passwordForm = screen.getByRole("button", { name: "Change Password" }).closest("form");

    act(() => {
      fireEvent.submit(profileForm);
      fireEvent.submit(profileForm);
      fireEvent.submit(passwordForm);
    });

    expect(apiFetch).toHaveBeenCalledTimes(2);

    expect(screen.getByRole("button", { name: "Saving..." }).disabled).toBe(true);

    expect(screen.getByRole("button", { name: "Change Password" }).disabled).toBe(true);

    expect(screen.getByLabelText("Current Password").disabled).toBe(true);

    await act(async () => {
      request.resolve(currentUser);
    });

    expect(screen.getByRole("button", { name: "Change Password" }).disabled).toBe(false);
  });

  it("prevents profile submissions while a password change is pending", async () => {
    const user = userEvent.setup();
    const request = deferredRequest();

    await renderProfile();

    await fillPasswords(user);

    apiFetch.mockReturnValueOnce(request.promise);

    const profileForm = screen.getByRole("button", { name: "Save Profile" }).closest("form");

    const passwordForm = screen.getByRole("button", { name: "Change Password" }).closest("form");

    act(() => {
      fireEvent.submit(passwordForm);
      fireEvent.submit(passwordForm);
      fireEvent.submit(profileForm);
    });

    expect(apiFetch).toHaveBeenCalledTimes(2);

    expect(screen.getByRole("button", { name: "Save Profile" }).disabled).toBe(true);

    expect(screen.getByLabelText("First Name").disabled).toBe(true);

    await act(async () => {
      request.resolve(currentUser);
    });

    expect(screen.getByRole("button", { name: "Save Profile" }).disabled).toBe(false);
  });

  it("releases the shared submission lock after a failed profile update", async () => {
    const user = userEvent.setup();

    await renderProfile();

    apiFetch.mockRejectedValueOnce({
      status: 422,
      code: "validation_failed",
      validationErrors: [
        {
          field: "email",
          message: "Email has already been taken.",
        },
      ],
    });

    await user.click(screen.getByRole("button", { name: "Save Profile" }));

    expect(screen.getByRole("alert").textContent).toBe("Email has already been taken.");

    expect(screen.getByRole("button", { name: "Save Profile" }).disabled).toBe(false);

    expect(screen.getByRole("button", { name: "Change Password" }).disabled).toBe(false);
  });
});
