# Project Guidelines & Rules

## Issue Tracking (Linear)
All active and backlog tickets live in **Linear** under the **Copio (`CPO`)** team (workspace `ewd`).
- Active project docs (strategy, ADRs, and licensing keys) live in **Linear Documents** under the Copio team.
- When picking the next ticket automatically, select the highest-priority **unblocked** `Todo` issue in the `Copio` team that does **not** carry the `owner:ed` label.
- **Always read all Linear comments (`list_comments`)** on the selected issue before starting work, treating Ed's comments as up-to-date requirements, clarifications, or scope adjustments.
- Move the issue to `In Progress` when starting work. Because Linear is connected to GitHub, referencing the issue ID (e.g. `CPO-1`) in the branch name (`feature/CPO-1`) or PR title/body automatically links the PR and transitions the issue to `In Review` and `Done` on merge (or update it via the Linear MCP if needed).

## Ticket Completion & PR Workflow
Whenever you complete a ticket:
1. Ensure the full CI verification suite passes locally (`npm run check:ci`).
2. Commit changes on a dedicated feature branch (`feature/<TICKET-ID>`, e.g. `feature/CPO-1`).
3. Automatically push the feature branch to `origin` and open a Pull Request using `gh pr create` (include the Linear issue ID, e.g. `Closes CPO-1`, in the PR description).
4. Verify both GitHub Actions checks and the Cloudflare Pages Deploy Preview succeed before declaring complete:
   - Verify CI checks pass using `gh pr checks`.
   - Provide the user with the PR URL and the accompanying Cloudflare Pages Deploy Preview URL (e.g. `https://<branch>.copio.pages.dev` or the preview URL from the PR comment / `Cloudflare Pages` check).
   - Include a plain-English **"How it works"** section (data flow, key invariants, what could break) and simple, step-by-step instructions (in both the PR description and the completion response) on how to test the changes from a user's perspective, or explicitly note if user-facing UI testing isn't applicable (e.g. for research spikes, internal adapters, or CI/build-only changes) and how to verify it instead.

## `/goal` Execution Mode: Single Ticket (Default) vs. Continuous Loop
When invoked via `/goal`:
1. **Sync `master` on Startup**:
   - Check for an active, **open** (unmerged) `feature/CPO-*` PR (`gh pr list`).
   - If no open `feature/CPO-*` PR is being resumed (including when the currently checked-out feature branch has already been merged), switch to `master` and run `git pull origin master` before picking the next ticket and creating a fresh `feature/<TICKET-ID>` branch.
2. **Loop Trigger Check**:
   - Inspect whether the user's prompt explicitly requests a loop (e.g. contains `loop`, `--loop`, `-l`, `continuous`, or common typos like `lopp`).
3. **Single-Ticket Mode (Default — when no loop trigger is present)**:
   - Target: Resume active `feature/CPO-*` branch/PR if already open, or pick the next unblocked `Todo` issue from Linear (`Copio` team, excluding `owner:ed`), or the specific ticket if passed (e.g. `/goal CPO-2`).
   - Move the Linear issue to `In Progress`.
   - Execute the **Ticket Completion & PR Workflow** above.
   - Once the PR is open and verified green (CI passed and Cloudflare Pages Preview URL reported), ensure the Linear issue is in `In Review`, declare completion with `<!-- GOAL_COMPLETE -->`, and **STOP immediately**.
   - **DO NOT** enter a polling loop for PR merge and **DO NOT** pick subsequent tickets.
4. **Continuous Loop Mode (ONLY when loop trigger is present)**:
   - Perform the Single-Ticket workflow for the active or next ticket.
   - After opening the PR and verifying CI and the preview URL, do not stop.
   - Poll every 3 minutes for:
     - PR merge state: `gh pr view <PR_NUMBER> --json state --jq .state`
     - Review comments/feedback from `edwilliams` on GitHub: `gh pr view <PR_NUMBER> --json comments,reviews` (and inline diff comments via `gh api repos/copio-dev/copio/pulls/<PR_NUMBER>/comments`).
     - New comments on the Linear issue via `list_comments`.
   - Prefix agent PR and Linear replies with `🤖` so agent replies are distinct from `edwilliams` comments, and address any unaddressed feedback from `edwilliams`.
   - If new comments arrive (on GitHub or Linear): fix code, verify with `npm run check:ci`, commit & push, verify `gh pr checks`, and reply where the comment was left with `🤖`.
   - As soon as the PR state is `MERGED`, switch to master, `git pull origin master`, confirm the Linear issue is marked `Done`, and automatically proceed to the next unblocked `Todo` issue in Linear.

