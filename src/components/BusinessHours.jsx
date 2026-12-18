import { useEffect, useRef, useState } from "react";

import { apiFetch } from "../utils/api.js";
import { DAYS, DEFAULT_RANGE, TIME_OPTIONS, formatRanges, normalizeTime, validateRanges } from "../utils/hours.js";

function copyRanges(ranges) {
  return ranges.map((range) => ({ ...range }));
}

function initialSchedule() {
  return DAYS.map((day, index) => ({
    ...day,
    isOpen: index < 5,
    customized: false,
    ranges: copyRanges([DEFAULT_RANGE]),
  }));
}

function buildSchedule(records) {
  return DAYS.map((day) => {
    const ranges = records
      .filter((record) => Number(record.day_of_week) === day.value && !record.is_closed)
      .map((record) => ({
        opens_at: normalizeTime(record.opens_at),
        closes_at: normalizeTime(record.closes_at),
      }))
      .sort((a, b) => a.opens_at.localeCompare(b.opens_at));

    return {
      ...day,
      isOpen: ranges.length > 0,
      customized: true,
      ranges: ranges.length > 0 ? ranges : copyRanges([DEFAULT_RANGE]),
    };
  });
}

function validateSchedule(schedule) {
  for (const day of schedule) {
    if (!day.isOpen) continue;

    const message = validateRanges(day.ranges);

    if (message) {
      return {
        day: day.value,
        message,
      };
    }
  }

  return null;
}

function HoursIcon({ name }) {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {name === "chevron" && <path d="m6 9 6 6 6-6" />}

      {name === "plus" && <path d="M12 5v14M5 12h14" />}

      {name === "trash" && (
        <>
          <path d="M3 6h18M8 6V3h8v3" />
          <path d="m5 6 1 15h12l1-15" />
          <path d="M10 10v7M14 10v7" />
        </>
      )}
    </svg>
  );
}

export default function BusinessHours({ currentUser, onboarding = false, onComplete }) {
  const isOwner = currentUser?.role === "owner";

  const [schedule, setSchedule] = useState(initialSchedule);
  const [isLoading, setIsLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const [error, setError] = useState("");
  const [dayError, setDayError] = useState(null);
  const [successMessage, setSuccessMessage] = useState("");

  const dayRefs = useRef({});
  const savingRef = useRef(false);

  useEffect(() => {
    let active = true;

    apiFetch("/api/v1/working_hours")
      .then((records) => {
        if (!active) return;

        setSchedule(records.length > 0 || !isOwner ? buildSchedule(records) : initialSchedule());

        setHasLoaded(true);
        setError("");
      })
      .catch((requestError) => {
        if (active) {
          setError(requestError.message);
        }
      })
      .finally(() => {
        if (active) {
          setIsLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [isOwner]);

  function clearFeedback() {
    setError("");
    setDayError(null);
    setSuccessMessage("");
  }

  function updateDay(dayIndex, updater) {
    if (!isOwner || savingRef.current) return;

    clearFeedback();

    setSchedule((previous) => {
      const updated = previous.map((day) => ({
        ...day,
        ranges: copyRanges(day.ranges),
      }));

      updated[dayIndex] = updater(updated[dayIndex]);

      if (dayIndex === 0) {
        const monday = updated[0];

        return updated.map((day, index) => {
          if (index === 0 || day.customized) {
            return day;
          }

          return {
            ...day,
            ranges: copyRanges(monday.ranges),
          };
        });
      }

      updated[dayIndex] = {
        ...updated[dayIndex],
        customized: true,
      };

      return updated;
    });
  }

  function updateRange(dayIndex, rangeIndex, field, value) {
    updateDay(dayIndex, (day) => ({
      ...day,
      ranges: day.ranges.map((range, index) => (index === rangeIndex ? { ...range, [field]: value } : range)),
    }));
  }

  function toggleDay(dayIndex, isOpen) {
    updateDay(dayIndex, (day) => ({
      ...day,
      isOpen,
      ranges: isOpen && day.ranges.length === 0 ? copyRanges([DEFAULT_RANGE]) : day.ranges,
    }));
  }

  function addRange(dayIndex) {
    updateDay(dayIndex, (day) => ({
      ...day,
      ranges: [
        ...day.ranges,
        {
          opens_at: "13:00",
          closes_at: "17:00",
        },
      ],
    }));
  }

  function removeRange(dayIndex, rangeIndex) {
    updateDay(dayIndex, (day) => {
      const ranges = day.ranges.filter((_, index) => index !== rangeIndex);

      return {
        ...day,
        isOpen: ranges.length > 0,
        ranges,
      };
    });
  }

  function resetToMonday(dayIndex) {
    if (!isOwner || savingRef.current) return;

    clearFeedback();

    setSchedule((previous) =>
      previous.map((day, index) =>
        index === dayIndex
          ? {
              ...day,
              customized: false,
              ranges: copyRanges(previous[0].ranges),
            }
          : day
      )
    );
  }

  async function handleSave(event) {
    event.preventDefault();

    if (!isOwner || !hasLoaded || savingRef.current) {
      return;
    }

    const validationError = validateSchedule(schedule);

    if (validationError) {
      setDayError(validationError);
      setError("");
      setSuccessMessage("");

      const invalidDay = dayRefs.current[validationError.day];

      if (invalidDay) {
        invalidDay.open = true;

        requestAnimationFrame(() => {
          invalidDay.scrollIntoView?.({
            behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
            block: "center",
          });

          invalidDay.querySelector("summary")?.focus({ preventScroll: true });
        });
      }

      return;
    }

    savingRef.current = true;
    setIsSaving(true);
    clearFeedback();

    try {
      const workingHours = schedule.flatMap((day) =>
        day.isOpen
          ? day.ranges.map(({ opens_at, closes_at }) => ({
              day_of_week: day.value,
              opens_at,
              closes_at,
            }))
          : []
      );

      const records = await apiFetch("/api/v1/working_hours/replace", {
        method: "PUT",
        body: JSON.stringify({
          working_hours: workingHours,
        }),
      });

      setSchedule(buildSchedule(records));
      setSuccessMessage("Business hours updated successfully!");

      onComplete?.();
    } catch (requestError) {
      setError(requestError.validationErrors?.[0]?.message || requestError.message);
    } finally {
      savingRef.current = false;
      setIsSaving(false);
    }
  }

  const pageClassName = onboarding
    ? "business-hours-editor business-hours-onboarding"
    : "business-hours-editor flex flex-col gap-6 p-6 sm:p-8";

  const Heading = onboarding ? "h2" : "h1";

  if (isLoading) {
    return (
      <section className={pageClassName}>
        <Heading>Business Hours</Heading>

        <p role="status">Loading business hours...</p>
      </section>
    );
  }

  if (!hasLoaded) {
    return (
      <section className={pageClassName}>
        <Heading>Business Hours</Heading>

        <p className="business-hours-feedback-error" role="alert">
          {error || "Unable to load business hours."}
        </p>
      </section>
    );
  }

  if (!isOwner) {
    return (
      <section className={pageClassName}>
        {!onboarding && <Heading>Business Hours</Heading>}

        <dl className="business-hours-readonly">
          {schedule.map((day) => (
            <div key={day.value} className="business-hours-readonly-row">
              <dt>{day.label}</dt>

              <dd className={!day.isOpen ? "business-hours-closed" : ""}>
                {day.isOpen ? formatRanges(day.ranges) : "Closed"}
              </dd>
            </div>
          ))}
        </dl>
      </section>
    );
  }

  return (
    <section className={pageClassName}>
      <div className="business-hours-editor-heading">
        <Heading>Business Hours</Heading>

        <p>Set Monday's hours first. Other days inherit changes until you customize them.</p>
      </div>

      <form className="business-hours-editor-form" onSubmit={handleSave} aria-busy={isSaving}>
        <div className="business-hours-cards">
          {schedule.map((day, dayIndex) => (
            <details
              key={day.value}
              ref={(element) => {
                dayRefs.current[day.value] = element;
              }}
              className={`business-hours-card ${dayError?.day === day.value ? "business-hours-card-invalid" : ""}`}
            >
              <summary className="business-hours-card-summary">
                <span className="business-hours-card-heading">
                  <strong>{day.label}</strong>

                  <span className={`business-hours-card-description ${!day.isOpen ? "business-hours-closed" : ""}`}>
                    {day.isOpen ? formatRanges(day.ranges) : "Closed"}
                  </span>

                  {day.isOpen && dayIndex > 0 && (
                    <span className="business-hours-inheritance">
                      {day.customized ? "Custom hours" : "Using Monday's hours"}
                    </span>
                  )}
                </span>

                <span className="business-hours-chevron">
                  <HoursIcon name="chevron" />
                </span>
              </summary>

              <fieldset className="business-hours-card-fields" disabled={isSaving}>
                <legend className="sr-only">{day.label} business hours</legend>

                <label className="business-hours-open-control">
                  <input
                    type="checkbox"
                    checked={day.isOpen}
                    onChange={(event) => toggleDay(dayIndex, event.target.checked)}
                  />
                  Open for business
                </label>

                {day.isOpen && (
                  <>
                    <div className="business-hours-time-ranges">
                      {day.ranges.map((range, rangeIndex) => (
                        <div key={rangeIndex} className="business-hours-time-range">
                          <div className="business-hours-field">
                            <label htmlFor={`business-opens-${day.value}-${rangeIndex}`}>Opens</label>

                            <select
                              id={`business-opens-${day.value}-${rangeIndex}`}
                              aria-label={`${day.label} opening time ${rangeIndex + 1}`}
                              value={range.opens_at}
                              onChange={(event) => updateRange(dayIndex, rangeIndex, "opens_at", event.target.value)}
                            >
                              {TIME_OPTIONS.map((option) => (
                                <option key={option.value} value={option.value}>
                                  {option.label}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="business-hours-field">
                            <label htmlFor={`business-closes-${day.value}-${rangeIndex}`}>Closes</label>

                            <select
                              id={`business-closes-${day.value}-${rangeIndex}`}
                              aria-label={`${day.label} closing time ${rangeIndex + 1}`}
                              value={range.closes_at}
                              onChange={(event) => updateRange(dayIndex, rangeIndex, "closes_at", event.target.value)}
                            >
                              {TIME_OPTIONS.map((option) => (
                                <option key={option.value} value={option.value}>
                                  {option.label}
                                </option>
                              ))}
                            </select>
                          </div>

                          <button
                            type="button"
                            className="business-hours-editor-button business-hours-remove"
                            onClick={() => removeRange(dayIndex, rangeIndex)}
                            aria-label={`Remove ${day.label} time range ${rangeIndex + 1}`}
                          >
                            <HoursIcon name="trash" />
                          </button>
                        </div>
                      ))}
                    </div>

                    <div className="business-hours-range-actions">
                      <button
                        type="button"
                        className="business-hours-editor-button business-hours-secondary"
                        onClick={() => addRange(dayIndex)}
                      >
                        <HoursIcon name="plus" />
                        Add Hours
                      </button>

                      {dayIndex > 0 && day.customized && (
                        <button
                          type="button"
                          className="business-hours-editor-button business-hours-secondary"
                          onClick={() => resetToMonday(dayIndex)}
                        >
                          Use Monday's hours
                        </button>
                      )}
                    </div>
                  </>
                )}

                {dayError?.day === day.value && (
                  <p className="business-hours-feedback-error" role="alert">
                    {dayError.message}
                  </p>
                )}
              </fieldset>
            </details>
          ))}
        </div>

        {error && (
          <p className="business-hours-feedback-error" role="alert">
            {error}
          </p>
        )}

        <div className="business-hours-save-actions">
          {successMessage && (
            <p className="business-hours-feedback-success" role="status">
              <span aria-hidden="true">✓</span>
              {successMessage}
            </p>
          )}

          <button type="submit" className="business-hours-editor-button business-hours-save" disabled={isSaving}>
            {isSaving ? "Saving..." : onboarding ? "Save & Continue" : "Save Business Hours"}
          </button>
        </div>
      </form>
    </section>
  );
}
