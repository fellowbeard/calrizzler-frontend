import { useRef, useState } from "react";

import { apiFetch } from "../../utils/api.js";
import { formatDuration } from "../../utils/duration.js";

const MINUTE_OPTIONS = Array.from({ length: 60 }, (_, index) => index);

const BLANK_SERVICE = {
  title: "",
  description: "",
  duration_minutes: 0,
  price: "",
};

const FIELD_LABELS = {
  title: "Service name",
  price: "Price",
  duration_minutes: "Duration",
  description: "Description",
};

function formatServiceError(requestError) {
  const messages = (requestError.validationErrors ?? [])
    .filter(({ message }) => typeof message === "string" && message.trim())
    .map(({ field, message }) => {
      if (field === "title" && message === "has already been taken") {
        return "A service with that name already exists.";
      }

      if (field === "title" && message.includes("blank")) {
        return "Service name can't be blank.";
      }

      if (field === "base" || !field) {
        return message;
      }

      const label = FIELD_LABELS[field] || field.replaceAll("_", " ");

      return `${label}: ${message}`;
    });

  return [...new Set(messages)].join("; ") || requestError.message || "Service could not be saved.";
}

export default function ServiceForm({ existingService = null, onServiceCreated, onServiceUpdated, onServiceDeleted }) {
  const isEditing = Boolean(existingService);

  const [service, setService] = useState({
    title: existingService?.title ?? "",
    description: existingService?.description ?? "",
    duration_minutes: Number(existingService?.duration_minutes ?? 0),
    price: String(existingService?.price ?? ""),
  });

  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [isSaving, setIsSaving] = useState(false);

  const savingRef = useRef(false);
  const titleRef = useRef(null);
  const priceRef = useRef(null);

  const durationHours = Math.floor(service.duration_minutes / 60);
  const durationMinutes = service.duration_minutes % 60;

  const hourOptions = Array.from({ length: Math.max(12, durationHours) + 1 }, (_, index) => index);

  function clearFieldError(field) {
    setFieldErrors((previous) => ({
      ...previous,
      [field]: undefined,
    }));

    setError("");
  }

  function handleChange(event) {
    const { name, value } = event.target;

    setService((previous) => ({
      ...previous,
      [name]: value,
    }));

    clearFieldError(name);
  }

  function handleDurationChange(hours, minutes) {
    setService((previous) => ({
      ...previous,
      duration_minutes: hours * 60 + minutes,
    }));

    clearFieldError("duration_minutes");
  }

  function validateForm() {
    const errors = {};
    const normalizedPrice = service.price.trim();

    if (!service.title.trim()) {
      errors.title = "Service name can't be blank.";
    }

    if (!normalizedPrice) {
      errors.price = "Price is required.";
    } else if (!/^\d+(\.\d{1,2})?$/.test(normalizedPrice) || !Number.isFinite(Number(normalizedPrice))) {
      errors.price = "Please enter a valid price (e.g. 25.00).";
    }

    if (!Number.isInteger(service.duration_minutes) || service.duration_minutes <= 0) {
      errors.duration_minutes = "Duration must be greater than 0 minutes.";
    }

    setFieldErrors(errors);

    if (errors.title) {
      titleRef.current?.focus();
    } else if (errors.price) {
      priceRef.current?.focus();
    }

    return Object.keys(errors).length === 0;
  }

  async function handleSubmit(event) {
    event.preventDefault();

    if (savingRef.current) return;

    setError("");

    if (!validateForm()) return;

    savingRef.current = true;
    setIsSaving(true);

    const url = isEditing ? `/api/v1/services/${existingService.id}` : "/api/v1/services";

    const method = isEditing ? "PATCH" : "POST";

    try {
      const savedService = await apiFetch(url, {
        method,
        body: JSON.stringify({
          service: {
            title: service.title.trim(),
            description: service.description.trim(),
            duration_minutes: service.duration_minutes,
            price: Number(service.price),
          },
        }),
      });

      if (isEditing) {
        onServiceUpdated?.(savedService);
      } else {
        onServiceCreated?.(savedService);
        setService(BLANK_SERVICE);
        setFieldErrors({});
      }
    } catch (requestError) {
      setError(formatServiceError(requestError));
    } finally {
      savingRef.current = false;
      setIsSaving(false);
    }
  }

  async function handleDelete() {
    if (!existingService || savingRef.current) return;

    savingRef.current = true;
    setIsSaving(true);
    setError("");

    try {
      await apiFetch(`/api/v1/services/${existingService.id}`, {
        method: "DELETE",
      });

      onServiceDeleted?.(existingService.id);
      setService(BLANK_SERVICE);
      setFieldErrors({});
    } catch (requestError) {
      setError(requestError.message || "Service could not be archived.");
    } finally {
      savingRef.current = false;
      setIsSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <h3>{isEditing ? "Edit Service" : "New Service"}</h3>

      <div>
        <label htmlFor="service-title">Service Name</label>

        <input
          ref={titleRef}
          id="service-title"
          name="title"
          value={service.title}
          onChange={handleChange}
          disabled={isSaving}
          aria-invalid={Boolean(fieldErrors.title)}
          aria-describedby={fieldErrors.title ? "service-title-error" : undefined}
        />

        {fieldErrors.title && (
          <p id="service-title-error" className="error" role="alert">
            {fieldErrors.title}
          </p>
        )}
      </div>

      <div>
        <label htmlFor="service-price">Price</label>

        <input
          ref={priceRef}
          id="service-price"
          name="price"
          type="text"
          inputMode="decimal"
          placeholder="0.00"
          value={service.price}
          onChange={handleChange}
          disabled={isSaving}
          aria-invalid={Boolean(fieldErrors.price)}
          aria-describedby={fieldErrors.price ? "service-price-error" : undefined}
        />

        {fieldErrors.price && (
          <p id="service-price-error" className="error" role="alert">
            {fieldErrors.price}
          </p>
        )}
      </div>

      <fieldset disabled={isSaving}>
        <legend>Duration</legend>

        <label htmlFor="service-duration-hours">Hours</label>

        <select
          id="service-duration-hours"
          value={durationHours}
          onChange={(event) => handleDurationChange(Number(event.target.value), durationMinutes)}
          aria-invalid={Boolean(fieldErrors.duration_minutes)}
        >
          {hourOptions.map((hour) => (
            <option key={hour} value={hour}>
              {hour}
            </option>
          ))}
        </select>

        <label htmlFor="service-duration-minutes">Minutes</label>

        <select
          id="service-duration-minutes"
          value={durationMinutes}
          onChange={(event) => handleDurationChange(durationHours, Number(event.target.value))}
          aria-invalid={Boolean(fieldErrors.duration_minutes)}
        >
          {MINUTE_OPTIONS.map((minute) => (
            <option key={minute} value={minute}>
              {minute}
            </option>
          ))}
        </select>

        {service.duration_minutes > 0 ? (
          <p>Duration: {formatDuration(service.duration_minutes)}</p>
        ) : (
          <p className="error" role="alert">
            Duration must be greater than 0 minutes.
          </p>
        )}
      </fieldset>

      <div>
        <label htmlFor="service-description">Description</label>

        <textarea
          id="service-description"
          name="description"
          value={service.description}
          onChange={handleChange}
          disabled={isSaving}
        />
      </div>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      <button type="submit" disabled={isSaving}>
        {isSaving ? "Saving..." : isEditing ? "Update Service" : "Save Service"}
      </button>

      {isEditing && (
        <button type="button" onClick={handleDelete} disabled={isSaving}>
          Archive Service
        </button>
      )}
    </form>
  );
}
