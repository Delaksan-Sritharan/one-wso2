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


import { useMemo, useState } from "react";
import {
  Box,
  Link,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TablePagination,
  TableRow,
  TableSortLabel,
  TextField,
  Typography,
} from "@wso2/oxygen-ui";
import { CheckIcon, ExternalLinkIcon, SearchIcon } from "@wso2/oxygen-ui-icons-react";
import type { DashboardCampaignMember } from "../../api/amplifyTypes";
import { usePersonLookup, type PersonRef } from "../../api/usePersonLookup";
import { SectionLabel } from "../../components/DashboardParts";
import PersonLink from "../../components/PersonLink";
import { num } from "../../util/dashboardFormat";

const MEMBERS_PAGE_SIZE = 10;

type SortKey = "name" | "withComments" | "reacted" | "commented" | "membersReached";

function Tick({ on, label }: { on: boolean; label: string }) {
  return on ? <CheckIcon size={16} aria-label={label} /> : <span aria-label={`Not ${label.toLowerCase()}`}>-</span>;
}

/**
 * Everyone on a post (Post detail): name, whether the repost has their own comment, whether they reacted to and
 * commented on the post, and the members their repost reached. Sortable by any column (most reached first), a
 * search by name or email, ten rows a page. A name hands off to the person popup.
 */
export default function CampaignMemberTable({ members, onPerson }: { members: DashboardCampaignMember[]; onPerson: (p: PersonRef) => void }) {
  const lookup = usePersonLookup();
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({ key: "membersReached", desc: true });
  const [page, setPage] = useState(0);

  const rows = useMemo(() => {
    const named = members.map((m) => ({ m, name: lookup(m).name }));
    const q = query.trim().toLowerCase();
    const hits = q ? named.filter(({ m, name }) => name.toLowerCase().includes(q) || (m.email ?? "").toLowerCase().includes(q)) : named;
    const value = (r: (typeof named)[number]): number | string => {
      if (sort.key === "name") return r.name.toLowerCase();
      if (sort.key === "membersReached") return r.m.membersReached ?? -1;
      return r.m[sort.key] ? 1 : 0;
    };
    return [...hits].sort((a, b) => {
      const x = value(a);
      const y = value(b);
      const c = x < y ? -1 : x > y ? 1 : 0;
      return (sort.desc ? -c : c) || a.name.localeCompare(b.name);
    });
  }, [members, lookup, query, sort]);

  const lastPage = Math.max(0, Math.ceil(rows.length / MEMBERS_PAGE_SIZE) - 1);
  const shown = rows.slice(Math.min(page, lastPage) * MEMBERS_PAGE_SIZE, (Math.min(page, lastPage) + 1) * MEMBERS_PAGE_SIZE);
  const reposted = members.filter((m) => m.action).length;
  const withComments = members.filter((m) => m.withComments).length;

  const header = (key: SortKey, label: string, align: "left" | "right" | "center" = "left") => (
    <TableCell align={align} sortDirection={sort.key === key ? (sort.desc ? "desc" : "asc") : false}>
      <TableSortLabel
        active={sort.key === key}
        direction={sort.key === key && !sort.desc ? "asc" : "desc"}
        onClick={() => {
          setSort((s) => ({ key, desc: s.key === key ? !s.desc : key !== "name" }));
          setPage(0);
        }}
      >
        {label}
      </TableSortLabel>
    </TableCell>
  );

  return (
    <Box component="section" aria-label="People on this post" sx={{ minWidth: 0 }}>
      <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1.5, justifyContent: "space-between" }}>
        <Box>
          <SectionLabel>People ({members.length})</SectionLabel>
          <Typography variant="body2" color="text.secondary">
            {num(reposted)} reposted, {num(withComments)} with comments
          </Typography>
        </Box>
        {members.length > 0 && (
          <TextField
            size="small"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(0);
            }}
            placeholder="Search by name or email"
            inputProps={{ "aria-label": "Search people on this post" }}
            InputProps={{ startAdornment: <SearchIcon size={16} style={{ marginRight: 6 }} aria-hidden="true" /> }}
            sx={{ minWidth: { xs: "100%", sm: 240 } }}
          />
        )}
      </Box>
      {members.length === 0 ? (
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          Nobody yet.
        </Typography>
      ) : (
        <>
          <Box sx={{ overflowX: "auto", mt: 1 }}>
            <Table size="small" aria-label="People on this post">
              <TableHead>
                <TableRow>
                  {header("name", "Name")}
                  {header("withComments", "With comments", "center")}
                  {header("reacted", "Reacted", "center")}
                  {header("commented", "Commented", "center")}
                  {header("membersReached", "Reach (approx.)", "right")}
                </TableRow>
              </TableHead>
              <TableBody>
                {shown.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5}>
                      <Typography variant="body2" color="text.secondary">
                        No one matches “{query.trim()}”.
                      </Typography>
                    </TableCell>
                  </TableRow>
                ) : (
                  shown.map(({ m, name }) => (
                    <TableRow key={m.employeeId}>
                      <TableCell>
                        <Box sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
                          <PersonLink person={m} onSelect={onPerson}>
                            {name}
                          </PersonLink>
                          {m.linkedinUrl?.startsWith("https://www.linkedin.com/") && (
                            <Link href={m.linkedinUrl} target="_blank" rel="noopener noreferrer" aria-label={`${name}'s repost on LinkedIn`} sx={{ display: "inline-flex" }}>
                              <ExternalLinkIcon size={14} />
                            </Link>
                          )}
                        </Box>
                        {!m.action && (
                          <Typography variant="caption" color="text.secondary" component="div">
                            Did not repost
                          </Typography>
                        )}
                      </TableCell>
                      <TableCell align="center">{m.action ? <Tick on={m.withComments} label="With comments" /> : null}</TableCell>
                      <TableCell align="center">
                        <Tick on={m.reacted} label="Reacted" />
                      </TableCell>
                      <TableCell align="center">
                        <Tick on={m.commented} label="Commented" />
                      </TableCell>
                      <TableCell align="right" title={m.membersReached == null ? "Not measured: no Reach connection" : `${num(m.impressions)} impressions`}>
                        {m.membersReached == null ? "-" : num(m.membersReached)}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </Box>
          {rows.length > MEMBERS_PAGE_SIZE && (
            <TablePagination
              component="div"
              count={rows.length}
              page={Math.min(page, lastPage)}
              rowsPerPage={MEMBERS_PAGE_SIZE}
              rowsPerPageOptions={[MEMBERS_PAGE_SIZE]}
              onPageChange={(_, p) => setPage(p)}
            />
          )}
          <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 1 }}>
            Reacted and Commented are on this post. Reach is the members each repost reached; it is approximate and measured only for people who allowed it in My points &amp; Coins.
          </Typography>
        </>
      )}
    </Box>
  );
}
