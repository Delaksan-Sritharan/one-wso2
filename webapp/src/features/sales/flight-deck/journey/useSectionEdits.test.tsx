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

import { renderHook, act } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { isBlock } from "./blocks";
import { BLOCK_TEMPLATE, BLOCK_TYPES } from "./blockTemplates";
import type { JourneySection } from "./journeyTypes";
import { useSectionEdits } from "./useSectionEdits";

const sec = (id: number): JourneySection => ({ id, title: `S${id}`, block: BLOCK_TEMPLATE.text, sources: [] });

describe("starter blocks", () => {
  it("are all valid, so a section added by hand always renders", () => {
    for (const t of BLOCK_TYPES) expect(isBlock(BLOCK_TEMPLATE[t]), t).toBe(true);
  });
});

describe("section edits", () => {
  it("moves a section and ignores moves past either end", () => {
    const { result } = renderHook(() => useSectionEdits([sec(1), sec(2)]));
    act(() => result.current.move(0, -1));
    expect(result.current.sections.map((s) => s.id)).toEqual([1, 2]);
    act(() => result.current.move(0, 1));
    expect(result.current.sections.map((s) => s.id)).toEqual([2, 1]);
    expect(result.current.dirty).toBe(true);
  });
  it("removes a section and adds one with a new id", () => {
    const { result } = renderHook(() => useSectionEdits([sec(1), sec(2)]));
    act(() => result.current.remove(0));
    act(() => result.current.add("quiz"));
    expect(result.current.sections.map((s) => s.id)).toEqual([2, 3]);
    expect(result.current.sections[1].title).toBe("Knowledge check");
  });
});
