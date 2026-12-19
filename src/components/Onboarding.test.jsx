// @vitest-environment jsdom

import { act, cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";

import Onboarding from "./Onboarding.jsx";
import { apiFetch } from "../utils/api.js";

vi.mock("../utils/api.js", () => ({
  apiFetch: vi.fn(),
}));

vi.mock("./BusinessInformation.jsx", () => ({
  default: ({ onComplete }) => <button onClick={onComplete}>Save Business Information</button>,
}));

vi.mock("./BusinessHours.jsx", () => ({
  default: ({ onComplete }) => <button onClick={onComplete}>Save Business Hours</button>,
}));

vi.mock("./ResourcesList.jsx", () => ({
  default: ({ onComplete }) => <button onClick={onComplete}>Continue Spaces</button>,
}));

vi.mock("./ServicesList.jsx", () => ({
  default: ({ onComplete }) => <button onClick={onComplete}>Continue Services</button>,
}));

vi.mock("./InviteUser.jsx", () => ({
  default: ({ onComplete }) => <button onClick={onComplete}>Continue Invitations</button>,
}));

const currentUser = {
  id: 1,
  account_id: 10,
  first_name: "Jane",
  last_name: "Doe",
  role: "owner",
};

function buildAccount(step) {
  return {
    id: 10,
    business_name: "Jane's Business",
    timezone: "America/Chicago",
    onboarding_step: step,
    onboarding_required: step !== null,
  };
}

function renderOnboarding(step = 0) {
  const setCurrentAccount = vi.fn();
  const setCurrentUser = vi.fn();

  render(
    <MemoryRouter>
      <Onboarding
        currentUser={currentUser}
        currentAccount={buildAccount(step)}
        setCurrentAccount={setCurrentAccount}
        setCurrentUser={setCurrentUser}
      />
    </MemoryRouter>
  );

  return { setCurrentAccount, setCurrentUser };
}

describe("Onboarding", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    sessionStorage.clear();
  });

  it("shows the welcome screen for a new account", () => {
    renderOnboarding();

    expect(
      screen.getByRole("heading", {
        name: "Welcome to Calrizzler, Jane!",
      })
    ).toBeTruthy();

    expect(screen.getByText("Step 1 of 7")).toBeTruthy();
    expect(screen.getByText("Jane's Business")).toBeTruthy();
    expect(apiFetch).not.toHaveBeenCalled();
  });

  it("advances onboarding through the account endpoint", async () => {
    const user = userEvent.setup();
    const nextAccount = buildAccount(1);

    apiFetch.mockResolvedValue(nextAccount);

    const { setCurrentAccount } = renderOnboarding();

    await user.click(screen.getByRole("button", { name: /Let's Get Started/ }));

    expect(apiFetch).toHaveBeenCalledWith("/api/v1/account/advance_onboarding", {
      method: "PATCH",
      body: JSON.stringify({ current_step: 0 }),
    });

    expect(setCurrentAccount).toHaveBeenCalledWith(nextAccount);
  });

  it("renders the saved onboarding step instead of restarting", () => {
    renderOnboarding(2);

    expect(screen.getByRole("heading", { name: "Business Hours" })).toBeTruthy();

    expect(screen.getByText("Step 3 of 7")).toBeTruthy();

    expect(
      screen.queryByRole("heading", {
        name: "Welcome to Calrizzler, Jane!",
      })
    ).toBeNull();
  });

  it.each([
    [1, "Save Business Information"],
    [2, "Save Business Hours"],
    [3, "Continue Spaces"],
    [4, "Continue Services"],
    [5, "Continue Invitations"],
  ])("advances saved onboarding step %i", async (step, buttonName) => {
    const user = userEvent.setup();
    const nextAccount = buildAccount(step + 1);

    apiFetch.mockResolvedValue(nextAccount);

    const { setCurrentAccount } = renderOnboarding(step);

    await user.click(screen.getByRole("button", { name: buttonName }));

    expect(apiFetch).toHaveBeenCalledWith("/api/v1/account/advance_onboarding", {
      method: "PATCH",
      body: JSON.stringify({ current_step: step }),
    });

    expect(setCurrentAccount).toHaveBeenCalledWith(nextAccount);
  });

  it("displays an advancement error and allows retrying", async () => {
    const user = userEvent.setup();
    const nextAccount = buildAccount(1);

    apiFetch.mockRejectedValueOnce(new Error("Server unavailable.")).mockResolvedValueOnce(nextAccount);

    const { setCurrentAccount } = renderOnboarding();

    await user.click(screen.getByRole("button", { name: /Let's Get Started/ }));

    expect((await screen.findByRole("alert")).textContent).toBe("Server unavailable.");

    expect(setCurrentAccount).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Retry Continue" }));

    expect(apiFetch).toHaveBeenCalledTimes(2);
    expect(setCurrentAccount).toHaveBeenCalledWith(nextAccount);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("prevents duplicate advancement requests while saving", async () => {
    const user = userEvent.setup();
    const nextAccount = buildAccount(1);

    let resolveRequest;

    apiFetch.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveRequest = resolve;
        })
    );

    const { setCurrentAccount } = renderOnboarding();

    const continueButton = screen.getByRole("button", {
      name: /Let's Get Started/,
    });

    await user.dblClick(continueButton);

    expect(apiFetch).toHaveBeenCalledTimes(1);
    expect(continueButton.disabled).toBe(true);

    expect(screen.getByText("Saving your progress...")).toBeTruthy();

    await act(async () => {
      resolveRequest(nextAccount);
    });

    expect(setCurrentAccount).toHaveBeenCalledWith(nextAccount);
  });

  it("refreshes account state when onboarding progress has changed", async () => {
    const user = userEvent.setup();
    const updatedAccount = buildAccount(2);

    apiFetch
      .mockRejectedValueOnce({
        code: "onboarding_step_mismatch",
        message: "Your onboarding progress has changed.",
      })
      .mockResolvedValueOnce(updatedAccount);

    const { setCurrentAccount } = renderOnboarding(1);

    await user.click(
      screen.getByRole("button", {
        name: "Save Business Information",
      })
    );

    expect(apiFetch).toHaveBeenCalledWith("/api/v1/account");

    expect(setCurrentAccount).toHaveBeenCalledWith(updatedAccount);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("persists onboarding completion before entering the dashboard", async () => {
    const user = userEvent.setup();
    const completedAccount = buildAccount(null);

    apiFetch.mockResolvedValue(completedAccount);

    const { setCurrentAccount } = renderOnboarding(6);

    expect(screen.getByRole("heading", { name: "You're All Set!" })).toBeTruthy();

    await user.click(screen.getByRole("button", { name: /Go to My Dashboard/ }));

    expect(apiFetch).toHaveBeenCalledWith("/api/v1/account/advance_onboarding", {
      method: "PATCH",
      body: JSON.stringify({ current_step: 6 }),
    });

    expect(setCurrentAccount).toHaveBeenCalledWith(completedAccount);
  });

  it("logs out without changing saved onboarding progress", async () => {
    const user = userEvent.setup();

    sessionStorage.setItem("token", "test-token");

    const { setCurrentUser, setCurrentAccount } = renderOnboarding(2);

    await user.click(screen.getByRole("button", { name: "Log Out" }));

    expect(sessionStorage.getItem("token")).toBeNull();
    expect(setCurrentUser).toHaveBeenCalledWith(null);
    expect(setCurrentAccount).toHaveBeenCalledWith(null);
    expect(apiFetch).not.toHaveBeenCalled();
  });
});
