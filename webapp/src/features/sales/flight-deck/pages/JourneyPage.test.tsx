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

import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { describe, expect, it } from "vitest";
import JourneyPage from "./JourneyPage";

const at = (url: string) => render(
  <MemoryRouter initialEntries={[url]}><Routes><Route path="/journey/:product/:stage" element={<JourneyPage />} /></Routes></MemoryRouter>,
);

describe("journey page", () => {
  it("shows the stage, its sections and where they were built from", () => {
    at("/journey/sample/platform");
    expect(screen.getByRole("heading", { level: 1, name: /Product overview/ })).toBeInTheDocument();
    expect(screen.getAllByRole("region").length).toBe(8);
    expect(screen.getAllByText("Product deck").length).toBeGreaterThan(0);
    expect(screen.getAllByRole("link", { name: /Business problems/ })).toHaveLength(2);
  });
  it("says so when a stage has no sections", () => {
    at("/journey/sample/pricing");
    expect(screen.getByText("Nothing has been added to this stage yet.")).toBeInTheDocument();
  });
  it("says there is no journey for an unknown product or stage", () => {
    at("/journey/nope/platform");
    expect(screen.getByText(/no sales journey here yet/)).toBeInTheDocument();
  });
});
