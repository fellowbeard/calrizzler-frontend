// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AppointmentForm from "./AppointmentForm.jsx";
import { apiFetch } from "../../utils/api.js";

const navigate = vi.fn();
let mockLocation = { key: "default" };

vi.mock("../../utils/api.js", () => ({
  apiFetch: vi.fn(),
}));

vi.mock("react-router-dom", () => ({
  useNavigate: () => navigate,
  useLocation: () => mockLocation,
}));

const existingAppointment = {
  id: 20,
  client_id: 1,
  resource_id: 3,
  scheduled_at: "2027-01-15T15:30:00Z",
  status: "scheduled",
  notes: "",
  duration_minutes: 45,
  duration_overridden: false,
  services: [{ id: 2 }],
};

function getDurationPanel() {
  const heading = screen.getByRole("heading", {
    name: /^(Calculated|Customized) Duration$/,
  });

  return within(heading.closest("section"));
}

function expectDuration(hours, minutes) {
  expect(screen.getByLabelText("Hours").value).toBe(String(hours));
  expect(screen.getByLabelText("Minutes").value).toBe(String(minutes));
}

function expectDurationSummary(duration) {
  expect(getDurationPanel().getByText(duration, { exact: true })).toBeTruthy();
}

async function openDurationEditor(user) {
  await user.click(getDurationPanel().getByRole("button", { name: "Edit" }));
}

async function closeDurationEditor(user) {
  await user.click(getDurationPanel().getByRole("button", { name: "Done" }));
}

function availabilityRequests() {
  return apiFetch.mock.calls.filter(([url]) => url.startsWith("/api/v1/availability"));
}

function renderAppointmentForm(props = {}) {
  return render(
    <AppointmentForm currentUser={{ id: 10 }} currentAccount={{ timezone: "America/New_York" }} {...props} />
  );
}

async function fillAppointmentForm(user, clientId = "1") {
  await screen.findByRole("option", { name: "Jane Doe" });

  await user.selectOptions(screen.getByLabelText("Client"), clientId);
  await user.click(await screen.findByLabelText(/Consultation/));
  await user.selectOptions(screen.getByLabelText("Space"), "3");

  fireEvent.change(screen.getByLabelText("Appointment Date"), {
    target: { value: "2027-01-15" },
  });

  await screen.findByRole("option", { name: "10:30 AM" });

  await user.selectOptions(screen.getByLabelText("Available Time"), "2027-01-15T10:30");
}

describe("AppointmentForm", () => {
  let appointmentError;
  let clientError;

  beforeEach(() => {
    cleanup();
    vi.clearAllMocks();

    appointmentError = null;
    clientError = null;
    mockLocation = { key: "default" };

    apiFetch.mockImplementation((url, options) => {
      if (url === "/api/v1/dashboard") {
        return Promise.resolve({
          clients: [{ id: 1, first_name: "Jane", last_name: "Doe" }],
        });
      }

      if (url === "/api/v1/services") {
        return Promise.resolve([
          {
            id: 2,
            title: "Consultation",
            price: 100,
            duration_minutes: 45,
          },
          {
            id: 4,
            title: "Treatment",
            price: 150,
            duration_minutes: 90,
          },
        ]);
      }

      if (url === "/api/v1/resources") {
        return Promise.resolve([{ id: 3, name: "Room A" }]);
      }

      if (url.startsWith("/api/v1/availability")) {
        return Promise.resolve({
          timezone: "America/New_York",
          slots: ["2027-01-15T15:30:00Z"],
          candidate_slots: ["2027-01-15T15:00:00Z", "2027-01-15T15:30:00Z"],
        });
      }

      if (url === "/api/v1/clients" && options?.method === "POST") {
        if (clientError) {
          return Promise.reject(clientError);
        }

        return Promise.resolve({ id: 5 });
      }

      if (url.startsWith("/api/v1/appointments") && ["POST", "PATCH"].includes(options?.method)) {
        if (appointmentError) {
          return Promise.reject(appointmentError);
        }

        return Promise.resolve({ id: 20 });
      }

      return Promise.resolve({});
    });
  });

  describe("cancel", () => {
    it("goes back when there is earlier in-app history", async () => {
      const user = userEvent.setup();
      mockLocation = { key: "abc123" };

      renderAppointmentForm();
      await user.click(screen.getByRole("button", { name: "Cancel" }));

      expect(navigate).toHaveBeenCalledWith(-1);
    });

    it("stays in the app instead of leaving it when opened in a fresh tab", async () => {
      const user = userEvent.setup();

      renderAppointmentForm();
      await user.click(screen.getByRole("button", { name: "Cancel" }));

      expect(navigate).not.toHaveBeenCalledWith(-1);
      expect(navigate).toHaveBeenCalledWith("/appointments", { replace: true });
    });

    it("returns to the client when opened for a client in a fresh tab", async () => {
      const user = userEvent.setup();

      renderAppointmentForm({ initialClientId: "1" });
      await user.click(screen.getByRole("button", { name: "Cancel" }));

      expect(navigate).toHaveBeenCalledWith("/clients/1", { replace: true });
    });

    it("uses the onCancel handler when one is provided", async () => {
      const user = userEvent.setup();
      const onCancel = vi.fn();

      renderAppointmentForm({ onCancel });
      await user.click(screen.getByRole("button", { name: "Cancel" }));

      expect(onCancel).toHaveBeenCalled();
      expect(navigate).not.toHaveBeenCalled();
    });
  });

  it("shows a validation message when submitted without a client", async () => {
    const user = userEvent.setup();

    renderAppointmentForm();

    await screen.findByRole("option", { name: "Jane Doe" });

    await user.click(screen.getByRole("button", { name: "Create Appointment" }));

    expect(screen.getByText("Select a client.")).toBeTruthy();
    expect(apiFetch).toHaveBeenCalledTimes(3);
  });

  it("submits a valid appointment and navigates to the client", async () => {
    const user = userEvent.setup();

    renderAppointmentForm();
    await fillAppointmentForm(user);

    expect(
      screen.getByRole("option", {
        name: "10:00 AM — Unavailable",
      }).disabled
    ).toBe(true);

    await user.click(screen.getByRole("button", { name: "Create Appointment" }));

    expect(apiFetch).toHaveBeenCalledWith("/api/v1/appointments", expect.objectContaining({ method: "POST" }));

    expect(navigate).toHaveBeenCalledWith("/clients/1");
  });

  it("displays appointment service validation errors", async () => {
    const user = userEvent.setup();

    appointmentError = {
      message: "Validation failed.",
      validationErrors: [
        {
          field: "appointment_services",
          type: "invalid",
          message: "is invalid",
        },
      ],
    };

    renderAppointmentForm();
    await fillAppointmentForm(user);

    await user.click(screen.getByRole("button", { name: "Create Appointment" }));

    expect(await screen.findByText("Services: is invalid")).toBeTruthy();

    expect(navigate).not.toHaveBeenCalled();
  });

  it("displays multiple backend validation errors", async () => {
    const user = userEvent.setup();

    appointmentError = {
      message: "Validation failed.",
      validationErrors: [
        {
          field: "appointment_services",
          message: "is invalid",
        },
        {
          field: "resource",
          message: "is already booked",
        },
      ],
    };

    renderAppointmentForm();
    await fillAppointmentForm(user);

    await user.click(screen.getByRole("button", { name: "Create Appointment" }));

    const alert = await screen.findByRole("alert");

    expect(alert.textContent).toContain("Services: is invalid");
    expect(alert.textContent).toContain("Space: is already booked");
    expect(navigate).not.toHaveBeenCalled();
  });

  it("preserves the friendly past appointment error", async () => {
    const user = userEvent.setup();

    appointmentError = {
      message: "Validation failed.",
      validationErrors: [
        {
          field: "scheduled_at",
          message: "cannot be scheduled in the past",
        },
      ],
    };

    renderAppointmentForm();
    await fillAppointmentForm(user);

    await user.click(screen.getByRole("button", { name: "Create Appointment" }));

    expect(
      await screen.findByText("You cannot schedule an appointment in the past. Please select a future date and time.")
    ).toBeTruthy();

    expect(navigate).not.toHaveBeenCalled();
  });

  it("displays the general error when validation details are absent", async () => {
    const user = userEvent.setup();

    appointmentError = {
      message: "Unable to save appointment.",
    };

    renderAppointmentForm();
    await fillAppointmentForm(user);

    await user.click(screen.getByRole("button", { name: "Create Appointment" }));

    expect(await screen.findByText("Unable to save appointment.")).toBeTruthy();

    expect(navigate).not.toHaveBeenCalled();
  });

  it("displays validation errors when creating a new client", async () => {
    const user = userEvent.setup();

    clientError = {
      message: "Validation failed.",
      validationErrors: [
        {
          field: "email",
          message: "has already been taken",
        },
      ],
    };

    renderAppointmentForm();
    await fillAppointmentForm(user, "new");

    await user.type(screen.getByLabelText("First Name"), "New");
    await user.type(screen.getByLabelText("Last Name"), "Client");
    await user.type(screen.getByLabelText("Email"), "new@example.com");

    await user.click(screen.getByRole("button", { name: "Create Appointment" }));

    expect(await screen.findByText("Email: has already been taken")).toBeTruthy();

    expect(apiFetch).not.toHaveBeenCalledWith("/api/v1/appointments", expect.objectContaining({ method: "POST" }));

    expect(navigate).not.toHaveBeenCalled();
  });

  it("allows appointment submission to be retried after a backend failure", async () => {
    const user = userEvent.setup();

    appointmentError = {
      message: "Unable to save appointment.",
    };

    renderAppointmentForm();
    await fillAppointmentForm(user);

    await user.click(screen.getByRole("button", { name: "Create Appointment" }));

    await screen.findByText("Unable to save appointment.");

    appointmentError = null;

    await user.click(screen.getByRole("button", { name: "Create Appointment" }));

    expect(navigate).toHaveBeenCalledWith("/clients/1");

    expect(screen.queryByText("Unable to save appointment.")).toBeNull();
  });

  describe("appointment duration", () => {
    it("hides the duration panel until a service is selected", async () => {
      const user = userEvent.setup();

      renderAppointmentForm();

      const service = await screen.findByLabelText(/Consultation/);

      expect(
        screen.queryByRole("heading", {
          name: "Calculated Duration",
        })
      ).toBeNull();

      expect(screen.queryByLabelText("Hours")).toBeNull();
      expect(screen.queryByLabelText("Minutes")).toBeNull();

      await user.click(service);

      expect(
        screen.getByRole("heading", {
          name: "Calculated Duration",
        })
      ).toBeTruthy();

      expectDurationSummary("45 min");

      expect(screen.getByLabelText("Space").value).toBe("");
    });

    it("hides the duration panel when all services are removed", async () => {
      const user = userEvent.setup();

      renderAppointmentForm();

      const service = await screen.findByLabelText(/Consultation/);

      await user.click(service);

      expectDurationSummary("45 min");

      await user.click(service);

      expect(
        screen.queryByRole("heading", {
          name: /^(Calculated|Customized) Duration$/,
        })
      ).toBeNull();

      expect(screen.queryByLabelText("Hours")).toBeNull();
      expect(screen.queryByLabelText("Minutes")).toBeNull();
    });

    it("expands and collapses the duration editor while preserving its value", async () => {
      const user = userEvent.setup();

      renderAppointmentForm();

      await user.click(await screen.findByLabelText(/Consultation/));

      expect(screen.queryByLabelText("Hours")).toBeNull();
      expect(screen.queryByLabelText("Minutes")).toBeNull();

      expect(getDurationPanel().getByRole("button", { name: "Edit" }).getAttribute("aria-expanded")).toBe("false");

      await openDurationEditor(user);

      expectDuration(0, 45);

      expect(getDurationPanel().getByRole("button", { name: "Done" }).getAttribute("aria-expanded")).toBe("true");

      await user.selectOptions(screen.getByLabelText("Hours"), "2");
      await user.selectOptions(screen.getByLabelText("Minutes"), "30");

      await closeDurationEditor(user);

      expect(screen.queryByLabelText("Hours")).toBeNull();
      expect(screen.queryByLabelText("Minutes")).toBeNull();

      expect(
        screen.getByRole("heading", {
          name: "Customized Duration",
        })
      ).toBeTruthy();

      expectDurationSummary("2 hr 30 min");

      await openDurationEditor(user);

      expectDuration(2, 30);
    });

    it("calculates the duration of a selected service", async () => {
      const user = userEvent.setup();

      renderAppointmentForm();

      await user.click(await screen.findByLabelText(/Consultation/));

      expectDurationSummary("45 min");

      await openDurationEditor(user);

      expectDuration(0, 45);
    });

    it("calculates the combined duration of multiple services", async () => {
      const user = userEvent.setup();

      renderAppointmentForm();

      await user.click(await screen.findByLabelText(/Consultation/));
      await user.click(screen.getByLabelText(/Treatment/));

      expectDurationSummary("2 hr 15 min");

      await openDurationEditor(user);

      expectDuration(2, 15);
    });

    it("recalculates the duration when a service is removed", async () => {
      const user = userEvent.setup();

      renderAppointmentForm();

      await user.click(await screen.findByLabelText(/Consultation/));
      await user.click(screen.getByLabelText(/Treatment/));
      await user.click(screen.getByLabelText(/Consultation/));

      expectDurationSummary("1 hr 30 min");

      await openDurationEditor(user);

      expectDuration(1, 30);
    });

    it("allows a manual duration override", async () => {
      const user = userEvent.setup();

      renderAppointmentForm();

      await user.click(await screen.findByLabelText(/Consultation/));

      await openDurationEditor(user);

      await user.selectOptions(screen.getByLabelText("Hours"), "2");
      await user.selectOptions(screen.getByLabelText("Minutes"), "30");

      expectDuration(2, 30);
      expectDurationSummary("2 hr 30 min");

      expect(
        screen.getByRole("heading", {
          name: "Customized Duration",
        })
      ).toBeTruthy();

      expect(screen.getByRole("button", { name: /Use Service Total/ })).toBeTruthy();
    });

    it("preserves the manual override when services change", async () => {
      const user = userEvent.setup();

      renderAppointmentForm();

      await user.click(await screen.findByLabelText(/Consultation/));

      await openDurationEditor(user);

      await user.selectOptions(screen.getByLabelText("Hours"), "3");
      await user.selectOptions(screen.getByLabelText("Minutes"), "0");

      await user.click(screen.getByLabelText(/Treatment/));

      expectDuration(3, 0);
      expectDurationSummary("3 hr");

      await user.click(screen.getByLabelText(/Consultation/));

      expectDuration(3, 0);
      expectDurationSummary("3 hr");
    });

    it("restores the calculated service duration", async () => {
      const user = userEvent.setup();

      renderAppointmentForm();

      await user.click(await screen.findByLabelText(/Consultation/));

      await openDurationEditor(user);

      await user.selectOptions(screen.getByLabelText("Hours"), "2");

      await user.click(screen.getByRole("button", { name: /Use Service Total/ }));

      expect(
        screen.getByRole("heading", {
          name: "Calculated Duration",
        })
      ).toBeTruthy();

      expectDurationSummary("45 min");

      expect(screen.queryByLabelText("Hours")).toBeNull();
      expect(screen.queryByLabelText("Minutes")).toBeNull();

      expect(screen.queryByRole("button", { name: /Use Service Total/ })).toBeNull();

      await openDurationEditor(user);

      expectDuration(0, 45);
    });

    it("refreshes availability when the duration changes", async () => {
      const user = userEvent.setup();

      renderAppointmentForm();

      await fillAppointmentForm(user);

      const requestCount = availabilityRequests().length;

      await openDurationEditor(user);

      await user.selectOptions(screen.getByLabelText("Hours"), "1");

      expectDuration(1, 45);
      expectDurationSummary("1 hr 45 min");

      expect(screen.getByLabelText("Available Time").value).toBe("");

      await waitFor(() => {
        expect(availabilityRequests()).toHaveLength(requestCount + 1);
      });

      const [url] = availabilityRequests().at(-1);
      const params = new URLSearchParams(url.split("?")[1]);

      expect(params.get("duration_minutes")).toBe("105");
      expect(params.get("resource_id")).toBe("3");
      expect(params.get("date")).toBe("2027-01-15");

      await screen.findByRole("option", { name: "10:30 AM" });

      expect(screen.getByLabelText("Available Time").disabled).toBe(false);
    });

    it("preserves availability when services change without changing the overridden duration", async () => {
      const user = userEvent.setup();

      renderAppointmentForm();

      await fillAppointmentForm(user);

      await openDurationEditor(user);

      await user.selectOptions(screen.getByLabelText("Hours"), "2");

      await screen.findByRole("option", { name: "10:30 AM" });

      await user.selectOptions(screen.getByLabelText("Available Time"), "2027-01-15T10:30");

      const requestCount = availabilityRequests().length;

      await user.click(screen.getByLabelText(/Treatment/));

      expectDuration(2, 45);
      expectDurationSummary("2 hr 45 min");

      expect(availabilityRequests()).toHaveLength(requestCount);

      expect(screen.getByLabelText("Available Time").value).toBe("2027-01-15T10:30");

      expect(screen.getByLabelText("Available Time").disabled).toBe(false);
    });

    it("preserves availability when restoring an unchanged service duration", async () => {
      const user = userEvent.setup();

      renderAppointmentForm();

      await fillAppointmentForm(user);

      await openDurationEditor(user);

      await user.selectOptions(screen.getByLabelText("Hours"), "1");
      await user.selectOptions(screen.getByLabelText("Hours"), "0");

      await screen.findByRole("option", { name: "10:30 AM" });

      await user.selectOptions(screen.getByLabelText("Available Time"), "2027-01-15T10:30");

      const requestCount = availabilityRequests().length;

      await user.click(screen.getByRole("button", { name: /Use Service Total/ }));

      expectDurationSummary("45 min");

      expect(screen.queryByLabelText("Hours")).toBeNull();
      expect(screen.queryByLabelText("Minutes")).toBeNull();

      expect(availabilityRequests()).toHaveLength(requestCount);

      expect(screen.getByLabelText("Available Time").value).toBe("2027-01-15T10:30");

      expect(screen.getByLabelText("Available Time").disabled).toBe(false);

      await openDurationEditor(user);

      expectDuration(0, 45);
      expect(availabilityRequests()).toHaveLength(requestCount);
    });

    it("submits the overridden duration when creating an appointment", async () => {
      const user = userEvent.setup();

      renderAppointmentForm();

      await fillAppointmentForm(user);

      await openDurationEditor(user);

      await user.selectOptions(screen.getByLabelText("Hours"), "2");
      await user.selectOptions(screen.getByLabelText("Minutes"), "30");

      await closeDurationEditor(user);

      expectDurationSummary("2 hr 30 min");

      await screen.findByRole("option", { name: "10:30 AM" });

      await user.selectOptions(screen.getByLabelText("Available Time"), "2027-01-15T10:30");

      await user.click(screen.getByRole("button", { name: "Create Appointment" }));

      const request = apiFetch.mock.calls.find(
        ([url, options]) => url === "/api/v1/appointments" && options?.method === "POST"
      );

      expect(request).toBeTruthy();

      const payload = JSON.parse(request[1].body);

      expect(payload.appointment.duration_minutes).toBe(150);
      expect(payload.appointment.duration_overridden).toBe(true);
    });

    it("initializes an existing appointment with its saved duration", async () => {
      const user = userEvent.setup();

      renderAppointmentForm({
        existingAppointment: {
          ...existingAppointment,
          duration_minutes: 150,
          duration_overridden: true,
        },
      });

      await screen.findByLabelText(/Consultation/);

      expect(
        screen.getByRole("heading", {
          name: "Customized Duration",
        })
      ).toBeTruthy();

      expectDurationSummary("2 hr 30 min");

      expect(screen.queryByLabelText("Hours")).toBeNull();
      expect(screen.queryByLabelText("Minutes")).toBeNull();

      await openDurationEditor(user);

      expectDuration(2, 30);
      expect(availabilityRequests()).toHaveLength(0);
    });

    it("preserves the scheduled time when editing the duration", async () => {
      const user = userEvent.setup();
      const onAppointmentUpdated = vi.fn();

      renderAppointmentForm({
        existingAppointment,
        onAppointmentUpdated,
      });

      await screen.findByLabelText(/Consultation/);

      const originalTime = screen.getByLabelText("Scheduled At").value;

      await openDurationEditor(user);

      await user.selectOptions(screen.getByLabelText("Hours"), "2");
      await user.selectOptions(screen.getByLabelText("Minutes"), "30");

      await closeDurationEditor(user);

      expectDurationSummary("2 hr 30 min");

      expect(screen.getByLabelText("Scheduled At").value).toBe(originalTime);

      expect(availabilityRequests()).toHaveLength(0);

      await user.click(screen.getByRole("button", { name: "Update Appointment" }));

      const request = apiFetch.mock.calls.find(
        ([url, options]) => url === "/api/v1/appointments/20" && options?.method === "PATCH"
      );

      expect(request).toBeTruthy();

      const payload = JSON.parse(request[1].body);

      expect(payload.appointment.duration_minutes).toBe(150);
      expect(payload.appointment.duration_overridden).toBe(true);
      expect(payload.appointment.scheduled_at).toBe(originalTime);
      expect(onAppointmentUpdated).toHaveBeenCalled();
    });

    it("allows saving an existing appointment with zero duration", async () => {
      const user = userEvent.setup();
      const onAppointmentUpdated = vi.fn();

      renderAppointmentForm({
        existingAppointment,
        onAppointmentUpdated,
      });

      await screen.findByLabelText(/Consultation/);

      await openDurationEditor(user);

      await user.selectOptions(screen.getByLabelText("Minutes"), "0");

      expectDuration(0, 0);
      expectDurationSummary("0 min");

      await closeDurationEditor(user);

      await user.click(screen.getByRole("button", { name: "Update Appointment" }));

      const request = apiFetch.mock.calls.find(
        ([url, options]) => url === "/api/v1/appointments/20" && options?.method === "PATCH"
      );

      expect(request).toBeTruthy();

      const payload = JSON.parse(request[1].body);

      expect(payload.appointment.duration_minutes).toBe(0);
      expect(payload.appointment.duration_overridden).toBe(true);
      expect(onAppointmentUpdated).toHaveBeenCalled();
    });

    it("reopens a zero-duration appointment correctly", async () => {
      const user = userEvent.setup();

      renderAppointmentForm({
        existingAppointment: {
          ...existingAppointment,
          duration_minutes: 0,
          duration_overridden: true,
        },
      });

      await screen.findByLabelText(/Consultation/);

      expectDurationSummary("0 min");

      expect(
        screen.getByRole("heading", {
          name: "Customized Duration",
        })
      ).toBeTruthy();

      await openDurationEditor(user);

      expectDuration(0, 0);

      expect(screen.getByRole("button", { name: /Use Service Total/ })).toBeTruthy();
    });

    it("does not fetch availability for a new zero-duration appointment", async () => {
      const user = userEvent.setup();

      renderAppointmentForm();

      await fillAppointmentForm(user);

      const requestCount = availabilityRequests().length;

      await openDurationEditor(user);

      await user.selectOptions(screen.getByLabelText("Minutes"), "0");

      expectDuration(0, 0);
      expectDurationSummary("0 min");

      await closeDurationEditor(user);

      expect(availabilityRequests()).toHaveLength(requestCount);

      expect(screen.getByLabelText("Available Time").disabled).toBe(true);

      expect(screen.getByLabelText("Available Time").value).toBe("");

      await user.click(screen.getByRole("button", { name: "Create Appointment" }));

      expect(apiFetch).not.toHaveBeenCalledWith("/api/v1/appointments", expect.objectContaining({ method: "POST" }));
    });
  });
});
