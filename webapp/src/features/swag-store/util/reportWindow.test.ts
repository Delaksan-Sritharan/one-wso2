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
import { inZone } from "@/test/timeZone";
import { monthStart, reportWindow } from "./reportWindow";

describe("reportWindow", () => {
  it("runs from the first day's local midnight to the midnight after the last day", () => {
    const { from, to } = reportWindow("2026-11-01", "2026-11-30");
    expect(new Date(from)).toEqual(new Date(2026, 10, 1));
    expect(new Date(to)).toEqual(new Date(2026, 11, 1));
  });

  it("makes one whole day of a single date", () => {
    const { from, to } = reportWindow("2026-12-31", "2026-12-31");
    expect(new Date(from)).toEqual(new Date(2026, 11, 31));
    expect(new Date(to)).toEqual(new Date(2027, 0, 1));
  });

  it("starts each day at local midnight east of UTC too, which is the evening before in UTC", () => {
    // Colombo is UTC+05:30, so its midnight is 18:30Z the day before.
    expect(inZone("Asia/Colombo", () => reportWindow("2026-11-01", "2026-11-30"))).toEqual({
      from: "2026-10-31T18:30:00.000Z",
      to: "2026-11-30T18:30:00.000Z",
    });
  });
});

describe("monthStart", () => {
  it("is the first of the month", () => {
    expect(monthStart("2026-12-10")).toBe("2026-12-01");
  });
});
