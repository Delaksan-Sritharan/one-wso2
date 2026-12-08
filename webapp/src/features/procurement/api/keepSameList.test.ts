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
import { keepSameList } from "./keepSameList";

const key = (status: string, limit: number, offset: number) => ["procurement", "user", "team-queue", status, "all", "anyone", limit, offset];

describe("keepSameList", () => {
  it("keeps the open page while another page of the same list loads, also when the page size changed", () => {
    expect(keepSameList<string>(key("all", 15, 15))("rows", { queryKey: key("all", 15, 0) })).toBe("rows");
    expect(keepSameList<string>(key("all", 25, 0))("rows", { queryKey: key("all", 15, 30) })).toBe("rows");
  });

  it("keeps nothing when the list changed, or when there was no page before", () => {
    expect(keepSameList<string>(key("assigned", 15, 0))("rows", { queryKey: key("all", 15, 0) })).toBeUndefined();
    expect(keepSameList<string>(key("all", 15, 0))("rows", undefined)).toBeUndefined();
  });
});
