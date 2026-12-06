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

import { arrayMove } from "@dnd-kit/sortable";

// Pages are numbered from 1 at the top; sections and contents are listed highest number first, so the top one gets the biggest.

export function movedOrder(ids: readonly number[], activeId: number, overId: number): number[] | null {
  const from = ids.indexOf(activeId);
  const to = ids.indexOf(overId);
  if (from < 0 || to < 0 || from === to) return null;
  return arrayMove([...ids], from, to);
}

export const pageOrderPayload = (ids: readonly number[]): Record<string, unknown> => ({ reorderRoutes: ids.map((routeId, i) => ({ routeId, routeOrder: i + 1 })) });

export const sectionOrderPayload = (ids: readonly number[]): Record<string, unknown> => ({ reorderSections: ids.map((sectionId, i) => ({ sectionId, sectionOrder: ids.length - 1 - i })) });

export const contentOrderPayload = (ids: readonly number[], scope: { sectionId: number } | { routeId: number }): Record<string, unknown> => ({
  reorderContents: ids.map((contentId, i) => ({ contentId, contentOrder: ids.length - i })),
  ...scope,
});
