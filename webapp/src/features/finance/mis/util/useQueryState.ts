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

import { useCallback } from "react";
import { useSearchParams } from "react-router";

// A filter or view that survives a reload, a shared link and a visit to another tab.
// The address wins when it names a value. Otherwise the last value chosen in this
// browser session is used, which is what brings a filter back when the tab is
// opened again from the tab bar, whose links carry no search.

const storageKey = (scope: string, key: string) => `mis.topLine.${scope}.${key}`;

const readStored = (scope: string, key: string): string | null => {
  try {
    return window.sessionStorage.getItem(storageKey(scope, key));
  } catch {
    return null;
  }
};

const writeStored = (scope: string, key: string, value: string | null) => {
  try {
    if (value === null) window.sessionStorage.removeItem(storageKey(scope, key));
    else window.sessionStorage.setItem(storageKey(scope, key), value);
  } catch {
    // Storage blocked: the address alone carries the value.
  }
};

/**
 * `[value, setValue]` for one named filter of one tab. A value that is not in `allowed`
 * is ignored, so a hand-edited or stale link falls back to `fallback` and never
 * reaches a request. The fallback is kept out of the address, so a default view has a
 * clean link.
 */
export function useQueryState<T extends string>(
  scope: string,
  key: string,
  fallback: T,
  allowed?: readonly T[],
): [T, (next: T) => void] {
  const [params, setParams] = useSearchParams();
  const accept = (candidate: string | null): candidate is T =>
    candidate !== null && candidate !== "" && (!allowed || (allowed as readonly string[]).includes(candidate));

  const fromAddress = params.get(key);
  const stored = readStored(scope, key);
  const value: T = accept(fromAddress) ? fromAddress : accept(stored) ? stored : fallback;

  const setValue = useCallback(
    (next: T) => {
      writeStored(scope, key, next === fallback ? null : next);
      setParams(
        (current) => {
          const updated = new URLSearchParams(current);
          if (next === fallback) updated.delete(key);
          else updated.set(key, next);
          return updated;
        },
        { replace: true },
      );
    },
    [scope, key, fallback, setParams],
  );

  return [value, setValue];
}
