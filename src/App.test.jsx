// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, useLocation } from "react-router-dom";

import App from "./App.jsx";
import { apiFetch } from "./utils/api.js";

vi.mock("./utils/api.js", () => ({
  apiFetch: vi.fn(),
}));

vi.mock("./components/Login.jsx", () => ({
  default: () => <h1>Login</h1>,
}));

vi.mock("./components/UserDashboard.jsx", () => ({
  default: () => <h1>User Dashboard</h1>,
}));

vi.mock("./components/GooeyMenu.jsx", () => ({
  default: () => <nav aria-label="Main navigation" />,
}));

vi.mock("./components/BusinessInformation.jsx", () => ({
  default: () => <p>Business information form</p>,
}));

vi.mock("./components/BusinessHours.jsx", () => ({
  default: () => <p>Business hours form</p>,
}));

vi.mock("./components/ResourcesList.jsx", () => ({
  default: () => <p>Spaces list</p>,
}));

vi.mock("./components/ServicesList.jsx", () => ({
  default: () => <p>Services list</p>,
}));

vi.mock("./components/InviteUser.jsx", () => ({
  default: () => <p>Invitation form</p>,
}));

const owner = {
  id: 1,
  account_id: 10,
  first_name: "Jane",
  last_name: "Doe",
  role: "owner",
};

const staff = {
  ...owner,
  id: 2,
  role: "staff",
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

function mockSession(currentUser, currentAccount) {
  localStorage.setItem("token", "test-token");

  apiFetch.mockImplementation((url) => {
    if (url === "/api/v1/me") {
      return Promise.resolve(currentUser);
    }

    if (url === "/api/v1/account") {
      return Promise.resolve(currentAccount);
    }

    return Promise.reject(new Error(`Unexpected API request: ${url}`));
  });
}

function CurrentLocation() {
  const location = useLocation();

  return <output data-testid="current-location">{location.pathname}</output>;
}

function renderApp(path = "/") {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
      <CurrentLocation />
    </MemoryRouter>
  );
}

describe("App onboarding routing", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.resetAllMocks();
    vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it("redirects a new owner to the welcome screen", async () => {
    mockSession(owner, buildAccount(0));

    renderApp("/userdashboard");

    expect(
      await screen.findByRole("heading", {
        name: "Welcome to Calrizzler, Jane!",
      })
    ).toBeTruthy();

    expect(screen.getByTestId("current-location").textContent).toBe("/onboarding");

    expect(
      screen.queryByRole("navigation", {
        name: "Main navigation",
      })
    ).toBeNull();
  });

  it("restores incomplete onboarding at the saved step", async () => {
    mockSession(owner, buildAccount(2));

    renderApp("/");

    expect(
      await screen.findByRole("heading", {
        name: "Business Hours",
      })
    ).toBeTruthy();

    expect(screen.getByText("Step 3 of 7")).toBeTruthy();

    expect(screen.getByTestId("current-location").textContent).toBe("/onboarding");
  });

  it("prevents incomplete owners from bypassing onboarding", async () => {
    mockSession(owner, buildAccount(3));

    renderApp("/appointments");

    expect(await screen.findByRole("heading", { name: "Spaces" })).toBeTruthy();

    expect(screen.getByTestId("current-location").textContent).toBe("/onboarding");
  });

  it("redirects completed accounts away from onboarding", async () => {
    mockSession(owner, buildAccount(null));

    renderApp("/onboarding");

    expect(
      await screen.findByRole("heading", {
        name: "User Dashboard",
      })
    ).toBeTruthy();

    expect(screen.getByTestId("current-location").textContent).toBe("/userdashboard");

    expect(
      screen.getByRole("navigation", {
        name: "Main navigation",
      })
    ).toBeTruthy();
  });

  it("allows existing accounts to bypass onboarding", async () => {
    mockSession(owner, buildAccount(null));

    renderApp("/");

    expect(
      await screen.findByRole("heading", {
        name: "User Dashboard",
      })
    ).toBeTruthy();

    expect(screen.getByTestId("current-location").textContent).toBe("/userdashboard");
  });

  it("allows staff to bypass their account's incomplete onboarding", async () => {
    mockSession(staff, buildAccount(3));

    renderApp("/onboarding");

    expect(
      await screen.findByRole("heading", {
        name: "User Dashboard",
      })
    ).toBeTruthy();

    expect(screen.getByTestId("current-location").textContent).toBe("/userdashboard");
  });

  it("redirects to the dashboard after successful onboarding completion", async () => {
    const user = userEvent.setup();

    mockSession(owner, buildAccount(6));

    apiFetch.mockImplementation((url) => {
      if (url === "/api/v1/me") {
        return Promise.resolve(owner);
      }

      if (url === "/api/v1/account") {
        return Promise.resolve(buildAccount(6));
      }

      if (url === "/api/v1/account/advance_onboarding") {
        return Promise.resolve(buildAccount(null));
      }

      return Promise.reject(new Error(`Unexpected API request: ${url}`));
    });

    renderApp("/onboarding");

    await user.click(
      await screen.findByRole("button", {
        name: /Go to My Dashboard/,
      })
    );

    expect(
      await screen.findByRole("heading", {
        name: "User Dashboard",
      })
    ).toBeTruthy();

    expect(screen.getByTestId("current-location").textContent).toBe("/userdashboard");

    expect(apiFetch).toHaveBeenCalledWith("/api/v1/account/advance_onboarding", {
      method: "PATCH",
      body: JSON.stringify({ current_step: 6 }),
    });
  });
});
