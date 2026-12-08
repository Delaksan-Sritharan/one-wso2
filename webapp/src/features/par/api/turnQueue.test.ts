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
import { createTurnQueue } from "./turnQueue";

// A task that starts when the queue runs it and ends when the test says so.
function tasks() {
  const started: string[] = [];
  const finish = new Map<string, { resolve: (value: string) => void; reject: (error: Error) => void }>();
  const task = (key: string) => () =>
    new Promise<string>((resolve, reject) => {
      started.push(key);
      finish.set(key, { resolve, reject });
    });
  return { started, finish, task };
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("createTurnQueue", () => {
  it("runs at most two at once; the rest wait, unstarted, in the order they came", async () => {
    const queue = createTurnQueue(2);
    const { started, finish, task } = tasks();
    const runs = ["a", "b", "c", "d"].map((key) => queue.run(key, task(key)));
    await settle();
    expect(started).toEqual(["a", "b"]);

    finish.get("b")!.resolve("b done");
    await settle();
    expect(started).toEqual(["a", "b", "c"]);
    await expect(runs[1]).resolves.toBe("b done");

    finish.get("a")!.reject(new Error("a failed"));
    await expect(runs[0]).rejects.toThrow("a failed");
    await settle();
    expect(started).toEqual(["a", "b", "c", "d"]);
    finish.get("c")!.resolve("c done");
    finish.get("d")!.resolve("d done");
    await expect(Promise.all(runs.slice(2))).resolves.toEqual(["c done", "d done"]);
  });

  it("puts one asked to go first, or moved to the front, ahead of the others waiting", async () => {
    const queue = createTurnQueue(1);
    const { started, finish, task } = tasks();
    void queue.run("a", task("a"));
    void queue.run("b", task("b"));
    void queue.run("c", task("c"));
    void queue.run("d", task("d"), { first: true });
    queue.moveToFront("c");
    await settle();
    expect(started).toEqual(["a"]);

    for (const key of ["a", "c", "d"]) {
      finish.get(key)!.resolve(key);
      await settle();
    }
    expect(started).toEqual(["a", "c", "d", "b"]);
    finish.get("b")!.resolve("b");
  });

  it("drops one whose signal aborts while it waits, so it never starts", async () => {
    const queue = createTurnQueue(1);
    const { started, finish, task } = tasks();
    void queue.run("a", task("a"));
    const leaving = new AbortController();
    const dropped = queue.run("b", task("b"), { signal: leaving.signal });
    void queue.run("c", task("c"));
    leaving.abort(new Error("left the page"));
    await expect(dropped).rejects.toThrow("left the page");

    finish.get("a")!.resolve("a");
    await settle();
    expect(started).toEqual(["a", "c"]);
    finish.get("c")!.resolve("c");

    const aborted = new AbortController();
    aborted.abort(new Error("gone"));
    await expect(queue.run("d", task("d"), { signal: aborted.signal })).rejects.toThrow("gone");
    await settle();
    expect(started).toEqual(["a", "c"]);
  });

  it("says when a turn comes, before the task runs; a signal aborted after that changes nothing", async () => {
    const queue = createTurnQueue(1);
    const { started, finish, task } = tasks();
    const turns: string[] = [];
    void queue.run("a", task("a"), { onStart: () => turns.push("a") });
    const leaving = new AbortController();
    const second = queue.run("b", task("b"), { signal: leaving.signal, onStart: () => turns.push("b") });
    // The turn is given at once; the task runs a moment later.
    expect(turns).toEqual(["a"]);
    expect(started).toEqual([]);

    await settle();
    finish.get("a")!.resolve("a");
    await settle();
    expect(turns).toEqual(["a", "b"]);
    leaving.abort(new Error("left the page"));
    finish.get("b")!.resolve("b done");
    await expect(second).resolves.toBe("b done");
  });
});
