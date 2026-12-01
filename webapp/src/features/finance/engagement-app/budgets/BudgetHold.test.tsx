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

import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { AssignAgentButton, BudgetHoldAlert } from "./BudgetHold";

describe("BudgetHoldAlert", () => {
  it("gives a Travel Agent neutral wording with no budget terms, whatever the hold", () => {
    for (const hold of ["NoLine", "Pending", "Rejected"] as const) {
      const { unmount, container } = render(<BudgetHoldAlert hold={hold} onlyAgent />);
      expect(container).toHaveTextContent("This travel request cannot be updated yet. The Travel Team will let you know when it can.");
      expect(container.textContent).not.toMatch(/budget|line|approv|reject/i);
      unmount();
    }
  });

  it("tells the Travel Team why, without 'until the Travel Team sets one'", () => {
    const { container, rerender } = render(<BudgetHoldAlert hold="NoLine" onlyAgent={false} />);
    expect(container).toHaveTextContent("has no budget line yet");
    expect(container.textContent).not.toMatch(/Travel Team sets/);
    rerender(<BudgetHoldAlert hold="Rejected" onlyAgent={false} />);
    expect(container).toHaveTextContent("was rejected");
    rerender(<BudgetHoldAlert hold="Pending" onlyAgent={false} />);
    expect(container).toHaveTextContent("waiting for budget approval");
  });
});

describe("AssignAgentButton", () => {
  it("assigns when nothing holds the trip", () => {
    const onAssign = vi.fn();
    render(<AssignAgentButton onAssign={onAssign} />);
    fireEvent.click(screen.getByRole("button", { name: "Assign Travel Agent" }));
    expect(onAssign).toHaveBeenCalled();
  });

  it("stays focusable while held, does nothing, and its reason is described to a screen reader", () => {
    const onAssign = vi.fn();
    render(<AssignAgentButton hold="Waiting for budget approval" onAssign={onAssign} />);
    const button = screen.getByRole("button", { name: "Assign Travel Agent" });
    expect(button).toHaveAttribute("aria-disabled", "true");
    expect(button).not.toBeDisabled();
    expect(button).toHaveAccessibleDescription("Waiting for budget approval");
    fireEvent.click(button);
    expect(onAssign).not.toHaveBeenCalled();
  });
});
