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

import { Link, useParams } from "react-router";
import { Alert, Box, Button, Chip, Stack, Typography } from "@wso2/oxygen-ui";
import { ArrowLeftIcon, ArrowRightIcon } from "@wso2/oxygen-ui-icons-react";
import { NIGHT_CANVAS_SX } from "../flight/bold";
import { Eyebrow } from "../flight/kit";
import { SALES_FLIGHT_DECK_LIBRARY_PATH, flightDeckJourneyPath } from "../flightDeckPaths";
import BlockView from "../journey/BlockView";
import { useJourney } from "../journey/useJourney";

export default function JourneyPage() {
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

  return (
    <Box sx={{ flex: "1 0 auto", m: -3, p: 3, minWidth: 0, ...NIGHT_CANVAS_SX }}>
      <Eyebrow>{journey.label} sales journey</Eyebrow>
      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "260px minmax(0, 1fr)" }, gap: 4, mt: 2 }}>
        <Box component="nav" aria-label="Journey stages" sx={{ alignSelf: "start", position: { md: "sticky" }, top: 16 }}>
          <Stack component="ol" spacing={0.5} sx={{ listStyle: "none", m: 0, p: 0 }}>
            {journey.stages.map((s, n) => (
              <li key={s.key}>
                <Button component={Link} to={flightDeckJourneyPath(journey.product, s.key)} aria-current={n === index ? "step" : undefined}
                  sx={{ width: "100%", justifyContent: "flex-start", textAlign: "left", textTransform: "none", fontWeight: n === index ? 700 : 400 }}>
                  {n + 1}. {s.title}
                </Button>
              </li>
            ))}
          </Stack>
        </Box>
        <Box component="article" sx={{ minWidth: 0 }}>
          <Typography component="h1" sx={{ fontSize: { xs: 28, md: 40 }, fontWeight: 800 }}>{index + 1}. {current.title}</Typography>
          <Typography sx={{ fontStyle: "italic", mt: 0.5 }}>{current.question}</Typography>
          <Typography color="text.secondary" sx={{ mt: 1 }}>{current.description}</Typography>
          <Stack spacing={3} sx={{ mt: 3 }}>
            {current.sections.length === 0 && <Alert severity="info">Nothing has been added to this stage yet.</Alert>}
            {current.sections.map((sec) => (
              <Box key={sec.id} component="section" aria-label={sec.title} sx={{ p: 2.5, border: 1, borderColor: "divider", borderRadius: 2 }}>
                <Typography component="h2" sx={{ fontWeight: 700, mb: 1.5 }}>{sec.title}</Typography>
                <BlockView block={sec.block} />
                {sec.sources.length > 0 && (
                  <Stack direction="row" spacing={1} sx={{ mt: 2, alignItems: "center", flexWrap: "wrap", gap: 0.5 }}>
                    <Typography variant="caption" color="text.secondary">Built from</Typography>
                    {sec.sources.map((src) => <Chip key={src.contentId} size="small" label={src.title} />)}
                  </Stack>
                )}
              </Box>
            ))}
          </Stack>
          <Stack direction="row" sx={{ mt: 4, justifyContent: "space-between" }}>
            {prev ? <Button component={Link} to={flightDeckJourneyPath(journey.product, prev.key)} startIcon={<ArrowLeftIcon size={16} />}>{prev.title}</Button> : <span />}
            {next && <Button component={Link} to={flightDeckJourneyPath(journey.product, next.key)} endIcon={<ArrowRightIcon size={16} />} variant="contained">{next.title}</Button>}
          </Stack>
        </Box>
      </Box>
    </Box>
  );
}
