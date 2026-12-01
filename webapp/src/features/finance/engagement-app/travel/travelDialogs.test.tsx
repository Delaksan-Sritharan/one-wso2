// Copyright (c) 2026 WSO2 LLC. (https://www.wso2.com).
//
// WSO2 LLC. licenses this file to you under the Apache License,
// Version 2.0 (the "License"); you may not use this file except
// in compliance with the License.
// You may obtain a copy of the License at
//
// http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing,
// software distributed under the License is distributed on an
// "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY
// KIND, either express or implied. See the License for the
// specific language governing permissions and limitations
// under the License.

import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ access: {} as Record<string, unknown>, detail: undefined as unknown, detailJob: undefined as string | undefined, detailError: false }));
vi.mock("../api/useEngagementUserInfo", () => ({ useEngagementAccess: () => state.access }));
vi.mock("../api/useEngagementApi", () => ({
  useReferenceData: () => ({ data: { travelAgents: ["Acme Travel"] } }),
  useVisaOptions: () => ({ data: [], isPending: false, isError: false }),
  useTravelRequest: (job?: string) => {
    state.detailJob = job;
    return { data: job ? state.detail : undefined, isError: state.detailError };
  },
  useTripPayments: () => ({ data: undefined }),
}));
vi.mock("../api/useEngagementMutations", () => ({
  useUpdateTravelRequest: () => ({ mutate: vi.fn(), isPending: false }),
  useIdempotencyKey: () => ({ key: "k", renew: vi.fn() }),
  useAddInvoice: () => ({}),
  useAddPerDiem: () => ({}),
  useAddTravelCard: () => ({}),
  useSavePayment: () => ({}),
}));
vi.mock("@context/notifications/NotificationsContext", () => ({ useNotifications: () => ({ showSuccess: vi.fn() }) }));

import { render, screen } from "@testing-library/react";
import type { TravelRequest, TravelRequestSummary } from "../api/engagementTypes";
import { AssignDialog, UpdateTravelDialog } from "./travelDialogs";

const held = { budget: { jobNumber: "TRV-1", line: { lineId: 7, name: "Sales: EU" }, approval: { status: "Pending" } } };
const summary = { jobNumber: "TRV-1", status: "New", country: "Germany", start: "2027-02-01", end: "2027-02-05", location: "Colombo", traveller: { name: "Tess Traveller", email: "t@example.com" } } as unknown as TravelRequestSummary;
const trip = { ...summary, status: "In Progress", budget: held.budget, actions: { update: true, editAgency: true } } as unknown as TravelRequest;
const ZERO = { p: { t: { has: () => true } }, isAgent: false, agencyScope: false };

beforeEach(() => {
  state.access = { ...ZERO, budgetsEnforcing: true };
  state.detail = held;
  state.detailJob = undefined;
  state.detailError = false;
});

describe("AssignDialog budget hold", () => {
  it("disables the agent and says why while the budget approval holds the trip, once budget approval has started", () => {
    render(<AssignDialog trip={summary} onClose={() => undefined} />);
    expect(screen.getByRole("combobox", { name: /Travel Agent/ })).toHaveAttribute("aria-disabled", "true");
    expect(screen.getByText("Waiting for budget approval")).toBeInTheDocument();
  });

  it("does not treat a failed budget read as nothing holding the trip", () => {
    state.detail = undefined;
    state.detailError = true;
    render(<AssignDialog trip={summary} onClose={() => undefined} />);
    expect(screen.getByRole("combobox", { name: /Travel Agent/ })).toHaveAttribute("aria-disabled", "true");
    expect(screen.getByText("The budget check could not be read. Close this and try again.")).toBeInTheDocument();
  });

  it("neither reads the trip's budget nor holds anything before go-live", () => {
    state.access = { ...ZERO, budgetsEnforcing: false };
    render(<AssignDialog trip={summary} onClose={() => undefined} />);
    expect(state.detailJob).toBeUndefined();
    expect(screen.getByRole("combobox", { name: /Travel Agent/ })).not.toHaveAttribute("aria-disabled", "true");
    expect(screen.queryByText("Waiting for budget approval")).not.toBeInTheDocument();
  });
});

describe("UpdateTravelDialog budget hold", () => {
  it("holds the agent with the reason while the budget holds the trip", () => {
    render(<UpdateTravelDialog trip={trip} onClose={() => undefined} />);
    expect(screen.getByText("Waiting for budget approval")).toBeInTheDocument();
  });

  it("holds nothing before go-live, and nothing for an agent", () => {
    state.access = { ...ZERO, budgetsEnforcing: false };
    const { unmount } = render(<UpdateTravelDialog trip={trip} onClose={() => undefined} />);
    expect(screen.queryByText("Waiting for budget approval")).not.toBeInTheDocument();
    unmount();
    state.access = { ...ZERO, isAgent: true, budgetsEnforcing: true };
    render(<UpdateTravelDialog trip={trip} onClose={() => undefined} />);
    expect(screen.queryByText("Waiting for budget approval")).not.toBeInTheDocument();
  });
});
