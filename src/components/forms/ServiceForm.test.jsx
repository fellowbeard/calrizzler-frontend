// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import ServiceForm from "./ServiceForm.jsx";
import { apiFetch } from "../../utils/api.js";

vi.mock("../../utils/api.js", () => ({
  apiFetch: vi.fn(),
}));

const existingService = {
  id: 2,
  title: "Consultation",
  description: "Initial consultation",
  duration_minutes: 90,
  price: 100,
};

async function fillServiceForm(user, price = "25.00") {
  await user.type(screen.getByLabelText("Service Name"), "Hair Extensions");
  await user.type(screen.getByLabelText("Price"), price);
  await user.selectOptions(screen.getByLabelText("Hours"), "2");
  await user.selectOptions(screen.getByLabelText("Minutes"), "30");
}

describe("ServiceForm", () => {
  beforeEach(() => {
    cleanup();
    vi.resetAllMocks();
    apiFetch.mockResolvedValue(existingService);
  });

  it("initializes a new service with zero hours and minutes", () => {
    render(<ServiceForm />);

    expect(screen.getByLabelText("Hours").value).toBe("0");
    expect(screen.getByLabelText("Minutes").value).toBe("0");
  });

  it("converts hours and minutes into a total duration", async () => {
    const user = userEvent.setup();

    render(<ServiceForm />);

    await user.selectOptions(screen.getByLabelText("Hours"), "1");
    await user.selectOptions(screen.getByLabelText("Minutes"), "30");

    expect(screen.getByText("Duration: 1 hr 30 min")).toBeTruthy();
  });

  it("creates a service with the correct duration and price", async () => {
    const user = userEvent.setup();
    const onServiceCreated = vi.fn();

    render(<ServiceForm onServiceCreated={onServiceCreated} />);

    await fillServiceForm(user);

    await user.click(screen.getByRole("button", { name: "Save Service" }));

    expect(apiFetch).toHaveBeenCalledWith("/api/v1/services", {
      method: "POST",
      body: JSON.stringify({
        service: {
          title: "Hair Extensions",
          description: "",
          duration_minutes: 150,
          price: 25,
        },
      }),
    });

    expect(onServiceCreated).toHaveBeenCalledWith(existingService);
  });

  it("initializes an existing service with its saved duration", () => {
    render(<ServiceForm existingService={existingService} />);

    expect(screen.getByLabelText("Hours").value).toBe("1");
    expect(screen.getByLabelText("Minutes").value).toBe("30");
    expect(screen.getByLabelText("Price").value).toBe("100");
  });

  it("updates an existing service duration", async () => {
    const user = userEvent.setup();
    const onServiceUpdated = vi.fn();

    render(<ServiceForm existingService={existingService} onServiceUpdated={onServiceUpdated} />);

    await user.selectOptions(screen.getByLabelText("Hours"), "2");
    await user.selectOptions(screen.getByLabelText("Minutes"), "15");

    await user.click(screen.getByRole("button", { name: "Update Service" }));

    expect(apiFetch).toHaveBeenCalledWith("/api/v1/services/2", {
      method: "PATCH",
      body: JSON.stringify({
        service: {
          title: "Consultation",
          description: "Initial consultation",
          duration_minutes: 135,
          price: 100,
        },
      }),
    });

    expect(onServiceUpdated).toHaveBeenCalledWith(existingService);
  });

  it("requires a service name and price", async () => {
    const user = userEvent.setup();

    render(<ServiceForm />);

    await user.click(screen.getByRole("button", { name: "Save Service" }));

    expect(screen.getByText("Service name can't be blank.")).toBeTruthy();

    expect(screen.getByText("Price is required.")).toBeTruthy();
    expect(apiFetch).not.toHaveBeenCalled();
  });

  it.each(["abc", "-10", "12.345", "1e3"])("rejects an invalid price of %s", async (price) => {
    const user = userEvent.setup();

    render(<ServiceForm />);

    await fillServiceForm(user, price);

    await user.click(screen.getByRole("button", { name: "Save Service" }));

    expect(screen.getByText("Please enter a valid price (e.g. 25.00).")).toBeTruthy();

    expect(apiFetch).not.toHaveBeenCalled();
  });

  it("allows a free service", async () => {
    const user = userEvent.setup();

    render(<ServiceForm />);

    await fillServiceForm(user, "0");

    await user.click(screen.getByRole("button", { name: "Save Service" }));

    const payload = JSON.parse(apiFetch.mock.calls[0][1].body);

    expect(payload.service.price).toBe(0);
  });

  it("rejects a zero-duration service", async () => {
    const user = userEvent.setup();

    render(<ServiceForm />);

    await user.type(screen.getByLabelText("Service Name"), "Consultation");
    await user.type(screen.getByLabelText("Price"), "25");

    await user.click(screen.getByRole("button", { name: "Save Service" }));

    expect(screen.getByText("Duration must be greater than 0 minutes.")).toBeTruthy();

    expect(apiFetch).not.toHaveBeenCalled();
  });

  it("displays a friendly duplicate service error", async () => {
    const user = userEvent.setup();

    apiFetch.mockRejectedValueOnce({
      message: "Validation failed.",
      validationErrors: [
        {
          field: "title",
          message: "has already been taken",
        },
      ],
    });

    render(<ServiceForm />);

    await fillServiceForm(user);

    await user.click(screen.getByRole("button", { name: "Save Service" }));

    expect(await screen.findByText("A service with that name already exists.")).toBeTruthy();
  });

  it("allows retrying after a failed save", async () => {
    const user = userEvent.setup();
    const onServiceCreated = vi.fn();

    apiFetch.mockRejectedValueOnce(new Error("Unable to save service.")).mockResolvedValueOnce(existingService);

    render(<ServiceForm onServiceCreated={onServiceCreated} />);

    await fillServiceForm(user);

    await user.click(screen.getByRole("button", { name: "Save Service" }));

    await screen.findByText("Unable to save service.");

    await user.click(screen.getByRole("button", { name: "Save Service" }));

    expect(apiFetch).toHaveBeenCalledTimes(2);
    expect(onServiceCreated).toHaveBeenCalledWith(existingService);
    expect(screen.queryByText("Unable to save service.")).toBeNull();
  });

  it("archives an existing service", async () => {
    const user = userEvent.setup();
    const onServiceDeleted = vi.fn();

    render(<ServiceForm existingService={existingService} onServiceDeleted={onServiceDeleted} />);

    await user.click(screen.getByRole("button", { name: "Archive Service" }));

    expect(apiFetch).toHaveBeenCalledWith("/api/v1/services/2", {
      method: "DELETE",
    });

    expect(onServiceDeleted).toHaveBeenCalledWith(2);
  });
});
