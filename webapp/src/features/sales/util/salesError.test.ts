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
import { HttpError, RequestTimeoutError } from "@api/http";
import { meetAppRetry, meetAppRetryDelay, retryOnTimeout } from "./salesError";

describe("retryOnTimeout", () => {
  it("retries a timed-out request twice", () => {
    const timeout = new RequestTimeoutError("https://api.test/x", 5_000);
    expect(retryOnTimeout(0, timeout)).toBe(true);
    expect(retryOnTimeout(1, timeout)).toBe(true);
    expect(retryOnTimeout(2, timeout)).toBe(false);
  });

  it("does not retry an answer — a 404 or 403 here is final", () => {
    expect(retryOnTimeout(0, new HttpError("https://api.test/x", 404, ""))).toBe(false);
    expect(retryOnTimeout(0, new HttpError("https://api.test/x", 403, ""))).toBe(false);
    expect(retryOnTimeout(0, new Error("Failed to fetch"))).toBe(false);
  });
});

describe("meetAppRetry", () => {
  const timeout = new RequestTimeoutError("https://api.test/x", 5_000);

  it("retries a timed-out request twice", () => {
    expect(meetAppRetry(0, timeout)).toBe(true);
    expect(meetAppRetry(1, timeout)).toBe(true);
    expect(meetAppRetry(2, timeout)).toBe(false);
  });

  it("otherwise follows salesRetry: one retry on a 5xx or network error, none on a 4xx", () => {
    const outage = new HttpError("https://api.test/x", 503, "");
    expect(meetAppRetry(0, outage)).toBe(true);
    expect(meetAppRetry(1, outage)).toBe(false);
    expect(meetAppRetry(0, new HttpError("https://api.test/x", 403, ""))).toBe(false);
  });
});

describe("meetAppRetryDelay", () => {
  it("sends a timed-out request again at once", () => {
    expect(meetAppRetryDelay(0, new RequestTimeoutError("https://api.test/x", 5_000))).toBe(0);
    expect(meetAppRetryDelay(1, new RequestTimeoutError("https://api.test/x", 5_000))).toBe(0);
  });

  it("backs off on anything else, as React Query does by default", () => {
    const outage = new HttpError("https://api.test/x", 503, "");
    expect(meetAppRetryDelay(0, outage)).toBe(1000);
    expect(meetAppRetryDelay(1, outage)).toBe(2000);
    expect(meetAppRetryDelay(10, outage)).toBe(30_000);
  });
});
