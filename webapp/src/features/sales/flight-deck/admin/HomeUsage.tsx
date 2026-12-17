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


import { Alert, Box, Typography } from "@wso2/oxygen-ui";

const SHOWN = 8;

/** The warning in a delete dialog: which Home quick links and cards go with it. Nothing shows when none does. */
export function HomeUsageNote({ usage }: { usage: { isPending: boolean; isError: boolean; data?: string[] } }) {
  if (usage.isPending) return <Typography variant="caption" color="text.secondary" component="div" sx={{ mt: 2 }}>Checking what Home shows from this…</Typography>;
  if (usage.isError) return <Alert severity="warning" sx={{ mt: 2 }}>Couldn&apos;t check what Home shows from this. Any Home quick link or card for it will still be removed.</Alert>;
  const items = usage.data ?? [];
  if (items.length === 0) return null;
  return (
    <Alert severity="warning" sx={{ mt: 2 }}>
      <Typography variant="body2">These will also be removed from Home:</Typography>
      <Box component="ul" sx={{ m: 0, mt: 0.5, pl: 2.5 }}>
        {items.slice(0, SHOWN).map((item, i) => <li key={i}>{item}</li>)}
        {items.length > SHOWN && <li>and {items.length - SHOWN} more</li>}
      </Box>
    </Alert>
  );
}
