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

import { describe, expect, it } from "vitest";
import { assignHold } from "./assignHold";

const line = { lineId: 1, name: "Sales: EU" };

describe("assignHold", () => {
  it("holds a trip with no budget line, in a budget year", () => {
    expect(assignHold({ line: undefined })).toBe("Set the budget line first");
    expect(assignHold({ line: undefined, approval: { status: "Approved" } })).toBe("Set the budget line first");
  });
  it("holds a Pending or Rejected trip with the reason", () => {
    expect(assignHold({ line, approval: { status: "Pending" } })).toBe("Waiting for budget approval");
    expect(assignHold({ line, approval: { status: "Rejected" } })).toBe("Budget rejected. Choose another line first.");
  });
  it("lets a trip with a line that is approved or needs no approval through", () => {
    expect(assignHold({ line, approval: { status: "Approved" } })).toBeUndefined();
    expect(assignHold({ line })).toBeUndefined();
  });
  it("holds nothing for a trip outside every budget year (no budget view)", () => {
    expect(assignHold(undefined)).toBeUndefined();
  });
});
