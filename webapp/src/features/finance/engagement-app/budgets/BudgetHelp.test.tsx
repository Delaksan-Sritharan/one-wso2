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

import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HowLineIsChosen, InfoTip } from "./BudgetHelp";
import { FIGURE_HELP } from "./figureHelp";

describe("InfoTip", () => {
  it.each(Object.entries(FIGURE_HELP))("is reachable by keyboard and explains %s", async (figure, text) => {
    render(<InfoTip figure={figure as keyof typeof FIGURE_HELP} />);
    await userEvent.tab();
    const button = screen.getByRole("button", { name: /^What is / });
    expect(button).toHaveFocus();
    await userEvent.hover(button);
    expect(await screen.findByRole("tooltip")).toHaveTextContent(text);
  });
});

describe("HowLineIsChosen", () => {
  it("explains that the allocation type decides the line, who can change it, and the conversion note", async () => {
    render(<HowLineIsChosen />);
    await userEvent.click(screen.getByRole("button", { name: "How is the line chosen?" }));
    const dialog = await screen.findByRole("dialog");
    expect(dialog.querySelectorAll("li")).toHaveLength(5);
    expect(dialog).toHaveTextContent("The allocation type decides the budget line. Nobody picks one for a single allocation.");
    expect(dialog).toHaveTextContent("Only a super admin of both apps can set another line.");
    expect(dialog).toHaveTextContent("Costs are converted to USD at NetSuite's rate on the day the trip is allocated.");
  });
});
