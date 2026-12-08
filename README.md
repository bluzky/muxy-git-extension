# Git Custom

A Git extension for [Muxy](https://github.com/muxy-app/muxy): source control
panel, diff tabs, history, pull requests, and workflow runs, plus review
comments in the diff view that you can hand to an AI agent and sync with
GitHub pull request reviews.

## Credits

Git Custom is a modified copy of the official
[Git extension for Muxy](https://github.com/muxy-app/extensions/tree/main/extensions/git)
by [Saeed Vaziry](https://github.com/saeedvaziry), from
[muxy-app/extensions](https://github.com/muxy-app/extensions), used under the
MIT License. The original copyright notice is kept in [LICENSE](LICENSE). All
the features listed under "Features from the original" are their work.

## What this copy adds

### Diff view

- **Syntax highlighting** with GitHub's Shiki themes (`github-light-default`
  and `github-dark-default`), following Muxy's light or dark appearance.
- **Stronger added and removed line backgrounds**, tuned with the
  `--diff-tint*` variables in `src/diff/diff.css`.
- **Opaque sticky file headers**, so code doesn't show through them.
- **Staged files start collapsed**, and files collapse as you stage them. A
  staged file you expand stays open.
- **Find in the diff** (`cmd+f`): searches every file's changed hunks, with a
  match count, next and previous (`↩`, `⇧↩`, `cmd+g`), and an optional
  case-sensitive match. Matches are highlighted in both columns.
- **Expand hidden context** like GitHub: buttons on each hunk header show 20
  more lines above it or below the previous hunk, or the whole gap when it is
  short, and a row after the last hunk shows the rest of the file. Works in
  working-tree and commit diffs; full file contents load on the first click.
- **Files sidebar**: files follow the Files tree order (folders first, then
  names case-insensitively), and the right-click menu has the file's actions
  and Copy Path, with icons.
- **Open File** uses the `files-custom` editor when it is installed, and falls
  back to the store's Files extension.

### Source Control panel

- The changes list, in both list and tree view, follows the Files tree order.

### Review comments

- Hover a line and click **+**, or drag along the line numbers, to comment on
  a line or a range. Comments appear inline, render Markdown, and can be
  edited, deleted, replied to, resolved, and reopened.
- Comments are saved as JSON in the repository, one file per branch or pull
  request, and ignored by git:

  ```
  .muxy/review/branch/<branch>.json
  .muxy/review/pr/<number>.json
  ```

- **Copy for AI** copies the open comments, each with its id, file, lines,
  code, and thread, followed by instructions for replying. An agent replies by
  adding to the comment's `replies` in the JSON file and setting its `status`
  to `resolved` or `wont-fix`. The diff view reloads when the file changes, so
  replies show up as they're written.
- Saving re-reads the file first, so your changes and an agent's don't
  overwrite each other, and a file that isn't valid JSON is never overwritten.

### GitHub pull request reviews

In a GitHub pull request's diff (Pull Requests → View Changes):

- **Review threads** from GitHub appear inline with their replies, and the
  open ones are included in **Copy for AI**.
- **Post to GitHub** sends your and the agent's replies to their threads, and
  resolves or reopens threads to match.
- **Submit Review** posts your local comments as one review: Comment, Request
  Changes, or Approve.
- **Viewed**: each file header has GitHub's Viewed checkbox. Viewed files start
  collapsed, files that changed since you viewed them are marked, and the top
  bar shows how many you've viewed.

Everything posted to GitHub asks first and goes out from your account through
`gh`. Forgejo and Gitea pull requests get local comments only.

## Features from the original

- **Source Control panel** (`cmd+y`)
  - **Changes**: conflicts, staged, and unstaged files as a list or a tree,
    with a filter (`cmd+f`). Click a file to open its diff, and double-click to
    open it in the Files editor.
  - **Keyboard**: arrows to move, `shift` to extend the selection, `space` to
    stage or unstage, `delete` to discard, `enter` to open.
  - **Context menu**: Open Changes, Open File, Reveal in Finder, Copy Path,
    Stage, Discard, Add to .gitignore, and for conflicts Accept Current or
    Accept Incoming.
  - **Commit box**: the draft is kept per worktree, and `cmd+enter` commits
    (`shift+cmd+enter` commits and pushes). With nothing staged it commits all
    changes. The menu has Commit & Push, Commit All, Amend, and Undo Last
    Commit.
  - **Merges, rebases, cherry-picks, and reverts in progress**: a banner with
    Continue and Abort.
  - **Branch and sync**: an instant branch dropdown (cached, searchable) to
    switch, create, or delete branches, including remote ones. Pull, push,
    publish, force push (with lease), and fetch. A quiet background fetch keeps
    ahead/behind counts current. Stash changes and pop, apply, or drop stashes.
  - Confirmations, prompts, and pickers open inside the panel, so nothing waits
    on an app-level dialog.
- **History**: commit graph with ref labels, unpushed commits marked, and an
  Incoming section for upstream commits. Filter by message, author, or hash.
  Right-click a commit to check it out, branch or tag from it, cherry-pick,
  revert, copy its hash, or open it on the remote.
- **Pull Requests**
  - **Current branch card**: merge state, review status, and checks.
  - **Merging**: merge with your chosen method. Merge & Clean Up also deletes
    the branch or removes the worktree.
  - **Other actions**: mark a pull request ready, update its branch, or close
    it.
  - **Creating**: an inline form creates the branch, commits, pushes, and opens
    the pull request.
  - **List**: search it, then click a pull request for details: description,
    labels, merge, review and check status, the checks list, and comments and
    reviews. From there you can merge, check it out here or in a new worktree,
    or view its changes.
- **Runs** (GitHub): workflow runs with re-run, re-run failed jobs, and cancel.
  The list refreshes while runs are in progress.
- **Changes tab**: staged and unstaged diffs side by side or unified, kept up to
  date as files change. Stage, unstage, discard, or open each file from its
  header. Commit and pull request diffs show the message or description on top.
  One tab is reused per kind, so browsing history doesn't pile up tabs.
- **Pull request browser** (`cmd+shift+y`): search open pull requests, with
  full details beside the list. `enter` checks one out, and `shift+enter`
  creates a worktree.
- **Palette commands**: Switch Branch…, Pull Requests…, Create Pull Request…,
  and Open Changes.

## Pull request backends

The forge is detected from the repository's `origin` remote:

- **GitHub / GitHub Enterprise** use the [`gh`](https://cli.github.com) CLI.
- **Forgejo / Gitea** use the [`tea`](https://gitea.com/gitea/tea) CLI when the
  remote host matches one of your `tea login list` entries.

Plain source control needs only `git`.

## Remote workspaces

Git work runs through Muxy's own Git integration (`muxy.git`) and `muxy.exec`
in the active worktree, so it follows remote (SSH) projects too.

## Installing

Load this folder as an unpacked extension:

```sh
muxy extension dev path/to/git-custom --once
```

It uses the same shortcuts as the official Git extension (`cmd+y` and
`cmd+shift+y`), so disable the original while using this one:

```sh
muxy extension disable git
```

## Development

```sh
npm install --ignore-scripts
npm run build      # dist/, then Reload in the Extensions modal
npm test           # unit tests
npm run dev        # dev harness: see dev/README.md
```
