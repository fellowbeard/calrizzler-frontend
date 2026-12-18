import { useEffect, useRef, useState } from "react";

import { apiFetch } from "../utils/api.js";

import { DAYS, DEFAULT_RANGE, TIME_OPTIONS, formatRanges, normalizeTime, validateRanges } from "../utils/hours.js";

function emptySchedule() {
  return DAYS.map((day) => ({
    ...day,
    mode: "inherit",
    ranges: [],
  }));
}

function buildSchedule(records) {
  return DAYS.map((day) => {
    const dayRecords = records.filter((record) => Number(record.day_of_week) === day.value);

    if (dayRecords.some((record) => record.is_closed)) {
      return { ...day, mode: "closed", ranges: [] };
    }

    if (dayRecords.length === 0) {
      return { ...day, mode: "inherit", ranges: [] };
    }

    return {
      ...day,
      mode: "custom",
      ranges: dayRecords
        .map((record) => ({
          opens_at: normalizeTime(record.opens_at),
          closes_at: normalizeTime(record.closes_at),
        }))
        .sort((a, b) => a.opens_at.localeCompare(b.opens_at)),
    };
  });
}

function validateSchedule(schedule) {
  for (const day of schedule) {
    if (day.mode !== "custom") continue;

    const message = validateRanges(day.ranges);

    if (message) return `${day.label}: ${message}`;
  }

  return null;
}

function describeDay(day, businessHours) {
  if (day.mode === "closed") return "Not Working";

  if (day.mode === "custom") {
    return formatRanges(day.ranges);
  }

  const inherited = businessHours.filter((record) => Number(record.day_of_week) === day.value);

  return inherited.length === 0 ? "Closed" : formatRanges(inherited);
}

function ChevronIcon() {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3 6h18M8 6V4h8v2M5 6l1 14h12l1-14M10 10v6M14 10v6" />
    </svg>
  );
}

export default function MyWorkingHours({ currentUser }) {
  const canEdit = currentUser?.role === "owner" || currentUser?.role === "staff";

  const [schedule, setSchedule] = useState(emptySchedule);
  const [savedRecords, setSavedRecords] = useState([]);
  const [businessHours, setBusinessHours] = useState([]);

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [hasLoaded, setHasLoaded] = useState(false);

  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const savingRef = useRef(false);

  useEffect(() => {
    if (!currentUser?.id || !canEdit) return;

    let active = true;

    async function loadHours() {
      try {
        const [personal, business] = await Promise.all([
          apiFetch(`/api/v1/users/${currentUser.id}/user_working_hours`),
          apiFetch("/api/v1/working_hours"),
        ]);

        if (!active) return;

        setSavedRecords(personal);
        setBusinessHours(business);
        setSchedule(buildSchedule(personal));
        setHasLoaded(true);
        setError("");
      } catch (requestError) {
        if (active) setError(requestError.message);
      } finally {
        if (active) setIsLoading(false);
      }
    }

    loadHours();

    return () => {
      active = false;
    };
  }, [currentUser?.id, canEdit]);

  function updateDay(dayIndex, updater) {
    setError("");
    setSuccessMessage("");

    setSchedule((previous) => previous.map((day, index) => (index === dayIndex ? updater(day) : day)));
  }

  function changeMode(dayIndex, mode) {
    updateDay(dayIndex, (day) => {
      if (mode === "custom") {
        const businessRanges = businessHours
          .filter((record) => Number(record.day_of_week) === day.value && !record.is_closed)
          .map((record) => ({
            opens_at: normalizeTime(record.opens_at),
            closes_at: normalizeTime(record.closes_at),
          }));

        return {
          ...day,
          mode,
          ranges:
            day.ranges.length > 0 ? day.ranges : businessRanges.length > 0 ? businessRanges : [{ ...DEFAULT_RANGE }],
        };
      }

      return { ...day, mode };
    });
  }

  function updateRange(dayIndex, rangeIndex, field, value) {
    updateDay(dayIndex, (day) => ({
      ...day,
      ranges: day.ranges.map((range, index) => (index === rangeIndex ? { ...range, [field]: value } : range)),
    }));
  }

  function addRange(dayIndex) {
    updateDay(dayIndex, (day) => ({
      ...day,
      ranges: [...day.ranges, { opens_at: "13:00", closes_at: "17:00" }],
    }));
  }

  function removeRange(dayIndex, rangeIndex) {
    updateDay(dayIndex, (day) => ({
      ...day,
      ranges: day.ranges.filter((_, index) => index !== rangeIndex),
    }));
  }

  async function handleSave(event) {
    event.preventDefault();

    if (!currentUser?.id || !canEdit || !hasLoaded || savingRef.current) {
      return;
    }

    setError("");
    setSuccessMessage("");

    const validationError = validateSchedule(schedule);

    if (validationError) {
      setError(validationError);
      return;
    }

    savingRef.current = true;
    setIsSaving(true);

    try {
      const userWorkingHours = schedule.flatMap((day) => {
        if (day.mode === "closed") {
          return [
            {
              day_of_week: day.value,
              is_closed: true,
            },
          ];
        }

        if (day.mode === "custom") {
          return day.ranges.map(({ opens_at, closes_at }) => ({
            day_of_week: day.value,
            opens_at,
            closes_at,
            is_closed: false,
          }));
        }

        return [];
      });

      await apiFetch(`/api/v1/users/${currentUser.id}/user_working_hours/replace`, {
        method: "PUT",
        body: JSON.stringify({
          user_working_hours: userWorkingHours,
        }),
      });

      setSavedRecords(userWorkingHours);

      setSuccessMessage("Working hours updated successfully!");
    } catch (requestError) {
      setError(
        requestError.validationErrors?.[0]?.message || requestError.message || "Unable to update working hours."
      );
    } finally {
      savingRef.current = false;
      setIsSaving(false);
    }
  }

  if (!canEdit) {
    return (
      <main className="working-hours-page flex flex-col gap-6 p-6 sm:p-8">
        <p>You do not have permission to manage working hours.</p>
      </main>
    );
  }

  if (isLoading) {
    return (
      <main className="working-hours-page flex flex-col gap-6 p-6 sm:p-8">
        <p role="status">Loading working hours...</p>
      </main>
    );
  }

  return (
    <main className="working-hours-page flex flex-col gap-6 p-6 sm:p-8">
      <h1 className="m-0 text-3xl font-bold text-heading sm:text-4xl">My Working Hours</h1>

      {!hasLoaded ? (
        <p className="working-hours-error" role="alert">
          {error || "Unable to load working hours."}
        </p>
      ) : (
        <>
          <section className="working-hours-section" aria-labelledby="weekly-schedule-heading">
            <h2 id="weekly-schedule-heading" className="working-hours-section-title">
              Current Weekly Schedule
            </h2>

            <dl className="working-hours-summary">
              {buildSchedule(savedRecords).map((day) => (
                <div key={day.value} className="working-hours-summary-row">
                  <dt>{day.label}</dt>

                  <dd>
                    {describeDay(day, businessHours)}

                    {day.mode === "inherit" && <span className="working-hours-inherited"> (Business Hours)</span>}
                  </dd>
                </div>
              ))}
            </dl>
          </section>

          <form className="working-hours-form" onSubmit={handleSave} aria-busy={isSaving}>
            <h2 className="working-hours-section-title">Edit Working Hours</h2>

            <div className="working-hours-days">
              {schedule.map((day, dayIndex) => (
                <details key={day.value} className="working-hours-day">
                  <summary className="working-hours-day-summary">
                    <span className="working-hours-day-content">
                      <strong className="working-hours-day-title">{day.label}</strong>

                      <span className="working-hours-day-description">
                        {day.mode === "inherit"
                          ? "Using Business Hours"
                          : day.mode === "closed"
                            ? "Not Working"
                            : day.ranges.length > 0
                              ? describeDay(day, businessHours)
                              : "No hours added"}
                      </span>
                    </span>

                    <span className="working-hours-chevron">
                      <ChevronIcon />
                    </span>
                  </summary>

                  <fieldset className="working-hours-day-fields" disabled={isSaving}>
                    <legend className="sr-only">{day.label} working hours</legend>

                    <div className="working-hours-field">
                      <label htmlFor={`mode-${day.value}`}>Availability</label>

                      <select
                        id={`mode-${day.value}`}
                        value={day.mode}
                        onChange={(event) => changeMode(dayIndex, event.target.value)}
                      >
                        <option value="inherit">Use Business Hours</option>

                        <option value="custom">Custom Hours</option>

                        <option value="closed">Not Working</option>
                      </select>
                    </div>

                    {day.mode === "inherit" && (
                      <p className="working-hours-hint">{describeDay(day, businessHours)} (Business Hours)</p>
                    )}

                    {day.mode === "closed" && <p className="working-hours-hint">You are not available on this day.</p>}

                    {day.mode === "custom" && (
                      <div className="working-hours-ranges">
                        {day.ranges.map((range, rangeIndex) => (
                          <div key={rangeIndex} className="working-hours-range">
                            <div className="working-hours-field">
                              <label htmlFor={`opens-${day.value}-${rangeIndex}`}>Opens</label>

                              <select
                                id={`opens-${day.value}-${rangeIndex}`}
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

                            <div className="working-hours-field">
                              <label htmlFor={`closes-${day.value}-${rangeIndex}`}>Closes</label>

                              <select
                                id={`closes-${day.value}-${rangeIndex}`}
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
                              className="working-hours-remove"
                              aria-label={`Remove ${day.label} time range ${rangeIndex + 1}`}
                              title="Remove Range"
                              onClick={() => removeRange(dayIndex, rangeIndex)}
                            >
                              <TrashIcon />
                            </button>
                          </div>
                        ))}

                        <button type="button" className="working-hours-add" onClick={() => addRange(dayIndex)}>
                          <span aria-hidden="true">+</span>
                          Add Hours
                        </button>
                      </div>
                    )}
                  </fieldset>
                </details>
              ))}
            </div>

            {error && (
              <p className="working-hours-error" role="alert">
                {error}
              </p>
            )}

            <div className="working-hours-actions">
              {successMessage && (
                <p className="working-hours-success" role="status">
                  <span aria-hidden="true">✓</span>
                  {successMessage}
                </p>
              )}

              <button type="submit" className="working-hours-primary" disabled={isSaving}>
                {isSaving ? "Saving..." : "Save Hours"}
              </button>
            </div>
          </form>
        </>
      )}
    </main>
  );
}
