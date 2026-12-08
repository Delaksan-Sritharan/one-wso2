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

// The rules every paged Rewards list shares: My Claims and the approver's three lists page the same way, fifty
// claims at a time by offset, and the catalog's change history pages the same way with its own kind of item, so
// the rules live once.

/** A page as the backend answers it: the items of the page, and how many the whole list holds. */
export interface ListPage<T> {
  readonly items: readonly T[];
  readonly total: number;
}

/**
 * The pages as one list. An item added or decided between two pages shifts the next offset, so an item can come
 * twice: each is kept once, as its first page gave it.
 *
 * @param pages - The pages, first to last
 * @param keyOf - What makes two items the same item
 */
export function joinPagesBy<T>(
  pages: readonly { readonly items: readonly T[] }[],
  keyOf: (item: T) => string | number,
): T[] {
  const seen = new Map<string | number, T>();
  for (const page of pages) {
    for (const item of page.items) {
      const key = keyOf(item);
      if (!seen.has(key)) seen.set(key, item);
    }
  }
  return [...seen.values()];
}

/** The claims of the pages as one list, each claim once, as its first page gave it. */
export function joinPages<T extends { claimNo: string }>(pages: readonly { readonly items: readonly T[] }[]): T[] {
  return joinPagesBy(pages, (claim) => claim.claimNo);
}

/**
 * The offset of the next page: the number of items loaded, while the list holds more. An empty page ends the
 * list, whatever the total says. For a query's `getNextPageParam`; undefined means there is no next page.
 */
export function nextOffset<T>(
  last: ListPage<T>,
  pages: readonly { readonly items: readonly T[] }[],
): number | undefined {
  const loaded = pages.reduce((n, page) => n + page.items.length, 0);
  return last.items.length > 0 && loaded < last.total ? loaded : undefined;
}

/**
 * What to keep on screen while a list's next key loads: the earlier list, but never another person's. Rewards
 * keys are `["rewards", <subject>, …]`, so the subject is the second part. For a query's `placeholderData`.
 *
 * @param sub - The signed-in subject
 * @param previous - The earlier query's data
 * @param previousQuery - The earlier query
 */
export function previousOfSubject<D>(
  sub: string | undefined,
  previous: D | undefined,
  previousQuery: { readonly queryKey: readonly unknown[] } | undefined,
): D | undefined {
  return previousQuery?.queryKey[1] === sub ? previous : undefined;
}
