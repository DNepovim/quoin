---
name: ship
description: Ship the current work — gate on the `check` suite, make sure changed packages carry a changeset, then (default) commit on a branch and open a PR, or (`ship prod`) commit straight to main. Use when finishing a piece of work you want committed, PR'd or shipped. Argument, `prod`, controls the mode.
---

# Ship

Two modes:

- **`ship`** (no argument) → ask whether to open a branch + PR or commit directly to `main`.
- **`ship prod`** → skip the question and commit directly to `main`.

Both gate on checks and propose commit messages for confirmation. **Never
commit, push, or open a PR without the user's explicit confirmation of the
message(s) — and, in branch mode, the branch name.**

## Step 0 — Gate on checks

Invoke the **`check`** skill. If anything beyond the known baseline failure
can't be made green, **stop and report** — do not ship failing checks.

Then look at what will ship: `git status --short`, `git diff`, and
`git diff --staged`. If the tree is clean, say there's nothing to ship and stop.

## Step 0b — Changeset gate

This repo releases with **Changesets**. Any change to the behaviour or API of a
published package needs one, or it ships unversioned and unmentioned in the
changelog:

```bash
git status --short packages/ .changeset/
```

If files under `packages/*/src` changed but no new `.changeset/*.md` is present,
write one first:

```markdown
---
'@quoin/react': minor
'@quoin/admin': patch
---

One paragraph in the present tense describing what changed for a consumer, and
— where it isn't obvious — why it was done that way.
```

`patch` for fixes and internal changes, `minor` for new API or behaviour,
`major` for breaking changes. List **every** package whose published output
changed, not just the one you edited. No changeset needed for changes confined
to `apps/demo`, `.claude/`, docs, config, CI or tests — none of those are
published.

## Step 0c — Choose the mode (plain `ship` only)

Ask with **`AskUserQuestion`**:

- **"Branch + PR"** — create a branch, commit, push, open a PR. (Recommended)
- **"Commit to main"** — commit and push directly to `main`.

## Step 1 — Propose the commit message(s)

Messages are **enforced**: `.husky/commit-msg` runs commitlint with
`@commitlint/config-conventional`, so a malformed message is rejected outright.
`.husky/pre-commit` runs lint-staged (ESLint `--fix` + Prettier) over staged
files and may rewrite them as you commit.

Follow **Conventional Commits v1.0.0**:

```
<type>[optional scope][!]: <description>

[optional body]

[optional footer(s)]
```

- **types:** `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`,
  `build`, `ci`, `chore`, `revert`.
- Scope is the package or area, e.g. `feat(admin):`, `fix(canvas):`.
- Description: imperative mood, lowercase, no trailing period.
- Breaking change → `!` after type/scope and/or a `BREAKING CHANGE:` footer.
- Body is for _why_, when the diff doesn't make it obvious.

If the tree holds **logically separate** changes, propose **multiple commits**,
each with the files it covers, rather than one catch-all.

Present the proposal — and, in branch mode, the branch name — with
**`AskUserQuestion`**:

- **"Ship it"** — proceed as-is (Recommended)
- **"Edit message"** — user types a replacement; apply it and ship
- **"Cancel"** — stop, do not commit

Only continue on "Ship it" or an edited message. Don't ask in plain prose — use
`AskUserQuestion` so the session isn't left blocked.

Every message ends with:

```
Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>
```

## Step 2 — Ship

### Branch + PR

1. Suggest `<type>/<kebab-summary>` (e.g. `feat/block-icons`, `fix/canvas-height`).
2. If on `main`, `git checkout -b <branch>` — uncommitted changes carry over.
3. Commit the confirmed message(s), staging per commit if splitting.
4. `git push -u origin <branch>`.
5. `gh pr create --base main --head <branch> --title "…" --body "…"`.
6. Report the PR URL.

### `ship prod`

1. Ensure you're on `main`.
2. Commit the confirmed message(s).
3. `git push origin main`.
4. **Say what that triggers:** `.github/workflows/release.yml` runs on every
   push to `main` and uses the Changesets action — it opens or updates a
   "Version Packages" PR, and merging _that_ is what publishes to npm. Pushing
   `main` does not itself publish.

## Notes

- **There is currently no git remote** (`git remote -v` is empty). Push and PR
  will fail until one is added — check first and ask rather than failing
  halfway.
- If `gh` isn't authenticated, tell the user to run `! gh auth login` rather
  than failing silently.
- Don't touch unrelated files or amend history the user didn't ask about.
- Never commit `.env` or tokens. The demo's GitHub connection panel takes a
  token at runtime — it must never reach a commit.
