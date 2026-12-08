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

import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import MultiYearNotice from "./MultiYearNotice";

// 2026-12-08: multi-year deals go through RevOps and Deal Desk for now,
// behind ONE_WSO2_CADO2_MULTI_YEAR_NOTICE.
describe("MultiYearNotice", () => {
  const original = window.config;
  const configure = (on: unknown) => {
    window.config = { ...(original ?? {}), ONE_WSO2_CADO2_MULTI_YEAR_NOTICE: on } as Window["config"];
  };
  beforeEach(() => configure(true));
  afterEach(() => {
    window.config = original;
  });

  it.each([2, 3])("asks to contact RevOps and Deal Desk on a %i-year quote", (years) => {
    render(<MultiYearNotice yearCount={years} />);
    const notice = screen.getByLabelText("Multi-year deal");
    expect(notice).toHaveTextContent("Multi-year deal");
    expect(notice).toHaveTextContent("For now, please contact RevOps and Deal Desk before creating or submitting a multi-year deal, as additional coordination is required.");
  });

  it("shows nothing on a one-year quote", () => {
    const { container } = render(<MultiYearNotice yearCount={1} />);
    expect(container).toBeEmptyDOMElement();
  });

  it.each([undefined, false, "false"])("shows nothing while the setting is %s", (on) => {
    configure(on);
    const { container } = render(<MultiYearNotice yearCount={2} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('takes the setting as the string "true" too', () => {
    configure("true");
    render(<MultiYearNotice yearCount={2} />);
    expect(screen.getByLabelText("Multi-year deal")).toBeInTheDocument();
  });
});
