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

import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { MyNextStep } from "../../nextSteps/types";
import { task } from "../../nextSteps/testing/fixtures";

const state = vi.hoisted(() => ({
  enabled: true,
  configured: true,
  query: { data: undefined, error: null, isLoading: false } as {
    data: MyNextStep[] | undefined;
    error: unknown;
    isLoading: boolean;
  },
}));

vi.mock("../../meddpicc/api/useMeddpiccData", () => ({ isEchoBackendConfigured: () => state.configured }));
vi.mock("../../nextSteps/api/useNextSteps", () => ({
  isNextStepsEnabled: () => state.enabled,
  useMyNextSteps: () => state.query,
}));

import { HttpError } from "@api/http";
import MyNextStepsSection from "./MyNextStepsSection";

const step = (overrides: Partial<MyNextStep> = {}): MyNextStep => ({
  ...task(),
  opportunityName: "Acme IAM",
  accountName: "Acme",
  stageName: "Qualify",
  ...overrides,
});

const renderSection = () =>
  render(
    <MemoryRouter>
      <MyNextStepsSection />
    </MemoryRouter>,
  );

beforeEach(() => {
  state.enabled = true;
  state.configured = true;
  state.query = { data: undefined, error: null, isLoading: false };
});

describe("MyNextStepsSection", () => {
  it("lists the person's open steps, each linking to its deal's Next steps", () => {
    state.query.data = [step(), step({ id: 2, action: "Send the proposal", overdue: true, dueDate: "2026-12-10" })];
    renderSection();

    expect(screen.getByRole("heading", { name: "My next steps" })).toBeInTheDocument();
    expect(screen.getByText("2 open · 1 overdue")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Deep-dive with the platform team" })).toHaveAttribute(
      "href",
      "/sales/deals/006E200000AAAAAIAA?tab=next-steps",
    );
    expect(screen.getByText("Overdue, 10 Dec 2026")).toBeInTheDocument();
  });

  it("says when nothing is waiting", () => {
    state.query.data = [];
    renderSection();

    expect(screen.getByText(/Nothing is waiting on you/)).toBeInTheDocument();
  });

  it("shows nothing while Next Steps is off", () => {
    state.enabled = false;
    state.query.data = [step()];
    const { container } = renderSection();

    expect(container).toBeEmptyDOMElement();
  });

  it("shows nothing to someone the backend refuses, and an error otherwise", () => {
    state.query.error = new HttpError("mine", 403, "");
    const { container, rerender } = renderSection();
    expect(container).toBeEmptyDOMElement();

    state.query.error = new HttpError("mine", 500, "");
    rerender(
      <MemoryRouter>
        <MyNextStepsSection />
      </MemoryRouter>,
    );
    expect(screen.getByText(/Your next steps did not load/)).toBeInTheDocument();
  });
});
