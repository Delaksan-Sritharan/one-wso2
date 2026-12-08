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
// KIND, either express or implied.  See the License for the
// specific language governing permissions and limitations
// under the License.


import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

const mutate = vi.hoisted(() => vi.fn());
vi.mock("../api/useEngagementMutations", () => ({
  useCreateTeamAllocation: () => ({ mutate, isPending: false }),
  useUpdateTeamAllocation: () => ({ mutate: vi.fn(), isPending: false }),
  useDeleteTeamAllocation: () => ({ mutateAsync: vi.fn() }),
  useUploadTeamAllocations: () => ({}),
  useValidateTeamUpload: () => ({}),
  useIdempotencyKey: () => ({ key: "k" }),
}));
vi.mock("../api/useEngagementApi", () => ({
  useEngagementTypes: () => ({ data: [] }),
  useOrgStructure: () => ({ data: undefined }),
  useReferenceData: () => ({ data: undefined }),
  useTeamAllocations: () => ({ data: [] }),
  ACCOUNT_SEARCH_LIMIT: 25,
  useAccounts: () => ({ data: [] }),
}));
vi.mock("@context/notifications/NotificationsContext", () => ({ useNotifications: () => ({ showSuccess: vi.fn() }) }));

import type { AllocationTypeDef } from "../api/engagementTypes";
import { TeamAllocationDialog } from "./TeamAllocationsPanel";

const types = [
  { id: "1", engagementTypeId: 1, name: "Customer Success - Digital", code: "CSD" },
  { id: "2", engagementTypeId: 1, name: "Customer Success - Cloud", code: "CSC" },
  { id: "3", engagementTypeId: 1, name: "Sales Enablement" },
] as unknown as AllocationTypeDef[];

describe("Team allocation dialog", () => {
  it("finds an allocation type by a part of its name, grouped under the engagement type", async () => {
    render(<TeamAllocationDialog who={{ email: "a@wso2.com", name: "A" }} types={types} groupName="Internal" today="2027-01-04" onClose={vi.fn()} />);
    const box = screen.getByRole("combobox", { name: /Select Allocation Type/ });
    await userEvent.type(box, "digital");
    const list = within(screen.getByRole("listbox"));
    expect(list.getByText("Internal")).toBeInTheDocument();
    expect(list.getAllByRole("option").map((o) => o.textContent)).toEqual(["Customer Success - Digital"]);
    fireEvent.click(list.getByRole("option"));
    expect(screen.getByLabelText(/Engagement Code/)).toHaveValue("CSD");
  });
});
