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
// KIND, either express or implied. See the License for the
// specific language governing permissions and limitations

import { useState, type JSX } from "react";
import { Box, Button, IconButton, Popover, Tooltip, Typography } from "@wso2/oxygen-ui";
import { InfoIcon } from "@wso2/oxygen-ui-icons-react";

/** What each figure means, shown in the (i) tooltips. */
export const FIGURE_HELP = {
  spent: "Costs already recorded on this line's trips: travel invoices, per diem payments, card expenses and expense claims. Pending items count too.",
  upcoming: "An estimate for trips on this line that have no costs yet, based on the typical cost of a trip to their country.",
  trip: "The typical cost of a trip to this country over the last 24 months. With few past trips, all countries are used.",
  left: "Budget minus spent minus upcoming trips.",
  budget: "The FY budget for this line, set by Finance.",
  used: "Spent plus upcoming trips, as a share of the budget.",
} as const;
export type FigureHelp = keyof typeof FIGURE_HELP;

const NAME: Readonly<Record<FigureHelp, string>> = { spent: "Spent", upcoming: "Upcoming trips", trip: "This trip", left: "Left", budget: "Budget", used: "Used" };

/** A small (i) button that explains one figure. It takes focus, opens on hover, focus and tap. */
export function InfoTip({ figure }: { readonly figure: FigureHelp }): JSX.Element {
  return (
    <Tooltip title={FIGURE_HELP[figure]} enterTouchDelay={0} leaveTouchDelay={5000} arrow>
      <IconButton size="small" aria-label={`What is ${NAME[figure]}?`} sx={{ p: 0.25, ml: 0.25, color: "text.secondary", verticalAlign: "-3px" }}>
        <InfoIcon size={14} aria-hidden />
      </IconButton>
    </Tooltip>
  );
}

const STEPS = [
  "A line set on the engagement is used for every trip on it.",
  "Otherwise the allocation type's line is used.",
  "For some sales types, the Sales line of the customer's region is used.",
  "For some types, the traveller's team decides the line.",
  "If none of these gives a line, you can choose one. If you leave it empty, the travel budget owner is asked to choose.",
];

/** A quiet link that opens the five steps by which a trip gets its budget line. */
export function HowLineIsChosen(): JSX.Element {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  return (
    <>
      <Button size="small" variant="text" onClick={(e) => setAnchor(e.currentTarget)} aria-haspopup="dialog" sx={{ textTransform: "none", fontSize: 12.5, p: 0, minWidth: 0, textDecoration: "underline" }}>
        How is the line chosen?
      </Button>
      <Popover open={Boolean(anchor)} anchorEl={anchor} onClose={() => setAnchor(null)} anchorOrigin={{ vertical: "bottom", horizontal: "left" }} slotProps={{ paper: { role: "dialog", "aria-label": "How the budget line is chosen", sx: { maxWidth: 380, p: 2 } } }}>
        <Typography sx={{ fontSize: 13, fontWeight: 600, mb: 0.5 }}>How the budget line is chosen</Typography>
        <Box component="ol" sx={{ m: 0, pl: 2.5, fontSize: 13, "& li": { mb: 0.5 } }}>
          {STEPS.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </Box>
        <Typography sx={{ fontSize: 12, color: "text.secondary", mt: 1 }}>Costs are converted to USD at NetSuite&apos;s rate on the day the trip is allocated.</Typography>
      </Popover>
    </>
  );
}
