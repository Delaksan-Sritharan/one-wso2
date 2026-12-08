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

import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import MultiYearNotice from "./MultiYearNotice";

/** GET /feature-flags as the CPQ backend answers (D193); undefined while loading or failed. */
type Notice = { title: string; message: string };
const flags: { data: { multiYearNotice: Notice | null } | undefined } = { data: undefined };
const DEFAULT: Notice = { title: "Multi-year deal", message: "For now, please contact RevOps and Deal Desk before creating or submitting a multi-year deal, as additional coordination is required." };

vi.mock("@features/sales/cado2/quotes/api/useQuoteApi", () => ({
  useFeatureFlags: () => ({ data: flags.data, error: null, isPending: false }),
}));

// 2026-12-08 (D193): multi-year deals go through RevOps and Deal Desk for now,
// behind CPQ_MULTI_YEAR_NOTICE on the CPQ backend, in its wording.
describe("MultiYearNotice", () => {
  beforeEach(() => {
    flags.data = { multiYearNotice: DEFAULT };
  });

  it.each([2, 3])("asks to contact RevOps and Deal Desk on a %i-year quote", (years) => {
    render(<MultiYearNotice yearCount={years} />);
    const notice = screen.getByLabelText("Multi-year deal");
    expect(notice).toHaveTextContent("Multi-year deal");
    expect(notice).toHaveTextContent(DEFAULT.message);
  });

  it("shows the backend's wording, with or without a title", () => {
    flags.data = { multiYearNotice: { title: "Heads up", message: "Talk to Deal Desk first." } };
    const { unmount } = render(<MultiYearNotice yearCount={2} />);
    expect(screen.getByText("Heads up")).toBeInTheDocument();
    expect(screen.getByLabelText("Multi-year deal")).toHaveTextContent("Talk to Deal Desk first.");
    unmount();

    flags.data = { multiYearNotice: { title: "", message: "Talk to Deal Desk first." } };
    render(<MultiYearNotice yearCount={2} />);
    expect(screen.getByLabelText("Multi-year deal")).toHaveTextContent(/^Talk to Deal Desk first\.$/);
  });

  it("shows nothing on a one-year quote", () => {
    const { container } = render(<MultiYearNotice yearCount={1} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("shows nothing while the backend has it off", () => {
    flags.data = { multiYearNotice: null };
    const { container } = render(<MultiYearNotice yearCount={2} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("shows nothing while the flags load, or when they can't be read", () => {
    flags.data = undefined;
    const { container } = render(<MultiYearNotice yearCount={2} />);
    expect(container).toBeEmptyDOMElement();
  });
});
