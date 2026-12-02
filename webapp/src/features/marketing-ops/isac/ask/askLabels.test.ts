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

import { describe, expect, it } from "vitest";
import { dayBucket, stepFilters, stepOutcome } from "./askLabels";

describe("trace wording", () => {
  it("lists a step's filters without paging", () => {
    expect(stepFilters({ region: "APAC", industries: ["Banking", "Retail"], page: 2, size: null })).toEqual([
      "region: APAC",
      "industries: Banking, Retail",
    ]);
  });

  it("says how a step ended", () => {
    expect(stepOutcome({ tool: "x", input: {} })).toBe("running…");
    expect(stepOutcome({ tool: "x", input: {}, done: true, total: 1, ms: 1500 })).toBe("1 result · 1.5s");
    expect(stepOutcome({ tool: "x", input: {}, done: true })).toBe("done");
    expect(stepOutcome({ tool: "x", input: {}, done: true, error: "boom" })).toBe("failed");
  });
});

describe("dayBucket", () => {
  const now = new Date(2026, 11, 2, 15, 0);
  it("groups conversations by when they were last used", () => {
    expect(dayBucket(new Date(2026, 11, 2, 9).toISOString(), now)).toBe("Today");
    expect(dayBucket(new Date(2026, 11, 1, 9).toISOString(), now)).toBe("Yesterday");
    expect(dayBucket(new Date(2026, 10, 28, 9).toISOString(), now)).toBe("Previous 7 days");
    expect(dayBucket(new Date(2026, 9, 1).toISOString(), now)).toBe("Earlier");
    expect(dayBucket(null, now)).toBe("Earlier");
  });
});
