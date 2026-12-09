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
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import BlockView from "./BlockView";
import { isBlock } from "./blocks";

describe("block validation", () => {
  it("rejects unknown types, empty lists and out-of-range quiz answers", () => {
    expect(isBlock({ type: "html", body: "<b>x</b>" })).toBe(false);
    expect(isBlock({ type: "tabs", tabs: [] })).toBe(false);
    expect(isBlock({ type: "quiz", passMark: 1, questions: [{ q: "a", options: ["x", "y"], answer: 2, why: "" }] })).toBe(false);
    expect(isBlock(null)).toBe(false);
  });
  it("accepts a minimal valid block of each kind", () => {
    expect(isBlock({ type: "text", paragraphs: ["a"] })).toBe(true);
    expect(isBlock({ type: "table", columns: ["a"], rows: [["1"]] })).toBe(true);
    expect(isBlock({ type: "callout", kind: "gap", text: "no pricing" })).toBe(true);
  });
});

describe("BlockView", () => {
  it("shows a notice instead of crashing on bad data", () => {
    render(<BlockView block={{ type: "cards", mode: "static", cards: [] }} />);
    expect(screen.getByText("This section can't be displayed.")).toBeInTheDocument();
  });
  it("filters cards by tag", async () => {
    render(<BlockView block={{ type: "cards", mode: "filter", cards: [{ title: "A", body: "a", tag: "x" }, { title: "B", body: "b", tag: "y" }] }} />);
    await userEvent.click(screen.getByRole("button", { name: "y" }));
    expect(screen.queryByText("A")).toBeNull();
    expect(screen.getByText("B")).toBeInTheDocument();
  });
  it("switches tabs and steps through a deck", async () => {
    render(<><BlockView block={{ type: "tabs", tabs: [{ label: "One", paragraphs: ["first"] }, { label: "Two", paragraphs: ["second"] }] }} />
      <BlockView block={{ type: "steps", mode: "deck", steps: [{ title: "S1", body: "" }, { title: "S2", body: "" }] }} /></>);
    await userEvent.click(screen.getByRole("tab", { name: "Two" }));
    expect(screen.getByText("second")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByText("S2")).toBeInTheDocument();
  });
  it("scores the knowledge check and locks answers", async () => {
    render(<BlockView block={{ type: "quiz", passMark: 1, questions: [{ q: "Q?", options: ["right", "wrong"], answer: 0, why: "because" }] }} />);
    await userEvent.click(screen.getByRole("button", { name: "right" }));
    expect(screen.getByText(/1 of 1 correct\. Passed\./)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "wrong" })).toBeDisabled();
  });
});
