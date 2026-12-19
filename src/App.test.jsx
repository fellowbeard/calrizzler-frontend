// @vitest-environment jsdom

import { act, cleanup, render, screen, waitFor } from "@testing-library/react";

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

vi.mock("./components/AcceptInvitation.jsx", () => ({
  default: () => <h1>Accept Invitation</h1>,
}));

vi.mock("./components/ForgotPassword.jsx", () => ({
  default: () => <h1>Forgot Password</h1>,
}));

vi.mock("./components/ResetPassword.jsx", () => ({
  default: () => <h1>Reset Password</h1>,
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

const recoveryRoutes = [
  {
    path: "/accept-invitation?token=invite-token",
    pathname: "/accept-invitation",
    search: "?token=invite-token",
    heading: "Accept Invitation",
  },
  {
    path: "/forgot-password",
    pathname: "/forgot-password",
    search: "",
    heading: "Forgot Password",
  },
  {
    path: "/reset-password?token=reset-token",
    pathname: "/reset-password",
    search: "?token=reset-token",
    heading: "Reset Password",
  },
];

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
  sessionStorage.setItem("token", "test-token");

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

function deferredRequest() {
  let resolve;

  const promise = new Promise((resolvePromise) => {
    resolve = resolvePromise;
  });

  return { promise, resolve };
}

function CurrentLocation() {
  const location = useLocation();

  return (
    <>
      <output data-testid="current-location">{location.pathname}</output>

      <output data-testid="current-search">{location.search}</output>
    </>
  );
}

function renderApp(path = "/") {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
      <CurrentLocation />
    </MemoryRouter>
  );
}

function expectRecoveryPage(route) {
  expect(
    screen.getByRole("heading", {
      name: route.heading,
    })
  ).toBeTruthy();

  expect(screen.getByTestId("current-location").textContent).toBe(route.pathname);

  expect(screen.getByTestId("current-search").textContent).toBe(route.search);

  expect(
    screen.queryByRole("navigation", {
      name: "Main navigation",
    })
  ).toBeNull();
}

beforeEach(() => {
  sessionStorage.clear();
  vi.resetAllMocks();

  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  sessionStorage.clear();
});

describe("App onboarding routing", () => {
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

    expect(
      await screen.findByRole("heading", {
        name: "Spaces",
      })
    ).toBeTruthy();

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

describe("App public authentication routing", () => {
  it.each(recoveryRoutes)("allows logged-out users to access $pathname", (route) => {
    renderApp(route.path);

    expectRecoveryPage(route);

    expect(apiFetch).not.toHaveBeenCalled();
  });

  it.each(recoveryRoutes)("allows owners with incomplete onboarding to access $pathname", async (route) => {
    mockSession(owner, buildAccount(2));

    renderApp(route.path);

    await waitFor(() => {
      expect(apiFetch).toHaveBeenCalledWith("/api/v1/account");
    });

    await act(async () => {});

    expectRecoveryPage(route);

    expect(
      screen.queryByRole("heading", {
        name: "Business Hours",
      })
    ).toBeNull();

    expect(sessionStorage.getItem("token")).toBe("test-token");
  });

  it.each(recoveryRoutes)("renders $pathname while authentication restoration is pending", async (route) => {
    const request = deferredRequest();

    sessionStorage.setItem("token", "test-token");

    apiFetch.mockImplementation((url) => {
      if (url === "/api/v1/me") {
        return request.promise;
      }

      if (url === "/api/v1/account") {
        return Promise.resolve(buildAccount(2));
      }

      return Promise.reject(new Error(`Unexpected API request: ${url}`));
    });

    renderApp(route.path);

    expect(apiFetch).toHaveBeenCalledWith("/api/v1/me");

    expect(apiFetch).not.toHaveBeenCalledWith("/api/v1/account");

    expectRecoveryPage(route);

    await act(async () => {
      request.resolve(owner);
    });

    expect(apiFetch).toHaveBeenCalledWith("/api/v1/account");

    expectRecoveryPage(route);
  });

  it.each(recoveryRoutes)("preserves $pathname when account loading fails", async (route) => {
    sessionStorage.setItem("token", "test-token");

    apiFetch.mockImplementation((url) => {
      if (url === "/api/v1/me") {
        return Promise.resolve(owner);
      }

      if (url === "/api/v1/account") {
        return Promise.reject(new Error("Unable to load your business."));
      }

      return Promise.reject(new Error(`Unexpected API request: ${url}`));
    });

    renderApp(route.path);

    await waitFor(() => {
      expect(apiFetch).toHaveBeenCalledWith("/api/v1/account");
    });

    await act(async () => {});

    expectRecoveryPage(route);

    expect(
      screen.queryByRole("button", {
        name: "Try Again",
      })
    ).toBeNull();
  });
});

describe("App protected authentication routing", () => {
  it("prevents logged-out users from accessing the dashboard", () => {
    renderApp("/userdashboard");

    expect(screen.getByText("Please log in first.")).toBeTruthy();

    expect(
      screen.queryByRole("heading", {
        name: "User Dashboard",
      })
    ).toBeNull();

    expect(
      screen.queryByRole("navigation", {
        name: "Main navigation",
      })
    ).toBeNull();

    expect(apiFetch).not.toHaveBeenCalled();
  });

  it("prevents staff from accessing owner-only staff management", async () => {
    mockSession(staff, buildAccount(null));

    renderApp("/settings/staff");

    expect(await screen.findByText("You do not have permission to manage staff.")).toBeTruthy();

    expect(
      screen.queryByRole("heading", {
        name: "Staff Management",
      })
    ).toBeNull();

    expect(apiFetch).not.toHaveBeenCalledWith("/api/v1/users");
  });
});
