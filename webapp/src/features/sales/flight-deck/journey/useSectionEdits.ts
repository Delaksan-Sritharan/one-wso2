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

import { useState } from "react";
import type { BlockType } from "./blocks";
import { BLOCK_LABEL, BLOCK_TEMPLATE } from "./blockTemplates";
import type { JourneySection } from "./journeyTypes";

/**
 * A stage's sections as an admin edits them: move, remove and add. Held in the page for now;
 * the same three operations become backend calls when sections are stored.
 */
export function useSectionEdits(initial: JourneySection[]) {
  const [sections, setSections] = useState(initial);
  const [dirty, setDirty] = useState(false);
  const change = (f: (s: JourneySection[]) => JourneySection[]) => { setSections(f); setDirty(true); };
  return {
    sections,
    dirty,
    move: (index: number, by: -1 | 1) => change((s) => {
      const to = index + by;
      if (to < 0 || to >= s.length) return s;
      const next = [...s];
      [next[index], next[to]] = [next[to], next[index]];
      return next;
    }),
    remove: (index: number) => change((s) => s.filter((_, i) => i !== index)),
    add: (type: BlockType) => change((s) => [...s, { id: Math.max(0, ...s.map((x) => x.id)) + 1, title: BLOCK_LABEL[type], block: structuredClone(BLOCK_TEMPLATE[type]), sources: [] }]),
  };
}
