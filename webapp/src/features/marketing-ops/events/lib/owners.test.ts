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

// The browser's copy of the Lead Owner rule — worded exactly as the server's
// (invariants.lead_owner_problems), so nothing changes when review runs.

import { describe, expect, it } from "vitest";
import {
  evenSplit,
  leadOwnerHint,
  leadOwnerProblem,
  leadOwnersMissing,
  leadOwnersProblems,
  normaliseOwner,
} from "./owners";

const BAD = ["nadia@gmail.com", "nadia@wso2.com.evil.io", "nadia@mail.wso2.com", "nadia@wso2", "Nadia <nadia@wso2.com>"];

describe("Lead Owner", () => {
  it.each(["nadia.owner@wso2.com", " Nadia.Owner@ChoreoLabs.com ", "a.b+c@wso2.com"])("accepts %s", (v) => {
    expect(leadOwnerProblem(v)).toBeNull();
  });

  it.each(BAD)("refuses %s", (v) => {
    expect(leadOwnerProblem(v)).toBe(
      `“${normaliseOwner(v)}” isn’t a WSO2 address. Use the Lead Owner’s @wso2.com or @choreolabs.com email.`,
    );
  });

  it("is required", () => {
    expect(leadOwnerProblem("  ")).toBe("Add the Lead Owner — who owns these leads in Salesforce.");
    expect(leadOwnerHint("").text).toMatch(/^Required\. The SDR who owns these leads/);
  });
});


it("stores lower-case and trimmed", () => {
  expect(normaliseOwner(" Nadia@WSO2.com ")).toBe("nadia@wso2.com");
});

const shares = (...pairs: [string, number][]) => pairs.map(([email, percent]) => ({ email, percent }));

describe("several Lead Owners", () => {
  it("splits 100 as evenly as whole numbers allow", () => {
    expect(evenSplit(1)).toEqual([100]);
    expect(evenSplit(2)).toEqual([50, 50]);
    expect(evenSplit(3)).toEqual([34, 33, 33]);
    expect(evenSplit(5)).toEqual([20, 20, 20, 20, 20]);
    expect(evenSplit(0)).toEqual([]);
  });

  it("accepts shares that add up to 100", () => {
    expect(leadOwnersProblems(shares(["a@wso2.com", 50], ["b@wso2.com", 50]))).toEqual([]);
    expect(leadOwnersMissing(shares(["a@wso2.com", 50], ["b@wso2.com", 50]))).toBeNull();
  });

  it("words each problem as the server does", () => {
    expect(leadOwnersProblems(shares(["a@wso2.com", 50], ["b@wso2.com", 40]))).toEqual([
      "The Lead Owners’ shares add up to 90%, not 100%.",
    ]);
    expect(leadOwnersProblems(shares(["a@wso2.com", 100], ["b@wso2.com", 0]))).toContain(
      "Every Lead Owner needs a share above 0%.",
    );
    expect(leadOwnersProblems(shares(["a@wso2.com", 50], [" A@WSO2.com", 50]))).toContain(
      "“a@wso2.com” is listed twice as a Lead Owner.",
    );
    const six = shares(...([0, 1, 2, 3, 4].map((i) => [`o${i}@wso2.com`, 10]) as [string, number][]), ["o5@wso2.com", 50]);
    expect(leadOwnersProblems(six)).toEqual(["At most 5 Lead Owners."]);
  });

  it("leaves out rows without an address", () => {
    expect(leadOwnersProblems(shares(["a@wso2.com", 100], ["  ", 0]))).toEqual([]);
    expect(leadOwnersMissing(shares(["", 100]))).toBe("the Lead Owner (SDR owner)");
  });
});
