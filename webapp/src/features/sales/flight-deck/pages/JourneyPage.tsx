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

import { useState } from "react";
import { Link, useParams } from "react-router";
import { Alert, Box, Button, Card, Chip, Menu, MenuItem, Stack, Typography } from "@wso2/oxygen-ui";
import { ArrowDownIcon, ArrowLeftIcon, ArrowRightIcon, ArrowUpIcon, PencilIcon, PlusIcon, Trash2Icon } from "@wso2/oxygen-ui-icons-react";
import { DeckStripe, FLIGHT } from "../flight/art";
import { HUD, HUD_MONO, JetGlyph, NIGHT_CANVAS_SX, WARM_INK } from "../flight/bold";
import { Eyebrow, FlightHero } from "../flight/kit";
import { riseIn } from "../flight/motion";
import { SALES_FLIGHT_DECK_LIBRARY_PATH, flightDeckJourneyPath } from "../flightDeckPaths";
import { useFlightDeckAdminGate } from "../admin/useFlightDeckAdminGate";
import BlockView from "../journey/BlockView";
import { BLOCK_LABEL, BLOCK_TYPES } from "../journey/blockTemplates";
import type { JourneyStage } from "../journey/journeyTypes";
import { useSectionEdits } from "../journey/useSectionEdits";
import { useJourney } from "../journey/useJourney";

const NODE = 30;

/** A stage's marker in the rail: the plane for the stage being read, a numbered diamond for the rest. */
function StageNode({ n, current }: { n: number; current: boolean }) {
  return (
    <Box aria-hidden sx={{ width: NODE, height: NODE, flexShrink: 0, display: "grid", placeItems: "center", position: "relative", fontFamily: HUD_MONO, fontSize: 12, color: current ? "#fff" : HUD,
      "&::before": { content: '""', position: "absolute", inset: 3, transform: "rotate(45deg)", border: `1px solid ${current ? FLIGHT.burner : "rgba(56,189,248,.55)"}`, bgcolor: current ? FLIGHT.burner : "rgba(6,11,23,.6)", boxShadow: current ? `0 0 14px ${FLIGHT.flare}` : "none" } }}>
      <Box sx={{ position: "relative", display: "grid", placeItems: "center" }}>{current ? <JetGlyph size={14} /> : n}</Box>
    </Box>
  );
}

/** One stage's sections. A Sales Admin can edit them on the page itself. */
function StageSections({ stage, canEdit }: { stage: JourneyStage; canEdit: boolean }) {
  const [editing, setEditing] = useState(false);
  const [menu, setMenu] = useState<HTMLElement | null>(null);
  const { sections, dirty, move, remove, add } = useSectionEdits(stage.sections);
  const edit = canEdit && editing;
  return (
    <>
      {canEdit && (
        <Stack direction="row" spacing={1} sx={{ mt: 2, alignItems: "center" }}>
          <Button size="small" variant={editing ? "contained" : "outlined"} startIcon={<PencilIcon size={14} />} aria-pressed={editing} onClick={() => setEditing(!editing)}>{editing ? "Done editing" : "Edit this stage"}</Button>
        </Stack>
      )}
      {edit && dirty && <Alert severity="warning" sx={{ mt: 2 }}>These changes are not saved yet. They are lost when you leave the page.</Alert>}
      <Stack spacing={3} sx={{ mt: 3 }}>
        {sections.length === 0 && <Alert severity="info">Nothing has been added to this stage yet.</Alert>}
        {sections.map((sec, n) => (
          <Card key={sec.id} component="section" aria-label={sec.title} sx={{ p: { xs: 2, md: 3 }, ...riseIn(n) }}>
            <Stack direction="row" spacing={1.5} sx={{ alignItems: "center", mb: 2 }}>
              <Typography className="hud-num" sx={{ fontSize: 13, color: WARM_INK }}>{String(n + 1).padStart(2, "0")}</Typography>
              <Typography component="h2" className="deck-title" sx={{ fontSize: 20 }}>{sec.title}</Typography>
              {!edit && sec.sources.length > 0 && <Chip size="small" label="AI summary" variant="outlined" sx={{ ml: "auto" }} />}
              {edit && (
                <Stack direction="row" sx={{ ml: "auto" }}>
                  <Button size="small" aria-label={`Move ${sec.title} up`} disabled={n === 0} onClick={() => move(n, -1)}><ArrowUpIcon size={16} /></Button>
                  <Button size="small" aria-label={`Move ${sec.title} down`} disabled={n === sections.length - 1} onClick={() => move(n, 1)}><ArrowDownIcon size={16} /></Button>
                  <Button size="small" color="error" aria-label={`Remove ${sec.title}`} onClick={() => remove(n)}><Trash2Icon size={16} /></Button>
                </Stack>
              )}
            </Stack>
            <BlockView block={sec.block} />
            {sec.sources.length > 0 && (
              <Stack direction="row" spacing={1} sx={{ mt: 2, alignItems: "center", flexWrap: "wrap", gap: 0.5 }}>
                <Typography variant="caption" color="text.secondary">Built from</Typography>
                {sec.sources.map((src) => <Chip key={src.contentId} size="small" label={src.title} />)}
              </Stack>
            )}
          </Card>
        ))}
        {edit && (
          <Box>
            <Button variant="outlined" startIcon={<PlusIcon size={16} />} aria-haspopup="menu" onClick={(e) => setMenu(e.currentTarget)}>Add a section</Button>
            <Menu anchorEl={menu} open={Boolean(menu)} onClose={() => setMenu(null)}>
              {BLOCK_TYPES.map((t) => <MenuItem key={t} onClick={() => { add(t); setMenu(null); }}>{BLOCK_LABEL[t]}</MenuItem>)}
            </Menu>
          </Box>
        )}
      </Stack>
    </>
  );
}

export default function JourneyPage() {
  const gate = useFlightDeckAdminGate(true);
  const { product = "", stage = "" } = useParams();
  const { journey } = useJourney(product);
  const index = journey ? journey.stages.findIndex((s) => s.key === stage) : -1;

  if (!journey || index < 0) {
    return (
      <Box sx={{ flex: "1 0 auto", m: -3, p: 3, ...NIGHT_CANVAS_SX }}>
        <Alert severity="info" sx={{ maxWidth: 560, mx: "auto", mt: 8 }}>
          There is no sales journey here yet.
          <Button component={Link} to={SALES_FLIGHT_DECK_LIBRARY_PATH} sx={{ ml: 1 }}>Back to the Library</Button>
        </Alert>
      </Box>
    );
  }
  const current = journey.stages[index];
  const prev = journey.stages[index - 1];
  const next = journey.stages[index + 1];
  const materials = new Set(journey.stages.flatMap((s) => s.sections.flatMap((x) => x.sources.map((src) => src.contentId)))).size;

  return (
    <Box sx={{ flex: "1 0 auto", m: -3, p: 3, minWidth: 0, ...NIGHT_CANVAS_SX }}>
      <FlightHero
        eyebrow={`${journey.label} sales journey`}
        title={journey.label}
        scene="hud"
        variant="panel"
        hud={[{ label: "Waypoint", value: `${index + 1}/${journey.stages.length}` }, { label: "Materials", value: materials }]}
        track={{ label: "Journey", value: index + 1, max: journey.stages.length }}
      >
        <Typography sx={{ color: "rgba(248,250,252,.85)" }}>{current.question}</Typography>
      </FlightHero>

      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "290px minmax(0, 1fr)" }, gap: 4 }}>
        <Box component="nav" aria-label="Journey stages" sx={{ alignSelf: "start", position: { md: "sticky" }, top: 16 }}>
          <Card sx={{ p: 2 }} data-color-scheme="dark">
            <Eyebrow>Stages</Eyebrow>
            <Stack component="ol" spacing={0.5} sx={{ listStyle: "none", m: 0, p: 0, mt: 1.5 }}>
              {journey.stages.map((s, n) => (
                <li key={s.key}>
                  <Box component={Link} to={flightDeckJourneyPath(journey.product, s.key)} aria-current={n === index ? "step" : undefined}
                    sx={{ display: "flex", alignItems: "center", gap: 1.25, py: 0.75, px: 0.5, textDecoration: "none", color: n === index ? "#F8FAFC" : "rgba(248,250,252,.7)", fontWeight: n === index ? 700 : 500, "&:hover": { color: "#F8FAFC" } }}>
                    <StageNode n={n + 1} current={n === index} />
                    <Typography component="span" sx={{ fontSize: 14, lineHeight: 1.25 }}>{s.title}</Typography>
                  </Box>
                </li>
              ))}
            </Stack>
          </Card>
        </Box>

        <Box component="article" sx={{ minWidth: 0 }}>
          <Box sx={{ display: "flex", alignItems: "baseline", gap: 2 }}>
            <Typography aria-hidden className="hud-num" sx={{ fontSize: { xs: 56, md: 96 }, lineHeight: 0.9, color: "transparent", WebkitTextStroke: `1.5px ${FLIGHT.burner}`, fontFamily: HUD_MONO }}>1.{index + 1}</Typography>
            <Box>
              <Typography component="h1" sx={{ fontSize: { xs: 26, md: 40 }, lineHeight: 1.05 }}>{current.title}</Typography>
              <DeckStripe />
            </Box>
          </Box>
          <Typography sx={{ fontStyle: "italic", mt: 2 }}>{current.question}</Typography>
          <Typography color="text.secondary" sx={{ mt: 0.5 }}>{current.description}</Typography>

          <StageSections key={current.key} stage={current} canEdit={gate.isAdmin} />

          <Stack direction="row" sx={{ mt: 4, justifyContent: "space-between" }}>
            {prev ? <Button component={Link} to={flightDeckJourneyPath(journey.product, prev.key)} startIcon={<ArrowLeftIcon size={16} />}>{prev.title}</Button> : <span />}
            {next && <Button component={Link} to={flightDeckJourneyPath(journey.product, next.key)} endIcon={<ArrowRightIcon size={16} />} variant="contained">{`1.${index + 2} ${next.title}`}</Button>}
          </Stack>
        </Box>
      </Box>
    </Box>
  );
}

