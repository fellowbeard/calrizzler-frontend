// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from "vitest";
import { apiFetch } from "./api.js";

const jsonResponse = (body, options = {}) =>
  new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
    ...options,
  });

describe("apiFetch", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    sessionStorage.clear();
  });

  it("adds authentication headers and returns JSON", async () => {
    sessionStorage.setItem("token", "test-token");

    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse({ ok: true })));

    await expect(apiFetch("/api/v1/dashboard")).resolves.toEqual({
      ok: true,
    });

    const [url, options] = fetch.mock.calls[0];

    expect(url).toBe("/api/v1/dashboard");
    expect(options.headers.get("Authorization")).toBe("Bearer test-token");
    expect(options.headers.get("Content-Type")).toBe("application/json");
  });

  it("allows public requests to omit authentication", async () => {
    sessionStorage.setItem("token", "test-token");

    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse({ token: "abc" })));

    await apiFetch("/api/v1/login", {
      method: "POST",
      auth: false,
    });

    const [, options] = fetch.mock.calls[0];

    expect(options.headers.get("Authorization")).toBeNull();
    expect(options.headers.get("Content-Type")).toBe("application/json");
  });

  it("normalizes API validation errors for forms", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse(
          {
            error: {
              code: "validation_failed",
              message: "Validation failed.",
              details: {
                first_name: ["First name can't be blank"],
              },
            },
          },
          { status: 422 }
        )
      )
    );

    await expect(apiFetch("/api/v1/clients", { method: "POST" })).rejects.toEqual(
      expect.objectContaining({
        status: 422,
        code: "validation_failed",
        validationErrors: [
          {
            field: "first_name",
            type: "invalid",
            message: "First name can't be blank",
          },
        ],
      })
    );
  });

  it("uses the HTTP status text when the server returns no JSON", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response("", {
          status: 503,
          statusText: "Unavailable",
        })
      )
    );

    await expect(apiFetch("/api/v1/dashboard")).rejects.toEqual(
      expect.objectContaining({
        status: 503,
        code: "request_failed",
        message: "Unavailable",
      })
    );
  });

  it("normalizes flat Rack Attack rate limit responses", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse(
          {
            error: "too_many_requests",
            message: "You have exceeded the rate limit. Please try again later.",
            retry_after_seconds: 120,
          },
          { status: 429 }
        )
      )
    );

    await expect(
      apiFetch("/api/v1/password_resets", {
        method: "POST",
        auth: false,
      })
    ).rejects.toEqual(
      expect.objectContaining({
        status: 429,
        code: "too_many_requests",
        message: "You have exceeded the rate limit. Please try again later.",
        retryAfterSeconds: 120,
        validationErrors: [],
      })
    );
  });

  it("reads the Retry-After header when the response body omits it", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse(
          { error: "too_many_requests" },
          {
            status: 429,
            headers: {
              "Content-Type": "application/json",
              "Retry-After": "60",
            },
          }
        )
      )
    );

    await expect(apiFetch("/api/v1/login")).rejects.toEqual(
      expect.objectContaining({
        retryAfterSeconds: 60,
      })
    );
  });

  it("provides a friendly fallback for an empty rate limit response", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 429 })));

    await expect(apiFetch("/api/v1/login")).rejects.toEqual(
      expect.objectContaining({
        status: 429,
        code: "too_many_requests",
        message: "Too many requests. Please try again later.",
        retryAfterSeconds: null,
      })
    );
  });

  it("ignores invalid retry intervals", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse(
          {
            error: "too_many_requests",
            retry_after_seconds: -10,
          },
          { status: 429 }
        )
      )
    );

    await expect(apiFetch("/api/v1/login")).rejects.toEqual(
      expect.objectContaining({
        retryAfterSeconds: null,
      })
    );
  });

  it("preserves structured invitation delivery errors", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse(
          {
            error: {
              code: "invitation_delivery_failed",
              message: "We could not send the invitation. Please try again.",
            },
          },
          { status: 503 }
        )
      )
    );

    await expect(apiFetch("/api/v1/user_invitations")).rejects.toEqual(
      expect.objectContaining({
        status: 503,
        code: "invitation_delivery_failed",
        message: "We could not send the invitation. Please try again.",
        validationErrors: [],
      })
    );
  });

  it("preserves structured validation error types", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse(
          {
            error: {
              code: "validation_failed",
              message: "Validation failed.",
              details: {
                email: [
                  {
                    type: "taken",
                    message: "has already been taken",
                  },
                ],
              },
            },
          },
          { status: 422 }
        )
      )
    );

    await expect(apiFetch("/api/v1/user_invitations")).rejects.toEqual(
      expect.objectContaining({
        validationErrors: [
          {
            field: "email",
            type: "taken",
            message: "has already been taken",
          },
        ],
      })
    );
  });

  it("does not set Content-Type manually for avatar uploads", async () => {
    sessionStorage.setItem("token", "test-token");

    const formData = new FormData();

    formData.append(
      "user[avatar]",
      new File(["avatar"], "avatar.png", {
        type: "image/png",
      })
    );

    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse({ id: 1 })));

    await apiFetch("/api/v1/users/1", {
      method: "PATCH",
      body: formData,
    });

    const [, options] = fetch.mock.calls[0];

    expect(options.headers.get("Content-Type")).toBeNull();
    expect(options.headers.get("Authorization")).toBe("Bearer test-token");
    expect(options.body).toBe(formData);
  });

  it("handles successful empty responses", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 204 })));

    await expect(apiFetch("/api/v1/users/1", { method: "DELETE" })).resolves.toBeNull();
  });
});
