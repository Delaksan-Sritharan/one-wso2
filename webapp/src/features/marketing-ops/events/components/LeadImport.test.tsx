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

// The upload offers only the lead types in use and refuses a wrong file on pick; the
// mapping screen shows how each template column got its source, what was left out and
// the rows as they will download; a person's pick replaces the suggestion and can be
// reset; creating the submission moves on to step 3, and the steps go back and forth.

import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import type { FieldDef, MemberStatus } from "../eventsTypes";
import type { SuggestRequest, SuggestResponse } from "../leadImportTypes";

const suggest = vi.fn<(request: SuggestRequest) => Promise<SuggestResponse>>();
vi.mock("../../api/useLeadImport", () => ({
  useSuggestLeadMapping: () => ({ mutateAsync: suggest }),
  leadImportError: (e: Error) => e.message,
}));

const statuses: MemberStatus[] = [
  { name: "Booth", score: 5, enabled: true },
  { name: "Session", score: 10, enabled: true },
  { name: "Retired", score: 0, enabled: false },
];
function def(field_name: string, header_label = field_name, extra: Partial<FieldDef> = {}): FieldDef {
  return { field_name, header_label, data_type: "text", picklist: [], mandatory: false, ...extra };
}
const fields: Record<string, FieldDef[]> = {
  Booth: [
    def("First Name"),
    def("Last Name", "Last Name", { mandatory: true }),
    def("Email", "Email Address"),
    def("Company", "Company", { mandatory: true }),
    def("score", "Add to Score (Hasina will fill this)", { computed: true }),
  ],
  // A lead type with an Area of Interest column; Booth has none.
  Session: [
    def("Email", "Email Address"),
    def("Lead Area of Interest", "Area of interest", { data_type: "multipicklist", picklist: ["APIM", "IAM"] }),
  ],
};
const createSubmission = vi.fn();
const saveSubmission = vi.fn();
/** The stored list's own defaults, as its page may have changed them; null: it has none. */
let storedFill: Record<string, string> | null | undefined;
const storedList = () =>
  storedFill === undefined ? undefined : { payload: { tabs: {}, ...(storedFill ? { list_fill: storedFill } : {}) } };
/** The list page's newest save, when it failed. */
let unsaved: { id: string; payload: unknown; rowCount: number } | undefined;
/** The fresh read of the stored list fails, though a cached copy is still there. */
let refetchFails = false;
/** What the page asked of the stored list, in order: which ids it watched, and when it
 *  waited for saves and read the list fresh. */
const listCalls: string[] = [];
/** The list page's saves still answering: savesSettled waits on this. */
let savesHeld: Promise<void> = Promise.resolve();
vi.mock("../../api/useEvents", () => ({
  useSubmission: (id: string | null) => {
    listCalls.push(`watch ${id}`);
    return {
      data: storedList(),
      refetch: async (opts?: { throwOnError?: boolean }) => {
        listCalls.push("read");
        if (refetchFails && opts?.throwOnError) throw new Error("Network down.");
        return { data: storedList() };
      },
    };
  },
  savesSettled: async () => {
    listCalls.push("waiting for saves");
    await savesHeld;
    listCalls.push("saves settled");
  },
  unsavedSave: () => unsaved,
  useMemberStatuses: () => ({ data: statuses, isError: false }),
  useFieldDefs: () => ({ data: fields, isError: false }),
  useEventNames: () => ({ data: [] }),
  useCampaignCheck: () => ({ data: undefined, isFetching: false }),
  useCreateSubmission: () => ({ mutateAsync: createSubmission }),
  useSaveSubmission: () => ({ mutateAsync: saveSubmission }),
}));

// Step 3 is the My Submissions grid, tested on its own; here it only has to be reached.
vi.mock("./SubmissionWorkspace", () => ({
  default: ({ id, onBack, backLabel }: { id: string; onBack: () => void; backLabel: string }) => (
    <div>
      Workspace for {id}
      <button onClick={onBack}>{backLabel}</button>
    </div>
  ),
}));

const saveBlob = vi.fn();
vi.mock("../lib/download", () => ({ saveBlob: (...args: unknown[]) => saveBlob(...args) }));

const SHEET = [
  ["Nombre", "Correo", "Badge"],
  ["Ana Silva", "ana@acme.io", "B1"],
  ["Ludwig van Beethoven", "lvb@x.de", "B2"],
];
let sheetRows = SHEET;

// jsdom's File cannot be read; the reading itself is covered by leadFile.test.ts.
vi.mock("../lib/leadFile", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../lib/leadFile")>()),
  readLeadFile: async () => [{ name: "Leads", rows: sheetRows }],
}));

const { default: LeadImport } = await import("./LeadImport");
const { MAX_HEADING_CHARS } = await import("../lib/leadFile");

function chooseFile(container: HTMLElement, name: string) {
  const input = container.querySelector('input[type="file"]') as HTMLInputElement;
  fireEvent.change(input, { target: { files: [new File(["x"], name)] } });
}

/** The opt-in status the list gives rows without one: chosen in setup. */
function chooseOptIn(value = "Confirmed") {
  fireEvent.mouseDown(screen.getByRole("combobox", { name: "Opt-in status" }));
  fireEvent.click(screen.getByRole("option", { name: value }));
}

async function openFile() {
  const view = render(
    <MemoryRouter>
      <LeadImport />
    </MemoryRouter>,
  );
  fireEvent.mouseDown(screen.getByRole("combobox", { name: "Lead type" }));
  expect(screen.queryByRole("option", { name: "Retired" })).toBeNull();
  fireEvent.click(screen.getByRole("option", { name: "Booth" }));
    chooseOptIn();
  expect(screen.getByText(/4 columns, 2 required: First Name, Last Name, Email, Company\./)).toBeTruthy();
  fireEvent.change(screen.getByPlaceholderText(/Exito BFSI Summit/), { target: { value: "Apidays Paris" } });
  fireEvent.change(screen.getByLabelText("Event date"), { target: { value: "2026-10-22" } });
  fireEvent.change(screen.getByLabelText("Lead Owner (SDR owner) email"), { target: { value: "nadia.owner@wso2.com" } });
  chooseFile(view.container, "Apidays.xlsx");
  fireEvent.click(screen.getByRole("button", { name: "Next: map columns" }));
  await screen.findByRole("table", { name: "Column mapping" });
  await screen.findByText("Exact match", {}, { timeout: 2000 }).catch(() => undefined);
  return view;
}

function mappingRow(column: string): HTMLElement {
  const table = screen.getByRole("table", { name: "Column mapping" });
  return within(table).getByText(column).closest("tr") as HTMLElement;
}

function stat(label: string): string {
  const summary = screen.getByRole("group", { name: "Mapping summary" });
  return within(summary).getByText(label).nextElementSibling?.textContent ?? "";
}

// Each test drives the whole page through three screens: 2–4s alone, over the 5s default
// when the suite runs in parallel. Same allowance as the other full-page tests.
describe("Lead import", { timeout: 20000 }, () => {
  it("names everything Next is waiting for", () => {
    render(
      <MemoryRouter>
        <LeadImport />
      </MemoryRouter>,
    );
    expect(screen.getByRole("status").textContent).toBe(
      "To go on, add the event name, the event date, the Lead Owner (SDR owner), the opt-in status, the lead type and the raw lead file.",
    );
  });

  it("needs a WSO2 Lead Owner, labelled with the SDR owner uploaders know, and no separate SDR field", () => {
    const view = render(
      <MemoryRouter>
        <LeadImport />
      </MemoryRouter>,
    );
    fireEvent.mouseDown(screen.getByRole("combobox", { name: "Lead type" }));
    fireEvent.click(screen.getByRole("option", { name: "Booth" }));
    chooseOptIn();
    fireEvent.change(screen.getByPlaceholderText(/Exito BFSI Summit/), { target: { value: "Apidays Paris" } });
    fireEvent.change(screen.getByLabelText("Event date"), { target: { value: "2026-10-22" } });
    chooseFile(view.container, "Apidays.xlsx");
    const next = screen.getByRole("button", { name: "Next: map columns" }) as HTMLButtonElement;
    expect(screen.getByRole("status").textContent).toBe("To go on, add the Lead Owner (SDR owner).");
    expect(screen.getByText("Lead Owner (SDR owner)")).toBeTruthy();
    expect(screen.queryByLabelText("SDR owner email")).toBeNull();
    const owner = screen.getByLabelText("Lead Owner (SDR owner) email");
    expect(owner.getAttribute("aria-required")).toBe("true");
    // The rule under the field is read with it.
    expect(document.getElementById(owner.getAttribute("aria-describedby") ?? "")?.textContent).toMatch(
      /^Required\. The SDR who owns these leads; they become the Lead Owner in Salesforce\./,
    );
    fireEvent.change(screen.getByLabelText("Lead Owner (SDR owner) email"), { target: { value: "nadia@gmail.com" } });
    expect(screen.getByRole("status").textContent).toBe("To go on, add a WSO2 Lead Owner address.");
    fireEvent.change(screen.getByLabelText("Lead Owner (SDR owner) email"), { target: { value: "Nadia.Owner@wso2.com" } });
    expect(next.disabled).toBe(false);
  });

  it("shares the new leads between several owners, by shares that add up to 100%", () => {
    const view = render(
      <MemoryRouter>
        <LeadImport />
      </MemoryRouter>,
    );
    fireEvent.mouseDown(screen.getByRole("combobox", { name: "Lead type" }));
    fireEvent.click(screen.getByRole("option", { name: "Booth" }));
    chooseOptIn();
    fireEvent.change(screen.getByPlaceholderText(/Exito BFSI Summit/), { target: { value: "Apidays Paris" } });
    fireEvent.change(screen.getByLabelText("Event date"), { target: { value: "2026-10-22" } });
    chooseFile(view.container, "Apidays.xlsx");
    fireEvent.change(screen.getByLabelText("Lead Owner (SDR owner) email"), { target: { value: "a.owner@wso2.com" } });
    // One owner has no share to set.
    expect(screen.queryByLabelText("Lead Owner 1 share")).toBeNull();

    // A second and third owner split evenly; a share is then the uploader's to change.
    fireEvent.click(screen.getByRole("button", { name: "Add another owner" }));
    fireEvent.click(screen.getByRole("button", { name: "Add another owner" }));
    const share = (n: number) => (screen.getByLabelText(`Lead Owner ${n} share`) as HTMLInputElement).value;
    expect([share(1), share(2), share(3)]).toEqual(["34", "33", "33"]);
    fireEvent.change(screen.getByLabelText("Lead Owner 2 email"), { target: { value: "b.owner@wso2.com" } });
    fireEvent.change(screen.getByLabelText("Lead Owner 3 email"), { target: { value: "c.owner@wso2.com" } });
    expect(screen.getByText("Total 100%.")).toBeTruthy();
    const next = screen.getByRole("button", { name: "Next: map columns" }) as HTMLButtonElement;
    expect(next.disabled).toBe(false);

    fireEvent.change(screen.getByLabelText("Lead Owner 1 share"), { target: { value: "50" } });
    expect(screen.getByText("The Lead Owners’ shares add up to 116%, not 100%.")).toBeTruthy();
    expect(screen.getByRole("status").textContent).toBe("To go on, add Lead Owner shares that add up to 100%.");
    expect(next.disabled).toBe(true);

    // Removing one splits the rest evenly again.
    fireEvent.click(screen.getByRole("button", { name: "Remove Lead Owner 3" }));
    expect([share(1), share(2)]).toEqual(["50", "50"]);
    expect(next.disabled).toBe(false);

    fireEvent.change(screen.getByLabelText("Lead Owner 2 email"), { target: { value: "A.Owner@wso2.com" } });
    expect(screen.getByText("“a.owner@wso2.com” is already listed.")).toBeTruthy();
    expect(screen.getByRole("status").textContent).toBe("To go on, add each Lead Owner only once.");
  });

  it("asks for the list's opt-in status, and warns that Pending can't go to Salesforce", () => {
    render(
      <MemoryRouter>
        <LeadImport />
      </MemoryRouter>,
    );
    expect(screen.getByRole("status").textContent).toContain("the opt-in status");
    chooseOptIn("Pending");
    expect(
      screen.getByText("Only Confirmed leads can go to Salesforce: review will stop this list until they are."),
    ).toBeTruthy();
    expect(screen.getByRole("status").textContent).not.toContain("the opt-in status");
  });

  it("drops areas a newly chosen lead type doesn't allow, and doesn't bring them back", () => {
    render(
      <MemoryRouter>
        <LeadImport />
      </MemoryRouter>,
    );
    const chooseType = (name: string) => {
      fireEvent.mouseDown(screen.getByRole("combobox", { name: "Lead type" }));
      fireEvent.click(screen.getByRole("option", { name }));
    };
    chooseType("Session");
    fireEvent.mouseDown(screen.getByRole("combobox", { name: "Area of interest" }));
    fireEvent.click(screen.getByRole("option", { name: "APIM" }));
    // A multi-select stays open for more picks; Escape closes it.
    fireEvent.keyDown(screen.getByRole("listbox"), { key: "Escape" });
    expect(screen.getByRole("combobox", { name: "Area of interest" }).textContent).toBe("APIM");
    chooseType("Booth");
    expect(screen.queryByRole("combobox", { name: "Area of interest" })).toBeNull();
    chooseType("Session");
    expect(screen.getByRole("combobox", { name: "Area of interest" }).textContent).toBe("None");
  });

  it("won't go on without the event date", () => {
    const view = render(
      <MemoryRouter>
        <LeadImport />
      </MemoryRouter>,
    );
    fireEvent.mouseDown(screen.getByRole("combobox", { name: "Lead type" }));
    fireEvent.click(screen.getByRole("option", { name: "Booth" }));
    chooseOptIn();
    fireEvent.change(screen.getByPlaceholderText(/Exito BFSI Summit/), { target: { value: "Apidays Paris" } });
    fireEvent.change(screen.getByLabelText("Lead Owner (SDR owner) email"), { target: { value: "nadia.owner@wso2.com" } });
    chooseFile(view.container, "Apidays.xlsx");
    const next = screen.getByRole("button", { name: "Next: map columns" }) as HTMLButtonElement;
    expect(next.disabled).toBe(true);
    // A disabled button says why: what is still missing is named beside it.
    expect(screen.getByRole("status").textContent).toBe("To go on, add the event date.");
    fireEvent.change(screen.getByLabelText("Event date"), { target: { value: "2999-01-01" } });
    expect(screen.getByText(/in the future/)).toBeTruthy();
    expect(next.disabled).toBe(true);
    expect(screen.getByRole("status").textContent).toBe("To go on, add a valid event date.");
    fireEvent.change(screen.getByLabelText("Event date"), { target: { value: "2026-10-22" } });
    expect(next.disabled).toBe(false);
    expect(screen.queryByText(/To go on/)).toBeNull();
  });

  beforeEach(() => {
    suggest.mockReset();
    saveBlob.mockReset();
    createSubmission.mockReset().mockResolvedValue({ id: "sub-1" });
    saveSubmission.mockReset().mockResolvedValue({});
    sheetRows = SHEET;
    suggest.mockResolvedValue({
      claude: "used",
      mapping: [
        {
          field_name: "First Name",
          source_index: 0,
          split: "first",
          how: "claude",
          confidence: "high",
          reason: "Only a full-name column",
        },
        {
          field_name: "Last Name",
          source_index: 0,
          split: "last",
          how: "claude",
          confidence: "high",
          reason: "Only a full-name column",
        },
        {
          field_name: "Email",
          source_index: 1,
          split: null,
          how: "claude",
          confidence: "low",
          reason: "Spanish for email",
        },
        { field_name: "Company", source_index: null, split: null, how: "none", confidence: null, reason: null },
      ],
    });
  });

  it("refuses a file it can't read as soon as it is picked", () => {
    const view = render(
      <MemoryRouter>
        <LeadImport />
      </MemoryRouter>,
    );
    chooseFile(view.container, "scan.pdf");
    expect(screen.getByText(/Upload an \.xlsx or \.csv file/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Next: map columns" })).toHaveProperty("disabled", true);
  });

  it("sends only headings and samples, and shows what was mapped and how", async () => {
    await openFile();
    await waitFor(() => expect(stat("Columns mapped")).toBe("3 of 4"));
    expect(suggest).toHaveBeenCalledWith({
      status: "Booth",
      columns: [
        { index: 0, heading: "Nombre", samples: ["Ana Silva", "Ludwig van Beethoven"] },
        { index: 1, heading: "Correo", samples: ["ana@acme.io", "lvb@x.de"] },
        { index: 2, heading: "Badge", samples: ["B1", "B2"] },
      ],
    });
    expect(stat("Rows")).toBe("2");
    expect(stat("Needs a look")).toBe("2"); // Email (low confidence), Company (required)
    expect(within(mappingRow("Email")).getByText("Claude · low confidence")).toBeTruthy();
    expect(within(mappingRow("Email")).getByText("Spanish for email")).toBeTruthy();
    expect(within(mappingRow("First Name")).getByText(/Splits a full name/)).toBeTruthy();
    expect(within(mappingRow("Company")).getByText(/Required\. My Submissions will flag every row/)).toBeTruthy();
    expect(screen.getByText(/MOP fills Add to Score when the list is submitted/)).toBeTruthy();
    expect(screen.getByText("Columns of the file not used (1)")).toBeTruthy();

    const preview = screen.getByRole("table", { name: "Preview" });
    expect(within(preview).getByText("van Beethoven")).toBeTruthy();
    expect(within(preview).getByText("lvb@x.de")).toBeTruthy();
  });

  it("filters to the columns that need a look", async () => {
    await openFile();
    await waitFor(() => expect(stat("Columns mapped")).toBe("3 of 4"));
    fireEvent.click(screen.getByRole("button", { name: /Needs a look/ }));
    const table = screen.getByRole("table", { name: "Column mapping" });
    expect(within(table).queryByText("First Name")).toBeNull();
    expect(within(table).getByText("Email")).toBeTruthy();
    expect(within(table).getByText("Company")).toBeTruthy();
  });

  it("a pick replaces the suggestion, and Reset brings the suggestion back", async () => {
    await openFile();
    await waitFor(() => expect(stat("Columns mapped")).toBe("3 of 4"));
    fireEvent.mouseDown(within(mappingRow("Company")).getByRole("combobox"));
    fireEvent.click(screen.getByRole("option", { name: /^C · Badge/ }));
    await waitFor(() => expect(stat("Columns mapped")).toBe("4 of 4"));
    expect(within(mappingRow("Company")).getByText("Chosen by you")).toBeTruthy();
    expect(screen.queryByText(/Columns of the file not used/)).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Reset to suggestion" }));
    await waitFor(() => expect(stat("Columns mapped")).toBe("3 of 4"));
    expect(screen.queryByRole("button", { name: "Reset to suggestion" })).toBeNull();
  });

  it("download saves the workbook", async () => {
    await openFile();
    await waitFor(() => expect(stat("Columns mapped")).toBe("3 of 4"));
    fireEvent.click(screen.getByRole("button", { name: "Download workbook" }));
    // Building the workbook can outlast findBy's 1s default when the suite runs in parallel.
    await screen.findByText(/Apidays - Booth\.xlsx/, {}, { timeout: 5000 });
    expect(saveBlob).toHaveBeenCalledWith(expect.any(Blob), "Apidays - Booth.xlsx");
  });

  it("create submission saves the rows under the grid's keys and opens step 3", async () => {
    await openFile();
    await waitFor(() => expect(stat("Columns mapped")).toBe("3 of 4"));
    fireEvent.click(screen.getByRole("button", { name: "Create submission" }));
    await screen.findByText("Workspace for sub-1", {}, { timeout: 5000 });
    expect(createSubmission).toHaveBeenCalledWith(
      expect.objectContaining({
        event_name: "Apidays Paris",
        event_date: "2026-10-22",
        lead_owners: [{ email: "nadia.owner@wso2.com", percent: 100 }],
      }),
    );
    // There is no separate SDR owner: the Lead Owner is the one uploaders know as SDR owner.
    expect(createSubmission.mock.calls[0][0]).not.toHaveProperty("sdr_owner_email");
    expect(saveSubmission).toHaveBeenCalledWith({
      id: "sub-1",
      payload: {
        list_fill: { opt_in_status: "Confirmed" },
        tabs: {
          Booth: [
            { first_name: "Ana", last_name: "Silva", email: "ana@acme.io", company: "" },
            { first_name: "Ludwig", last_name: "van Beethoven", email: "lvb@x.de", company: "" },
          ],
        },
      },
      rowCount: 2,
      sourceFilename: "Apidays.xlsx",
    });
    expect(screen.getByText("Fix & review").closest("[aria-current]")?.getAttribute("aria-current")).toBe("step");
  });

  it("goes back and forth without losing the mapping, and only replaces the rows when asked", async () => {
    listCalls.length = 0;
    // A save that answers a moment later, as a real one does.
    saveSubmission.mockImplementation(async () => {
      listCalls.push("save");
      await new Promise((r) => setTimeout(r, 20));
      listCalls.push("saved");
      return {};
    });
    await openFile();
    await waitFor(() => expect(stat("Columns mapped")).toBe("3 of 4"));
    fireEvent.click(screen.getByRole("button", { name: "Create submission" }));
    await screen.findByText("Workspace for sub-1");

    // Back to step 2: the mapping is as it was, and unchanged it just moves on.
    fireEvent.click(screen.getByRole("button", { name: "Back: map columns" }));
    expect(stat("Columns mapped")).toBe("3 of 4");
    fireEvent.click(screen.getByRole("button", { name: "Next: fix & review" }));
    await screen.findByText("Workspace for sub-1");
    expect(saveSubmission).toHaveBeenCalledTimes(1);

    // Meanwhile the list's page changed its opt-in status for rows without one.
    storedFill = { opt_in_status: "Pending" };

    // Changed, it offers to replace the rows — in the same submission, after a warning.
    fireEvent.click(screen.getByRole("button", { name: /Map columns/ }));
    fireEvent.mouseDown(within(mappingRow("Company")).getByRole("combobox"));
    fireEvent.click(screen.getByRole("option", { name: /^C · Badge/ }));
    fireEvent.click(await screen.findByRole("button", { name: "Replace the rows" }));
    expect(screen.getByText(/including any fixes made in step 3/)).toBeTruthy();
    // The list's page still has a save answering: nothing is read or replaced until it has.
    let releaseSaves!: () => void;
    savesHeld = new Promise((r) => {
      releaseSaves = r;
    });
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Replace the rows" }));
    await waitFor(() => expect(listCalls).toContain("waiting for saves"));
    await new Promise((r) => setTimeout(r, 30));
    expect(listCalls).not.toContain("read");
    expect(saveSubmission).toHaveBeenCalledTimes(1);
    releaseSaves();
    savesHeld = Promise.resolve();
    await screen.findByText("Workspace for sub-1");
    expect(createSubmission).toHaveBeenCalledTimes(1);
    expect(saveSubmission).toHaveBeenCalledTimes(2);
    expect(saveSubmission.mock.calls[1][0].id).toBe("sub-1");
    // The list was watched only once its first write had landed, and replacing read it
    // fresh only after the list's page's saves had answered.
    expect(listCalls.indexOf("saved")).toBeGreaterThan(-1);
    expect(listCalls.indexOf("watch sub-1")).toBeGreaterThan(listCalls.indexOf("saved"));
    const steps = listCalls.filter((c) => !c.startsWith("watch"));
    expect(steps.slice(steps.indexOf("saves settled"), steps.indexOf("saves settled") + 2)).toEqual([
      "saves settled",
      "read",
    ]);
    // The first write took setup's choice; replacing the rows keeps the list's own.
    expect(saveSubmission.mock.calls[0][0].payload.list_fill).toEqual({ opt_in_status: "Confirmed" });
    expect(saveSubmission.mock.calls[1][0].payload.list_fill).toEqual({ opt_in_status: "Pending" });

    // If the list can't be read fresh, nothing is saved: its cached copy may be stale.
    refetchFails = true;
    fireEvent.click(await screen.findByRole("button", { name: /Map columns/ }));
    fireEvent.mouseDown(within(mappingRow("Company")).getByRole("combobox"));
    fireEvent.click(screen.getByRole("option", { name: "Not mapped" }));
    fireEvent.click(await screen.findByRole("button", { name: "Replace the rows" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Replace the rows" }));
    expect(await screen.findByText(/couldn't be loaded to keep its settings/)).toBeTruthy();
    expect(saveSubmission).toHaveBeenCalledTimes(2);
    refetchFails = false;

    // With every default cleared on the list's page, replacing doesn't bring setup's back.
    storedFill = null;
    fireEvent.click(screen.getByRole("button", { name: "Replace the rows" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Replace the rows" }));
    await screen.findByText("Workspace for sub-1");
    expect(saveSubmission).toHaveBeenCalledTimes(3);
    expect(saveSubmission.mock.calls[2][0].payload).not.toHaveProperty("list_fill");

    // The list page's last save failed: it is sent again before the list is read, and if
    // that fails too, nothing is replaced.
    unsaved = { id: "sub-1", payload: { tabs: {}, list_fill: { opt_in_status: "Pending" } }, rowCount: 2 };
    saveSubmission.mockRejectedValueOnce(new Error("Still offline."));
    fireEvent.click(await screen.findByRole("button", { name: /Map columns/ }));
    fireEvent.mouseDown(within(mappingRow("Company")).getByRole("combobox"));
    fireEvent.click(screen.getByRole("option", { name: /^C · Badge/ }));
    fireEvent.click(await screen.findByRole("button", { name: "Replace the rows" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Replace the rows" }));
    expect(await screen.findByText(/Still offline\./)).toBeTruthy();
    expect(saveSubmission).toHaveBeenCalledTimes(4);
    expect(saveSubmission.mock.calls[3][0]).toBe(unsaved);
    // Sent again successfully, the list is read after it, then the rows are replaced.
    listCalls.length = 0;
    fireEvent.click(screen.getByRole("button", { name: "Replace the rows" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Replace the rows" }));
    await screen.findByText("Workspace for sub-1");
    expect(saveSubmission.mock.calls[4][0]).toBe(unsaved);
    expect(listCalls.filter((c) => !c.startsWith("watch"))).toEqual([
      "waiting for saves", "saves settled", "save", "saved", "read", "save", "saved",
    ]);
    unsaved = undefined;

    // A save of the list's page fails while replacing waits for it: it is sent again
    // before the list is read.
    let failSave!: () => void;
    savesHeld = new Promise((r) => {
      failSave = r;
    });
    listCalls.length = 0;
    fireEvent.click(await screen.findByRole("button", { name: /Map columns/ }));
    fireEvent.mouseDown(within(mappingRow("Company")).getByRole("combobox"));
    fireEvent.click(screen.getByRole("option", { name: "Not mapped" }));
    fireEvent.click(await screen.findByRole("button", { name: "Replace the rows" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Replace the rows" }));
    await waitFor(() => expect(listCalls).toContain("waiting for saves"));
    expect(saveSubmission).toHaveBeenCalledTimes(6);
    unsaved = { id: "sub-1", payload: { tabs: {}, list_fill: { opt_in_status: "Pending" } }, rowCount: 2 };
    failSave();
    savesHeld = Promise.resolve();
    await screen.findByText("Workspace for sub-1");
    expect(saveSubmission.mock.calls[6][0]).toBe(unsaved);
    expect(listCalls.filter((c) => !c.startsWith("watch"))).toEqual([
      "waiting for saves", "saves settled", "save", "saved", "read", "save", "saved",
    ]);
    unsaved = undefined;
    storedFill = undefined;

    // Step 1 is read-only once the submission exists.
    fireEvent.click(await screen.findByRole("button", { name: /Set up/ }));
    expect(screen.getByText(/is created, so these are fixed here/)).toBeTruthy();
    expect(screen.getByPlaceholderText(/Exito BFSI Summit/)).toHaveProperty("disabled", true);
  });

  it("a failed save keeps the new submission, and trying again saves into it", async () => {
    saveSubmission.mockRejectedValueOnce(new Error("Network down."));
    await openFile();
    await waitFor(() => expect(stat("Columns mapped")).toBe("3 of 4"));
    fireEvent.click(screen.getByRole("button", { name: "Create submission" }));
    expect(await screen.findByText(/Network down\./)).toBeTruthy();
    // The submission exists, but without its rows step 3 stays closed.
    expect(screen.queryByRole("button", { name: /Fix & review/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Create submission" }));
    await screen.findByText("Workspace for sub-1", {}, { timeout: 5000 });
    expect(createSubmission).toHaveBeenCalledTimes(1);
    expect(saveSubmission.mock.calls.map((c) => c[0].id)).toEqual(["sub-1", "sub-1"]);
  });

  it("after choosing another file, the old file's mapping can't be reopened", async () => {
    const view = await openFile();
    fireEvent.click(screen.getByRole("button", { name: /Set up/ }));
    expect(screen.getByRole("button", { name: /Map columns/ })).toBeTruthy();
    chooseFile(view.container, "Other.xlsx");
    expect(screen.queryByRole("button", { name: /Map columns/ })).toBeNull();
  });

  it("closes the mapping while the event details are incomplete, and keeps it", async () => {
    await openFile();
    await waitFor(() => expect(stat("Columns mapped")).toBe("3 of 4"));
    fireEvent.click(screen.getByRole("button", { name: /Set up/ }));
    fireEvent.change(screen.getByLabelText("Event date"), { target: { value: "" } });
    expect(screen.queryByRole("button", { name: /Map columns/ })).toBeNull();
    fireEvent.change(screen.getByLabelText("Event date"), { target: { value: "2026-10-22" } });
    fireEvent.click(screen.getByRole("button", { name: /Map columns/ }));
    expect(stat("Columns mapped")).toBe("3 of 4");
  });

  it("a failed download keeps the mapping and retries the download, not the suggestion", async () => {
    saveBlob.mockImplementationOnce(() => {
      throw new Error("Disk full.");
    });
    await openFile();
    await waitFor(() => expect(stat("Columns mapped")).toBe("3 of 4"));
    fireEvent.click(screen.getByRole("button", { name: "Download workbook" }));
    expect(await screen.findByText(/The workbook could not be written\. Disk full\./)).toBeTruthy();
    expect(screen.queryByText(/Couldn't get a suggestion/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await screen.findByText(/Apidays - Booth\.xlsx/);
    expect(suggest).toHaveBeenCalledTimes(1);
    expect(saveBlob).toHaveBeenCalledTimes(2);
  });

  it("cuts a very long heading to what the server accepts", async () => {
    const long = "How likely are you to recommend us? ".repeat(20);
    sheetRows = [
      ["Correo", long],
      ["ana@acme.io", "9"],
    ];
    await openFile();
    const sent = suggest.mock.calls[0][0].columns;
    expect(sent[1].heading).toHaveLength(MAX_HEADING_CHARS);
    expect(sent[1].heading).toBe(long.slice(0, MAX_HEADING_CHARS));
  });

  it("says when Claude isn't set up, and still allows mapping by hand", async () => {
    suggest.mockResolvedValue({
      claude: "not_configured",
      mapping: fields.Booth.filter((d) => !d.computed).map((d) => ({
        field_name: d.field_name,
        source_index: null,
        split: null,
        how: "none" as const,
        confidence: null,
        reason: null,
      })),
    });
    await openFile();
    expect(await screen.findByText(/Claude isn't set up on this server/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Download workbook" })).toHaveProperty("disabled", true);
  });

  it("a failed suggestion leaves every column unmapped, with a retry", async () => {
    suggest.mockRejectedValueOnce(new Error("Network down."));
    await openFile();
    expect(await screen.findByText(/Couldn't get a suggestion: Network down\./)).toBeTruthy();
    expect(stat("Columns mapped")).toBe("0 of 4");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(stat("Columns mapped")).toBe("3 of 4"));
  });
});
