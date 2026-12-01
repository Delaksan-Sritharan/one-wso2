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
import { regionLineCode } from "./regionLine";

const rules = [
  { region: "APAC", subRegion: "India", lineCode: "SALES_IN" },
  { region: "APAC", lineCode: "SALES_APAC" },
  { region: "Americas*", lineCode: "SALES_AM" },
  { region: "Nowhere" },
  { region: "Germany", lineCode: "SALES_DE" },
];

describe("regionLineCode", () => {
  it("prefers the sub region rule, then the region rule, then a prefix rule", () => {
    expect(regionLineCode(rules, "APAC", "India")).toBe("SALES_IN");
    expect(regionLineCode(rules, "apac", "Japan")).toBe("SALES_APAC");
    expect(regionLineCode(rules, "Americas North", "Canada")).toBe("SALES_AM");
  });
  it("matches a sub region name that is a region row, and gives nothing for no rule or a rule with no line", () => {
    expect(regionLineCode(rules, "EU", "Germany")).toBe("SALES_DE");
    expect(regionLineCode(rules, "EU", "France")).toBe("");
    expect(regionLineCode(rules, "Nowhere", "")).toBe("");
    expect(regionLineCode(rules, "", "")).toBe("");
  });
});
