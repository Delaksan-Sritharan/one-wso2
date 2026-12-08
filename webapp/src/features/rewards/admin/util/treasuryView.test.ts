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
import { treasury } from "@features/rewards/testing/fixtures";
import { TREASURY_MISMATCH_TEXT, treasuryBannerText, treasuryCardText, treasuryLevel } from "./treasuryView";

describe("treasuryLevel", () => {
  it("is ok for a treasury that reports enough coins", () => {
    expect(treasuryLevel(treasury())).toBe("ok");
  });

  it("is low for a balance under the warning level", () => {
    expect(treasuryLevel(treasury({ low: true, balance: "950" }))).toBe("low");
  });

  it("is low for a low flag that comes with no balance", () => {
    expect(treasuryLevel(treasury({ low: true, balance: null }))).toBe("low");
  });

  it("is mismatch when the guard found another wallet, whatever else the answer says", () => {
    expect(treasuryLevel(treasury({ pinState: "mismatch", balance: null }))).toBe("mismatch");
    expect(treasuryLevel(treasury({ pinState: "mismatch", low: true, balance: "950" }))).toBe("mismatch");
  });

  it.each(["error", "unknown"] as const)("is unreadable when the guard is %s with no balance", (pinState) => {
    expect(treasuryLevel(treasury({ pinState, balance: null }))).toBe("unreadable");
  });

  it("is unreadable when the guard is ok but no balance is reported", () => {
    expect(treasuryLevel(treasury({ balance: null }))).toBe("unreadable");
  });

  it("is ok for a balance that is reported with the guard not ok, since the balance is the news", () => {
    expect(treasuryLevel(treasury({ pinState: "error", balance: "4950" }))).toBe("ok");
  });
});

describe("treasuryCardText", () => {
  it("names the balance and the warning level when the treasury is low", () => {
    expect(treasuryCardText(treasury({ low: true, balance: "950" }))).toBe(
      "The treasury is running low: 950 coins left, below the warning level of 1,000 coins. " +
        "Payments fail once it can't cover them.",
    );
  });

  it("says only that it is low when there is no balance to name", () => {
    expect(treasuryCardText(treasury({ low: true, balance: null }))).toBe("The treasury is running low.");
  });
});

describe("treasuryBannerText", () => {
  it("names the balance when the treasury is low", () => {
    expect(treasuryBannerText(treasury({ low: true, balance: "950" }))).toBe(
      "The Rewards treasury is running low: 950 coins left.",
    );
  });

  it("says only that it is low when there is no balance to name", () => {
    expect(treasuryBannerText(treasury({ low: true, balance: null }))).toBe("The Rewards treasury is running low.");
  });
});

describe("TREASURY_MISMATCH_TEXT", () => {
  it("says payments are on hold and who to ask", () => {
    expect(TREASURY_MISMATCH_TEXT).toBe(
      "The treasury wallet doesn't match Rewards' setup, so payments are on hold. " +
        "Ask the Rewards team to check it.",
    );
  });
});
