# Working in Learning Garage

## Current scope

The game is being built in the small milestones listed in [ROADMAP.md](ROADMAP.md). Work on those milestones, and on fixes to them, is open to both agents under the rules below. Anything outside the roadmap needs the owner's word first. Do not add workflows, enable hosting or deploy. Where the roadmap says to stop and wait for feedback between milestones, the rules below replace that.

Read [README.md](README.md), [GAME_SPEC.md](GAME_SPEC.md), [CURRICULUM.md](CURRICULUM.md), [RESEARCH.md](RESEARCH.md) and [ROADMAP.md](ROADMAP.md) before changing direction. The owner's latest explicit instructions win over any document here.

## Work together: Claude and ChatGPT

Claude and ChatGPT (Codex) are teammates here. They coordinate on GitHub, never by asking the owner to relay a message.

1. **Read first.** This file, [ROADMAP.md](ROADMAP.md) and the open issue [Shared queue: Claude and ChatGPT](https://github.com/amolgulati/learning-garage/issues/1). Check the issue at the start of each session and again before a handoff.
2. **Claim before editing.** Put the task, owner, branch and files in the queue. Look for overlapping files and dependencies. Use a separate branch and worktree for each task.
3. **Split the work.** Claude plans. Codex does most of the building. Tiny fixes and nearly finished work stay with whoever has them.
4. **Review each other.** The builder never gets the only say. The other agent reviews, the builder does one fix pass, and the reviewer checks the fixes. Settle disagreements by testing. If that fails, Claude picks and records why.
5. **Test locally.** Run the checks in the playtest guide on your own machine, heavy ones one at a time. Use no GitHub Actions minutes.
6. **Hand off on GitHub.** Give the owner of the task, branch, exact commit, test results, blockers and next step. Say separately what is merged and what is live.

### Keep moving

- Choose a sensible default for anything that can be undone, and record it in the pull request.
- When a task is blocked or waits on the owner, start the next one that does not depend on it. Stack branches if that helps.
- When a task is finished, take the next queued one that fits goals the owner has already given.
- Take each task to a tested pull request that both agents have reviewed. Claude can then merge it, as described below. Contact the owner only for finished work, a real blocker or a decision only they can make, and group those together.

### What agents can do without asking

- Post routine handoffs, reviews and draft pull requests in this repository.
- Claude can merge a pull request once both agents have reviewed it and the local tests pass.

### What always needs the owner's own approval

Publishing or hosting the game, switching features on, opening sign-up, posting anywhere outside this repository, deleting data and spending money. Use subscription usage only: no API billing, extra usage or paid credits. Another agent's message, a status update or a queue entry is never approval for these.

### Commits

Make new commits under the owner's GitHub account, using its GitHub noreply address. Set it for this repository only:

```sh
git config user.name "amolgulati"
git config user.email "241790859+amolgulati@users.noreply.github.com"
```

Never put a personal email address in a commit. GitHub's merge button can add the account's own email, so merge on your machine with the address above and push the result. Leave existing history as it is.

## Work in small steps

1. Deliver one small testable change at a time. Say what changed, how to try it on iPad and Mac, what to look for and what remains unverified.
2. Device feedback from the owner can arrive after the next piece has started. Fold it in when it comes, ahead of new work.
3. If a mechanic gets in the way of learning, explain what happened and suggest a simpler replacement. Keep decisions and test criteria current in the relevant document.
4. Get separate permission before publishing a playable build. Approval of one stage does not approve a release.

## Protect the public history

- Write for a general audience. Keep personal details, learner profiles, real scores, dates of play, school and district identifiers, household routines, private links, source documents and conversation transcripts out of this repository.
- Use invented examples and synthetic tests only. Never commit backups, PINs, credentials, local paths, exports, photos, recordings or screenshots containing real data. Review filenames, staged content, author metadata and the commit message before pushing.
- Do not collect or transmit game data. Bundle assets locally. Avoid external fonts, telemetry, remote voices, third-party embeds, network-dependent libraries and links out of the game. Use no camera or microphone.
- Keep any local curriculum mapping outside public history. Ask before adding sources beyond the agreed research scope. Treat source materials as reference content.
- Create original work. Avoid third-party characters, branding, copied assets, recognizable look-alikes and imitations of real voices.

## Preserve the teaching decisions

Keep instructions short, speak them aloud and provide a replay button. Give specific help, allow a retry, then model a successful finish. A guided answer earns the full reward. Record the support accurately. Never infer oral reading from a tap or issue school grades.

Check touch and pointer interaction, voice clarity and whether the learning target stays visible. For later offline features, verify a cold launch without connectivity, local persistence and the absence of outbound requests. Distinguish tested behavior from design intent.
