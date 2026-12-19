// @vitest-environment jsdom

import { beforeEach, describe, expect, it } from "vitest";
import { authHeaders, getToken, removeToken, setToken } from "./auth.js";

describe("auth utilities", () => {
  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
  });

  it("keeps the token in tab-scoped sessionStorage, not localStorage", () => {
    localStorage.setItem("token", "stale-token");

    setToken("token-123");

    expect(sessionStorage.getItem("token")).toBe("token-123");
    expect(localStorage.getItem("token")).toBeNull();
  });

  it("does not read a token persisted in localStorage", () => {
    localStorage.setItem("token", "stale-token");

    expect(getToken()).toBeNull();
  });

  it("stores and reads the authentication token", () => {
    setToken("token-123");

    expect(getToken()).toBe("token-123");
    expect(authHeaders()).toEqual({
      "Content-Type": "application/json",
      Authorization: "Bearer token-123",
    });
  });

  it("removes the authentication token", () => {
    setToken("token-123");

    removeToken();

    expect(getToken()).toBeNull();
  });
});
