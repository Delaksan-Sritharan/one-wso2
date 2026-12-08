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
import { salesDashboardDate, salesGreeting } from "./salesGreeting";

// Local-time dates, because the greeting follows the viewer's own clock.
const at = (hour: number, minute = 0) => new Date(2026, 11, 7, hour, minute);

describe("salesGreeting", () => {
  it("greets by the part of the day, switching at noon and at five", () => {
    expect(salesGreeting(at(0), "Alex")).toBe("Good morning, Alex");
    expect(salesGreeting(at(11, 59), "Alex")).toBe("Good morning, Alex");
    expect(salesGreeting(at(12), "Alex")).toBe("Good afternoon, Alex");
    expect(salesGreeting(at(16, 59), "Alex")).toBe("Good afternoon, Alex");
    expect(salesGreeting(at(17), "Alex")).toBe("Good evening, Alex");
    expect(salesGreeting(at(23, 59), "Alex")).toBe("Good evening, Alex");
  });

  it("leaves the name out when there is none", () => {
    expect(salesGreeting(at(9))).toBe("Good morning");
    expect(salesGreeting(at(9), "")).toBe("Good morning");
    expect(salesGreeting(at(9), "   ")).toBe("Good morning");
  });

  it("trims the name", () => {
    expect(salesGreeting(at(9), "  Alex ")).toBe("Good morning, Alex");
  });
});

describe("salesDashboardDate", () => {
  it("writes the weekday, day, month and year without a comma", () => {
    expect(salesDashboardDate(new Date(2026, 11, 7))).toBe("Monday 7 December 2026");
  });
});
