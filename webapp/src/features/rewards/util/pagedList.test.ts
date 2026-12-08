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
import { joinPages, joinPagesBy, nextOffset, previousOfSubject } from "./pagedList";

const page = (numbers: readonly string[], total = numbers.length) => ({
  items: numbers.map((claimNo) => ({ claimNo })),
  total,
});

describe("joinPages", () => {
  it("joins the pages in order", () => {
    const joined = joinPages([page(["RW-0001", "RW-0002"]), page(["RW-0003"])]);
    expect(joined.map((c) => c.claimNo)).toEqual(["RW-0001", "RW-0002", "RW-0003"]);
  });

  it("shows a claim once when the next page repeats it, keeping the first copy", () => {
    const first = { claimNo: "RW-0002", note: "first" };
    const again = { claimNo: "RW-0002", note: "again" };
    const joined = joinPages([{ items: [{ claimNo: "RW-0001" }, first] }, { items: [again, { claimNo: "RW-0003" }] }]);
    expect(joined.map((c) => c.claimNo)).toEqual(["RW-0001", "RW-0002", "RW-0003"]);
    expect(joined[1]).toBe(first);
  });

  it("is empty for no pages and for empty pages", () => {
    expect(joinPages([])).toEqual([]);
    expect(joinPages([page([])])).toEqual([]);
  });
});

describe("joinPagesBy", () => {
  const entry = (id: number, text = "") => ({ id, text });

  it("joins pages of any kind of item, each once by the key it is given, keeping the first copy", () => {
    const first = entry(2, "first");
    const joined = joinPagesBy(
      [{ items: [entry(3), first] }, { items: [entry(2, "again"), entry(1)] }],
      (item) => item.id,
    );
    expect(joined.map((e) => e.id)).toEqual([3, 2, 1]);
    expect(joined[1]).toBe(first);
  });

  it("is what joinPages does with the claim number", () => {
    const pages = [page(["RW-0001", "RW-0002"]), page(["RW-0002", "RW-0003"])];
    expect(joinPagesBy(pages, (c) => c.claimNo)).toEqual(joinPages(pages));
  });
});

describe("nextOffset", () => {
  it("pages items that are not claims too", () => {
    const first = { items: [{ id: 1 }, { id: 2 }], total: 3 };
    expect(nextOffset(first, [first])).toBe(2);
    const last = { items: [{ id: 3 }], total: 3 };
    expect(nextOffset(last, [first, last])).toBeUndefined();
  });

  it("is the number of claims loaded while more remain", () => {
    const first = page(["RW-0001", "RW-0002"], 5);
    expect(nextOffset(first, [first])).toBe(2);
    const second = page(["RW-0003", "RW-0004"], 5);
    expect(nextOffset(second, [first, second])).toBe(4);
  });

  it("is undefined once every claim is loaded", () => {
    const all = page(["RW-0001", "RW-0002"], 2);
    expect(nextOffset(all, [all])).toBeUndefined();
  });

  it("is undefined after an empty page, however large the total says it is", () => {
    const empty = page([], 90);
    expect(nextOffset(empty, [empty])).toBeUndefined();
    const first = page(["RW-0001"], 90);
    expect(nextOffset(empty, [first, empty])).toBeUndefined();
  });

  it("counts every page's claims, repeats included, as the backend counts its offset", () => {
    const first = page(["RW-0001", "RW-0002"], 4);
    const second = page(["RW-0002", "RW-0003"], 4);
    expect(nextOffset(second, [first, second])).toBeUndefined();
  });
});

describe("previousOfSubject", () => {
  const previous = { pages: ["old"] };

  it("keeps what was loaded for the same subject", () => {
    expect(previousOfSubject("user-1", previous, { queryKey: ["rewards", "user-1", "claims", "all"] })).toBe(previous);
  });

  it("drops what was loaded for another subject", () => {
    expect(previousOfSubject("user-2", previous, { queryKey: ["rewards", "user-1", "claims", "all"] })).toBeUndefined();
  });

  it("has nothing when there was no earlier query", () => {
    expect(previousOfSubject("user-1", undefined, undefined)).toBeUndefined();
    expect(previousOfSubject("user-1", previous, undefined)).toBeUndefined();
  });
});
