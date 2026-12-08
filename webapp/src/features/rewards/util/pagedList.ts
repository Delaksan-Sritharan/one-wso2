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

import { useEffect } from "react";

/** A page as the backend answers it: the items of the page, and how many the whole list holds. */
export interface ListPage<T> {
  readonly items: readonly T[];
  readonly total: number;
}

/**
 * Whether `later` is the copy to show instead of `earlier`, the same claim read on an earlier page. Claims that carry
 * `updatedAt` are compared by it: the later page was read later, so a decision made in between shows. Equal times,
 * or a time that cannot be read, take the later page's copy. A claim without `updatedAt` has nothing to compare, so
 * the first copy stays.
 */
function newerByUpdatedAt(later: { readonly updatedAt?: string }, earlier: { readonly updatedAt?: string }): boolean {
  if (later.updatedAt === undefined || earlier.updatedAt === undefined) return false;
  return !(Date.parse(earlier.updatedAt) > Date.parse(later.updatedAt));
}

/**
 * The pages as one list. An item added or decided between two pages shifts the next offset, so an item can come
 * twice: each is shown once, where it first stood. It is shown as its first page gave it, unless `isNewer` says a
 * later copy is the one to show.
 *
 * @param pages - The pages, first to last
 * @param keyOf - What makes two items the same item
 * @param isNewer - Whether a later page's copy of an item stands in for the earlier one; omit it for items that
 *   carry nothing to tell the copies apart, and the first copy stays
 */
export function joinPagesBy<T>(
  pages: readonly { readonly items: readonly T[] }[],
  keyOf: (item: T) => string | number,
  isNewer?: (later: T, earlier: T) => boolean,
): T[] {
  const seen = new Map<string | number, T>();
  for (const page of pages) {
    for (const item of page.items) {
      const key = keyOf(item);
      const earlier = seen.get(key);
      // Setting a key that is already there keeps its place in the list.
      if (earlier === undefined || isNewer?.(item, earlier)) seen.set(key, item);
    }
  }
  return [...seen.values()];
}

/**
 * The claims of the pages as one list, each claim once, where it first stood. A claim that carries `updatedAt` is
 * shown as its newer copy (see {@link newerByUpdatedAt}); one that does not is shown as its first page gave it.
 */
export function joinPages<T extends { claimNo: string; updatedAt?: string }>(
  pages: readonly { readonly items: readonly T[] }[],
): T[] {
  return joinPagesBy(pages, (claim) => claim.claimNo, newerByUpdatedAt);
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

/** What a page says of the list it was read from: how many it holds, and, where it reports them, how many per state. */
export interface PageTotals {
  readonly total: number;
  readonly counts?: Readonly<Record<string, number>>;
}

/**
 * Whether the pages were read from different lists. Every page reports the totals as they stood when it was read, so
 * pages that disagree were read either side of a change: a claim that left the list moved every later claim up one
 * place, so the claim on the page boundary was never asked for, and one that arrived moved them down. The offset
 * cannot tell, so the list is read again from the start. Pages that agree can still have shifted (a claim left and
 * another arrived), which `joinPages` copes with by showing a repeat once.
 */
export function isSkewed(pages: readonly PageTotals[]): boolean {
  const newest = pages[pages.length - 1];
  if (!newest) return false;
  const states = Object.keys(newest.counts ?? {});
  return pages.some(
    (page) => page.total !== newest.total || states.some((state) => page.counts?.[state] !== newest.counts?.[state]),
  );
}

/**
 * Reads a skewed list again from the start (see {@link isSkewed}), once: for a paged list's hook, called with its
 * query. Only when nothing is on its way and the last read did not fail, so a read that fails is not asked again at
 * once and is left to Retry.
 *
 * @param query - The list's query, whose view says whether its pages were `skewed`
 */
export function useRereadWhenSkewed(query: {
  readonly data: { readonly skewed: boolean } | undefined;
  readonly isFetching: boolean;
  readonly isError: boolean;
  readonly refetch: () => unknown;
}): void {
  const { refetch, isFetching, isError } = query;
  const skewed = query.data?.skewed === true;
  useEffect(() => {
    if (skewed && !isFetching && !isError) void refetch();
  }, [skewed, isFetching, isError, refetch]);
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
