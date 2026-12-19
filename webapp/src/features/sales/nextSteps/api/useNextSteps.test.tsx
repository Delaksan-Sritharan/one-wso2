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

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import type { NextStepsClient } from "./nextStepsClient";

const client = vi.hoisted(() => ({
  deal: vi.fn(),
  createTask: vi.fn(),
  updateTask: vi.fn(),
  setLaneOwner: vi.fn(),
  sync: vi.fn(),
  approve: vi.fn(),
  rejectSuggestion: vi.fn(),
  search: vi.fn(),
  mine: vi.fn(),
}));

vi.mock("@config/apiConfig", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@config/apiConfig")>()),
  isEchoBackendConfigured: () => true,
}));
vi.mock("./nextStepsClient", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./nextStepsClient")>()),
  httpNextStepsClient: (): NextStepsClient => client,
}));
vi.mock("@asgardeo/react", () => ({ useAsgardeo: () => ({ isSignedIn: true }) }));
const identity = vi.hoisted(() => ({
  state: { status: "ready", sub: "user-under-test" } as { status: string; sub?: string; message?: string },
}));
vi.mock("@hooks/useAsgardeoSub", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@hooks/useAsgardeoSub")>()),
  useAsgardeoSub: () => ({ state: identity.state, retry: () => {} }),
}));
vi.mock("@hooks/useAccessToken", () => ({ useAccessToken: () => async () => "test-access" }));

import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { HttpError } from "@api/http";
import { useDealNextSteps, useMyNextSteps, useNextStepsSummaries, useUpdateNextStep } from "./useNextSteps";
import { deal, task } from "../testing/fixtures";

function wrapper() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } } });
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}

const ids = (count: number) => Array.from({ length: count }, (_, i) => `006E2000${String(i).padStart(7, "0")}IAA`);
const summaryOf = (id: string) => ({ opportunityId: id, lanes: [] });

const saved = window.config;
const setFlag = (on: boolean) => {
  window.config = { ...(saved ?? {}), ONE_WSO2_PREVIEW_FEATURES: { echoNextSteps: on } } as Window["config"];
};

beforeEach(() => {
  setFlag(true);
  identity.state = { status: "ready", sub: "user-under-test" };
  for (const fn of Object.values(client)) fn.mockReset();
  client.search.mockImplementation(async (batch: string[]) => batch.map(summaryOf));
});

afterEach(() => {
  window.config = saved;
});

describe("useNextStepsSummaries", () => {
  it("asks in batches of 200, once per id however often it is listed", async () => {
    const all = ids(401);
    const { result } = renderHook(() => useNextStepsSummaries([...all, all[0], all[400]]), { wrapper: wrapper() });

    await waitFor(() => expect(result.current.byId.size).toBe(401));
    expect(client.search.mock.calls.map(([batch]) => batch.length)).toEqual([200, 200, 1]);
    expect(result.current.isError).toBe(false);
  });

  it("keeps the batches that loaded when one fails", async () => {
    const all = ids(250);
    client.search.mockImplementation(async (batch: string[]) => {
      if (batch.length < 200) throw new HttpError("search", 400, "");
      return batch.map(summaryOf);
    });
    const { result } = renderHook(() => useNextStepsSummaries(all), { wrapper: wrapper() });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.byId.size).toBe(200);
  });
});

describe("with the echoNextSteps flag off", () => {
  it("asks the backend nothing", async () => {
    setFlag(false);
    const { result } = renderHook(
      () => ({
        deal: useDealNextSteps("006E200000AAAAAIAA"),
        summaries: useNextStepsSummaries(ids(3)),
        mine: useMyNextSteps(),
      }),
      { wrapper: wrapper() },
    );

    // Let any query that would start get the chance to.
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(result.current.deal.fetchStatus).toBe("idle");
    expect(result.current.mine.enabled).toBe(false);
    expect(client.deal).not.toHaveBeenCalled();
    expect(client.search).not.toHaveBeenCalled();
    expect(client.mine).not.toHaveBeenCalled();
  });
});

describe("writes to a deal's board", () => {
  it("reads the board again when overlapping writes answer out of order", async () => {
    const board = (secondStatus: "OPEN" | "DONE") =>
      deal({
        lanes: [{ ...deal().lanes[0], tasks: [task({ status: "DONE" }), task({ id: 2, status: secondStatus })] }],
      });
    client.deal.mockResolvedValue(deal());
    const answers: Record<number, (value: unknown) => void> = {};
    client.updateTask.mockImplementation(
      (_id: string, taskId: number) => new Promise((resolve) => (answers[taskId] = resolve)),
    );
    const { result } = renderHook(
      () => ({ board: useDealNextSteps("006E200000AAAAAIAA"), update: useUpdateNextStep("006E200000AAAAAIAA") }),
      { wrapper: wrapper() },
    );
    await waitFor(() => expect(result.current.board.isSuccess).toBe(true));

    const first = result.current.update.mutateAsync({ taskId: 1, change: { status: "DONE" } });
    const second = result.current.update.mutateAsync({ taskId: 2, change: { status: "DONE" } });
    await waitFor(() => expect(client.updateTask).toHaveBeenCalledTimes(2));
    client.deal.mockResolvedValue(board("DONE"));
    // The second answers first, with both done; the first answers last, from before the second.
    answers[2](board("DONE"));
    await second;
    answers[1](board("OPEN"));
    await first;

    // Read on opening, when the first answer came while the other was pending, and after the last.
    await waitFor(() => expect(client.deal).toHaveBeenCalledTimes(3));
    await waitFor(() => expect(result.current.board.data?.lanes[0].tasks[1].status).toBe("DONE"));
  });

  it("reads the board again when overlapping writes settle at the same moment", async () => {
    client.deal.mockResolvedValue(deal());
    const answers: Record<number, (value: unknown) => void> = {};
    client.updateTask.mockImplementation(
      (_id: string, taskId: number) => new Promise((resolve) => (answers[taskId] = resolve)),
    );
    const { result } = renderHook(
      () => ({ board: useDealNextSteps("006E200000AAAAAIAA"), update: useUpdateNextStep("006E200000AAAAAIAA") }),
      { wrapper: wrapper() },
    );
    await waitFor(() => expect(result.current.board.isSuccess).toBe(true));

    const first = result.current.update.mutateAsync({ taskId: 1, change: { status: "DONE" } });
    const second = result.current.update.mutateAsync({ taskId: 2, change: { status: "DONE" } });
    await waitFor(() => expect(client.updateTask).toHaveBeenCalledTimes(2));
    const done = deal({ partnerName: "Both written" });
    client.deal.mockResolvedValue(done);
    // Each sees the other still pending when it settles.
    answers[1](deal());
    answers[2](deal());
    await Promise.all([first, second]);

    await waitFor(() => expect(result.current.board.data?.partnerName).toBe("Both written"));
  });

  it("reads the board again when a write's answer is lost", async () => {
    client.deal.mockResolvedValue(deal());
    client.updateTask.mockRejectedValue(new TypeError("Failed to fetch"));
    const { result } = renderHook(
      () => ({ board: useDealNextSteps("006E200000AAAAAIAA"), update: useUpdateNextStep("006E200000AAAAAIAA") }),
      { wrapper: wrapper() },
    );
    await waitFor(() => expect(result.current.board.isSuccess).toBe(true));
    client.deal.mockResolvedValue(deal({ partnerName: "Applied after all" }));

    await expect(result.current.update.mutateAsync({ taskId: 1, change: { status: "DONE" } })).rejects.toThrow();

    await waitFor(() => expect(result.current.board.data?.partnerName).toBe("Applied after all"));
  });

  it("puts a lone write's answer in place without reading the board again", async () => {
    client.deal.mockResolvedValue(deal());
    client.updateTask.mockResolvedValue(deal({ partnerName: "Partner Co" }));
    const { result } = renderHook(
      () => ({ board: useDealNextSteps("006E200000AAAAAIAA"), update: useUpdateNextStep("006E200000AAAAAIAA") }),
      { wrapper: wrapper() },
    );
    await waitFor(() => expect(result.current.board.isSuccess).toBe(true));

    await result.current.update.mutateAsync({ taskId: 1, change: { status: "DONE" } });

    await waitFor(() => expect(result.current.board.data?.partnerName).toBe("Partner Co"));
    expect(client.deal).toHaveBeenCalledTimes(1);
  });
});

describe("when who is signed in cannot be read", () => {
  it("reports it as an error rather than loading for ever", () => {
    identity.state = { status: "error", message: "Couldn't read your sign-in." };
    const { result } = renderHook(() => useMyNextSteps(), { wrapper: wrapper() });

    expect(result.current.isError).toBe(true);
    expect(result.current.isLoading).toBe(false);
    expect(result.current.error?.message).toBe("Couldn't read your sign-in.");
    expect(client.mine).not.toHaveBeenCalled();
  });
});
