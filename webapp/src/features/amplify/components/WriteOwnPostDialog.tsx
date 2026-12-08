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

import { useState, type ReactNode } from "react";
import { Link as RouterLink } from "react-router";
import { Box, Button, Dialog, DialogActions, DialogContent, Link, TextField, Typography, alpha } from "@wso2/oxygen-ui";
import { dialogPaperSx } from "@components/confirmation-dialog/dialogPaperSx";
import { useNotifications } from "@context/notifications/NotificationsContext";
import { AMPLIFY_MY_POINTS_PATH } from "@constants/perspectives";
import { useMyOwnPosts, usePointValues } from "../api/useAmplifyData";
import { useWriteOwnPost } from "../api/useAmplifyMutations";
import { describeAmplifyError } from "../util/amplifyError";
import { DEFAULT_OWN_POST_RULES, ownPostAwards, ownPostProblem, postsLeftThisWeek } from "../util/ownPosts";
import { ClosableDialogTitle } from "./ShareDialog";
import { amplifyRadiusSx } from "../util/radius";

/** The toast once the post is on its way to LinkedIn. */
export const OWN_POST_QUEUED_MESSAGE = "Your post is on its way to LinkedIn. Your points come once it's posted.";

/** Under the box: whose name the post goes out under. */
export const POSTS_AS_YOU_NOTE = "Amplify posts this on your LinkedIn, as you, for everyone to see.";

/** One numbered step of What happens next. */
function Step({ n, children }: { n: number; children: ReactNode }) {
  return (
    <Box component="li" sx={{ display: "flex", alignItems: "flex-start", gap: 1.5 }}>
      <Box
        aria-hidden="true"
        sx={{
          width: 26,
          height: 26,
          borderRadius: "50%",
          flexShrink: 0,
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: 13,
          fontWeight: 700,
          color: "primary.dark",
          bgcolor: (t) => alpha(t.palette.primary.main, 0.12),
        }}
      >
        {n}
      </Box>
      <Typography variant="body2" sx={{ pt: 0.25 }}>
        {children}
      </Typography>
    </Box>
  );
}

/**
 * "Write a post": an employee writes their own post about Choreo Labs and Amplify publishes it on their LinkedIn
 * (POST /own-posts). Its points come once LinkedIn has it, with no review. The PO team's rules (GET /me/own-posts:
 * minimum length, required text, posts per week) show under the box, and the button stays off until the text
 * meets them; amplify-api still decides.
 */
export default function WriteOwnPostDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const write = useWriteOwnPost();
  const mine = useMyOwnPosts();
  const awards = ownPostAwards(usePointValues().data);
  const { showError, showSuccess } = useNotifications();
  const [text, setText] = useState("");
  const [touched, setTouched] = useState(false);

  const rules = mine.data?.rules ?? DEFAULT_OWN_POST_RULES;
  const left = postsLeftThisWeek(rules);
  const problem = ownPostProblem(text, rules);
  const busy = write.isPending;
  const canPost = problem === null && left !== 0 && !busy;
  const length = text.trim().length;

  const close = () => {
    setText("");
    setTouched(false);
    onClose();
  };

  const post = () => {
    if (!canPost) return;
    write.mutate(
      { text: text.trim() },
      {
        onSuccess: () => {
          showSuccess(OWN_POST_QUEUED_MESSAGE);
          close();
        },
        onError: (err) => showError(describeAmplifyError(err)),
      },
    );
  };

  const hints: string[] = [];
  if (rules.minLength > 0) hints.push(`At least ${rules.minLength} characters.`);
  const required = rules.requiredText?.trim();
  if (required) hints.push(`Include ${required}.`);
  hints.push("A #tag becomes a LinkedIn hashtag.");

  return (
    <Dialog
      open={open}
      onClose={busy ? undefined : close}
      maxWidth="sm"
      fullWidth
      slotProps={{ paper: { sx: { ...dialogPaperSx, ...amplifyRadiusSx } } }}
    >
      <ClosableDialogTitle onClose={close} disabled={busy}>
        Write a post
      </ClosableDialogTitle>
      <DialogContent>
        <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
          <Typography color="text.secondary">
            Write about Choreo Labs in your own words. Amplify posts it on your LinkedIn and adds{" "}
            <Box component="strong" sx={{ color: "text.primary" }}>
              +{awards.approved}
            </Box>{" "}
            once it&apos;s posted.
          </Typography>

          <Box>
            <Typography component="label" htmlFor="own-post-text" variant="body2" sx={{ fontWeight: 700, display: "block", mb: 0.75 }}>
              Your post
            </Typography>
            <TextField
              id="own-post-text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              onBlur={() => setTouched(true)}
              multiline
              minRows={5}
              maxRows={14}
              fullWidth
              required
              disabled={busy}
              error={touched && problem !== null}
              slotProps={{ htmlInput: { "aria-describedby": "own-post-text-help" } }}
            />
            <Box id="own-post-text-help" sx={{ mt: 0.75, display: "flex", justifyContent: "space-between", gap: 2 }}>
              <Box>
                {touched && problem ? (
                  <Typography variant="body2" color="error">
                    {problem}
                  </Typography>
                ) : (
                  <Typography variant="caption" color="text.secondary">
                    {hints.join(" ")}
                  </Typography>
                )}
              </Box>
              <Typography
                variant="caption"
                color={length > rules.maxLength ? "error" : "text.secondary"}
                sx={{ flexShrink: 0 }}
                aria-label={`${length} of ${rules.maxLength} characters`}
              >
                {length} / {rules.maxLength}
              </Typography>
            </Box>
          </Box>

          <Typography variant="body2" color="text.secondary">
            {POSTS_AS_YOU_NOTE}
            {left !== null && (
              <>
                {" "}
                <Box component="strong" sx={{ color: left === 0 ? "error.main" : "text.primary" }}>
                  {rules.usedThisWeek} of {rules.weeklyLimit}
                </Box>{" "}
                posts used in the last 7 days.
              </>
            )}
          </Typography>

          <Box component="section" aria-label="What happens next">
            <Typography
              component="h3"
              variant="overline"
              sx={{ fontWeight: 700, letterSpacing: "0.08em", color: "text.secondary", display: "block", mb: 1 }}
            >
              What happens next
            </Typography>
            <Box component="ol" sx={{ listStyle: "none", p: 0, m: 0, display: "flex", flexDirection: "column", gap: 1.25 }}>
              <Step n={1}>Amplify posts it on your LinkedIn within a few minutes.</Step>
              <Step n={2}>
                Once it&apos;s posted, the points show in{" "}
                <Link component={RouterLink} to={AMPLIFY_MY_POINTS_PATH} onClick={close}>
                  My points &amp; Coins
                </Link>
                , with a link to the post.
              </Step>
              <Step n={3}>Points count toward your next Coins while the post stays on LinkedIn.</Step>
            </Box>
          </Box>
        </Box>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
        <Button onClick={close} disabled={busy} color="inherit">
          Cancel
        </Button>
        <Button variant="contained" onClick={post} disabled={!canPost}>
          {busy ? "Posting…" : "Post on LinkedIn"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
