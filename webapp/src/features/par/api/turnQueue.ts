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

interface Waiting {
  key: string;
  start: () => void;
  drop: () => void;
}

export interface TurnQueue {
  /**
   * Run `task` when its turn comes. Until then it waits without starting. `first` puts it ahead of the others
   * waiting; an aborted `signal` drops it while it waits, so it never starts. `onStart` is called the moment its turn
   * comes, before `task` runs; from then on `signal` no longer matters.
   */
  run<T>(
    key: string,
    task: () => Promise<T>,
    options?: { first?: boolean; signal?: AbortSignal; onStart?: () => void },
  ): Promise<T>;
  /** Put the task waiting under `key` ahead of the others, if one is waiting. */
  moveToFront(key: string): void;
}

/** Tasks that take turns: at most `limit` run at once, the rest wait in the order they came. */
export function createTurnQueue(limit: number): TurnQueue {
  let running = 0;
  const waiting: Waiting[] = [];

  const startNext = () => {
    while (running < limit && waiting.length > 0) {
      running += 1;
      waiting.shift()!.start();
    }
  };

  const waitForTurn = (key: string, first: boolean, signal?: AbortSignal, onStart?: () => void) =>
    new Promise<void>((resolve, reject) => {
      if (signal?.aborted) {
        reject(signal.reason);
        return;
      }
      const onAbort = () => entry.drop();
      const entry: Waiting = {
        key,
        start: () => {
          signal?.removeEventListener("abort", onAbort);
          onStart?.();
          resolve();
        },
        drop: () => {
          const place = waiting.indexOf(entry);
          if (place >= 0) waiting.splice(place, 1);
          reject(signal?.reason);
        },
      };
      signal?.addEventListener("abort", onAbort, { once: true });
      if (first) waiting.unshift(entry);
      else waiting.push(entry);
      startNext();
    });

  return {
    async run(key, task, options = {}) {
      await waitForTurn(key, options.first ?? false, options.signal, options.onStart);
      try {
        return await task();
      } finally {
        running -= 1;
        startNext();
      }
    },
    moveToFront(key) {
      const place = waiting.findIndex((entry) => entry.key === key);
      if (place > 0) waiting.unshift(...waiting.splice(place, 1));
    },
  };
}
