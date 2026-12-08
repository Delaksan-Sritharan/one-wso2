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

// The rules every paged Rewards list shares: My Claims and the approver's three lists page the same way,
// fifty claims at a time by offset, so the rules live once.

/** A page as the backend answers it: the claims of the page, and how many the whole list holds. */
export interface ClaimPage<T extends { claimNo: string }> {
  readonly items: readonly T[];
  readonly total: number;
}

/**
 * Whether `later` is the copy to show instead of `earlier`, the same claim read on an earlier page. Claims that carry
 * `updatedAt` are compared by it: the later page was read later, so a decision made in between shows. Equal times,
 * or a time that cannot be read, take the later page's copy. A claim without `updatedAt` has nothing to compare, so
 * the first copy stays.
 */
function isNewer(later: { readonly updatedAt?: string }, earlier: { readonly updatedAt?: string }): boolean {
  if (later.updatedAt === undefined || earlier.updatedAt === undefined) return false;
  return !(Date.parse(earlier.updatedAt) > Date.parse(later.updatedAt));
}

/**
 * The pages as one list. A claim sent or decided between two pages shifts the next offset, so a claim can come
 * twice. It is shown once, where it first stood. A claim that carries `updatedAt` is shown as its newer copy (see
 * {@link isNewer}); one that does not is shown as its first page gave it.
 */
export function joinPages<T extends { claimNo: string; updatedAt?: string }>(
  pages: readonly { readonly items: readonly T[] }[],
): T[] {
  const claims = new Map<string, T>();
  for (const page of pages) {
    for (const claim of page.items) {
      const earlier = claims.get(claim.claimNo);
      // Setting a key that is already there keeps its place in the list.
      if (!earlier || isNewer(claim, earlier)) claims.set(claim.claimNo, claim);
    }
  }
  return [...claims.values()];
}

/**
 * The offset of the next page: the number of claims loaded, while the list holds more. An empty page ends the
 * list, whatever the total says. For a query's `getNextPageParam`; undefined means there is no next page.
 */
export function nextOffset<T extends { claimNo: string }>(
  last: ClaimPage<T>,
  pages: readonly { readonly items: readonly T[] }[],
): number | undefined {
  const loaded = pages.reduce((n, page) => n + page.items.length, 0);
  return last.items.length > 0 && loaded < last.total ? loaded : undefined;
}

/**
 * The offset of the next page for a list that pages with an overlap of one claim: the page is asked from the last
 * claim loaded, not after it, so it can show that it carries on from where the page before ended (see
 * {@link hasGap}). Each page after the first repeats that claim, which `joinPages` shows once. A page that brought no
 * claim of its own ends the list, whatever the total says. For a query's `getNextPageParam`.
 */
export function nextOffsetOverlapping<T extends { claimNo: string }>(
  last: ClaimPage<T>,
  pages: readonly { readonly items: readonly T[] }[],
): number | undefined {
  const loaded = pages.reduce((n, page) => n + page.items.length, 0) - (pages.length - 1);
  const brought = pages.length > 1 ? last.items.length - 1 : last.items.length;
  return brought > 0 && loaded < last.total ? loaded - 1 : undefined;
}

/**
 * Whether pages asked for with {@link nextOffsetOverlapping} do not join up: a page must start with the claim the
 * page before it ended on. When it starts with another (or has none), claims left or arrived between the two reads
 * and the page began somewhere else than where it was asked to, so the claims between were never read. A skip like
 * that can leave the totals as they were (one claim left and another arrived), which only this sees. The list is
 * read again from the start.
 */
export function hasGap(pages: readonly { readonly items: readonly { readonly claimNo: string }[] }[]): boolean {
  return pages.some((page, i) => i > 0 && page.items[0]?.claimNo !== pages[i - 1].items.at(-1)?.claimNo);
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
 * another arrived, and the totals are as they were): a list that reports no counts pages with an overlap, and
 * {@link hasGap} sees that.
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
