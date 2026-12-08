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
import {
  ARR_BANDS,
  MEASURE_FIELD,
  bandForArr,
  bucketForEmployeeCount,
  summarizeDealSize,
  type DealSizeAccount,
} from "./topLineDealSize";

// The ARR band by employee bucket grid and the five ARR Category rules, ported
// from the MIS app's `dealSizeVsCustomerSizeApi.test.js`.

const account = (id: string, arr: number, employeeCount = "51-200", extra: Partial<DealSizeAccount> = {}): DealSizeAccount => ({
  id,
  employeeCount,
  arrGrandTotal: arr,
  ...extra,
});

const options = (category: string) => ({ category, measureField: MEASURE_FIELD.ALL_BU });

describe("bucketForEmployeeCount", () => {
  it("matches the seven real bands as they are written", () => {
    expect(bucketForEmployeeCount("11-50")).toBe("11-50");
    expect(bucketForEmployeeCount("10001+")).toBe("10001+");
  });

  it("folds blanks, N/A and anything unrecognised into unknown", () => {
    for (const raw of [null, undefined, "", "  ", "N/A", "lots"]) {
      expect(bucketForEmployeeCount(raw)).toBe("unknown");
    }
  });

  it("folds the one stray 5K-10K value into 5001-10000", () => {
    expect(bucketForEmployeeCount("5K-10K")).toBe("5001-10000");
  });
});

describe("bandForArr", () => {
  it("puts each boundary in the band that starts there", () => {
    expect(bandForArr(49_999)).toBe("lt50k");
    expect(bandForArr(50_000)).toBe("50to100k");
    expect(bandForArr(300_000)).toBe("300kto1m");
    expect(bandForArr(1_000_000)).toBe("gt1m");
  });

  it("bands a Reduction by its size, not by its sign", () => {
    expect(bandForArr(-250_000)).toBe("100to300k");
  });

  it("has five bands", () => {
    expect(ARR_BANDS).toHaveLength(5);
  });
});

describe("summarizeDealSize", () => {
  it("Exit counts every account with ARR in the period's own book", () => {
    const { total, bandTotals, bucketTotals } = summarizeDealSize(
      [account("a", 60_000, "11-50"), account("b", 20_000, "11-50"), account("c", 0)],
      [],
      options("Exit"),
    );
    expect(total).toEqual({ arr: 80_000, customers: 2 });
    expect(bandTotals["50to100k"]).toEqual({ arr: 60_000, customers: 1 });
    expect(bucketTotals["11-50"]).toEqual({ arr: 80_000, customers: 2 });
  });

  it("New is an account with no ARR before and ARR now", () => {
    const { total } = summarizeDealSize([account("a", 40_000), account("b", 10_000)], [account("b", 10_000)], options("New"));
    expect(total).toEqual({ arr: 40_000, customers: 1 });
  });

  it("Expansion is the growth of an account that had ARR before", () => {
    const { total } = summarizeDealSize([account("a", 150_000)], [account("a", 100_000)], options("Expansion"));
    expect(total).toEqual({ arr: 50_000, customers: 1 });
  });

  it("Reduction is negative, still above zero, and banded by its size", () => {
    const { total, bandTotals } = summarizeDealSize([account("a", 100_000)], [account("a", 400_000)], options("Reduction"));
    expect(total).toEqual({ arr: -300_000, customers: 1 });
    expect(bandTotals["100to300k"].customers).toBe(0);
    expect(bandTotals["300kto1m"]).toEqual({ arr: -300_000, customers: 1 });
  });

  it("Lost takes the prior ARR and the employee bucket from the prior book", () => {
    const { total, bucketTotals } = summarizeDealSize([], [account("a", 70_000, "201-500")], options("Lost"));
    expect(total).toEqual({ arr: 70_000, customers: 1 });
    expect(bucketTotals["201-500"].customers).toBe(1);
  });

  it("skips an account whose chosen measure is zero in both books", () => {
    const software = { category: "Exit", measureField: MEASURE_FIELD.ALL_SOFTWARE };
    const cloudOnly = account("a", 90_000, "51-200", { arrSoftwareTotal: 0, arrCloudTotal: 90_000 });
    expect(summarizeDealSize([cloudOnly], [], software).total).toEqual({ arr: 0, customers: 0 });
  });

  it("splits Moesif's May 2025 book out of New as Acquired", () => {
    const moesifByDate = {
      "2025-04-01": [account("m", 0, "51-200", { moesifBuTotal: 0 })],
      "2025-06-30": [account("m", 30_000, "51-200", { moesifBuTotal: 30_000 })],
    };
    const windowed = { columnStart: "2024-12-31", columnEnd: "2025-12-31", moesifByDate };
    const current = [account("m", 50_000, "51-200", { moesifBuTotal: 30_000 })];

    const acquired = summarizeDealSize(current, [], { ...options("Acquired"), ...windowed });
    const added = summarizeDealSize(current, [], { ...options("New"), ...windowed });

    expect(acquired.total).toEqual({ arr: 30_000, customers: 1 });
    expect(added.total).toEqual({ arr: 20_000, customers: 1 });
  });
});
