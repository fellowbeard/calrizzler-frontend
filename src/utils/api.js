import { authHeaders } from "./auth.js";

export async function apiFetch(url, options = {}) {
  const useAuth = options.auth !== false;
  const isFormData = options.body instanceof FormData;

  const headers = new Headers({
    ...(useAuth ? authHeaders() : { "Content-Type": "application/json" }),
    ...(options.headers || {}),
  });

  if (isFormData) {
    headers.delete("Content-Type");
  }

  const response = await fetch(url, {
    ...options,
    headers,
  });

  const data = await parseJson(response);

  if (!response.ok) {
    throw buildApiError(response, data);
  }

  return data;
}

async function parseJson(response) {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

// Supports both structured Rails errors and flat Rack::Attack errors.
function buildApiError(response, data) {
  const error = data?.error;
  const structuredError = error && typeof error === "object";
  const details = structuredError ? (error.details ?? null) : null;

  const code =
    (structuredError ? error.code : error) || (response.status === 429 ? "too_many_requests" : "request_failed");

  const message =
    (structuredError ? error.message : data?.message) ||
    (response.status === 429 ? "Too many requests. Please try again later." : response.statusText || "Request failed.");

  const retryAfter = data?.retry_after_seconds ?? response.headers.get("Retry-After");

  const retryAfterSeconds =
    retryAfter !== null && retryAfter !== undefined && Number.isFinite(Number(retryAfter)) && Number(retryAfter) >= 0
      ? Number(retryAfter)
      : null;

  return {
    status: response.status,
    code,
    message,
    details,
    validationErrors: normalizeValidationErrors(details),
    retryAfterSeconds,
  };
}

function normalizeValidationErrors(details) {
  if (!details || typeof details !== "object" || Array.isArray(details)) {
    return [];
  }

  return Object.entries(details).flatMap(([field, entries]) => {
    const list = Array.isArray(entries) ? entries : [entries];

    return list.map((entry) => {
      if (entry && typeof entry === "object" && "message" in entry) {
        return {
          field,
          type: entry.type || "invalid",
          message: entry.message,
        };
      }

      return {
        field,
        type: "invalid",
        message: String(entry),
      };
    });
  });
}
