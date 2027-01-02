# YAZHI.md — illakiya

Status: current · Owner: Jai Prakash · Verified: 2027-01-02 against `main`
Scope: The Tamil keyboard and writer: Rust core, Android IME, web writer and PM0100 typewriter — research and write anything in Tamil. This file is the standard identity file; the harness lives in `AGENTS.md`, the detail in `.yazhi/` and `docs/`. This file links, never restates.

## Vision

A Tamil-first writing surface where anyone can research, type, translate and write in Tamil on their own device, with nothing typed leaving the phone.

## Mission

- Keep the Rust core as the single owner of PM0100 layout, dictionary, transliteration and sandhi rules across web, Android and typewriter.
- Make the keyboard and writer work offline by default; any AI provider is BYOK/Indian-services-first and degrades honestly.
- Ship native-reviewed Tamil copy and accessible UI across platforms without letter-spacing or grapheme breakage.

## Ownership

| Role | Who / where | Owns |
|---|---|---|
| Federal lead | Jai Prakash (Illakiya — harness §3; confirm in Linear) | Product outcome, priorities, final goal, scope-change approval |
| Repo owner / reviewer | Illakiya federal lead and platform owners | Harness, CI gates, security-sensitive and contract review |
| Contributors | Pulavars, agents and community contributors | Small focused PRs under `AGENTS.md` |
| Shared workflow | [`yazhi-skills`](https://github.com/yazhi-lem/yazhi-skills) maintainers | Portable skills; link, never copy |
| Consumers / producers | web, Android and typewriter users (end-user product); shared `yazhi-skills` | Contract merge order via `org-cross-repo-change` |

## Contribution

Follow the read order below, then the **Clean focused PR contract** in `AGENTS.md`: one outcome per PR, one branch/worktree from `origin/main`, typical ≤300 changed lines (split at ~400), evidence command + result in the PR body, named-owner review within 48 hours, honest gaps.

Use the shared [`yazhi-skills`](https://github.com/yazhi-lem/yazhi-skills) workflow by name: `yazhi-code-orient`, `yazhi-code-frame`, `yazhi-code-design`, `yazhi-code-implement`, `yazhi-code-test`, `yazhi-code-standards`, `yazhi-git`, `yazhi-git-commit`, `yazhi-git-pr`, `yazhi-code-handoff`, `org-healthy-code`, `org-impactful-change`, `org-cross-repo-change`, `yazhi-review`, `tamil-review`, `secure-code-review`. Link them; do not copy their text into this repo.

Keyboard/offline rule: nothing typed leaves the phone and the Android keyboard must not request `INTERNET`; Rust core owns language logic; process Tamil by grapheme cluster and never letter-space Tamil; name any platform (web, Rust, Android) you could not verify under Gaps.

## Final goals

1. Ship one release-ready Tamil keyboard and writer across web and Android, with the Rust core owning PM0100 layout, dictionary and language rules.
2. Keep privacy as the default: the offline writer works without a network and nothing typed leaves the phone.
3. Deliver native-reviewed Tamil copy, accessible UI and store-ready Android plus live `illakiya.yazhi.dev`.

## Read order

1. [`YAZHI.md`](./YAZHI.md) (this file) — identity, ownership and structure.
2. [`AGENTS.md`](./AGENTS.md) — harness, hard rules, platform gates and clean focused PR contract.
3. [`.yazhi/README.md`](./.yazhi/README.md) — repo-specific agent map.
4. [`.yazhi/STRUCTURE.md`](./.yazhi/STRUCTURE.md) — the `.yazhi/` layout standard.
5. [`docs/README.md`](./docs/README.md) — doc index; product status lives in [`README.md`](./README.md).
6. [`CONTRIBUTING.md`](./CONTRIBUTING.md) — web, Rust core and Android commands.

## Structure (`.yazhi/` layout)

| Path | Owns |
|---|---|
| `YAZHI.md` | This identity file: vision, mission, ownership, contribution, final goals, structure |
| `AGENTS.md` | Harness summary: read order, hard rules, repo map, gate, clean focused PR contract |
| `CLAUDE.md` | One line: `@AGENTS.md` |
| `.pi/skills -> ../.yazhi/skills` | Pi project discovery symlink (committed) |
| `.yazhi/README.md` | This repo's internal agent map and doc table |
| `.yazhi/STRUCTURE.md` | The `.yazhi/` layout standard, skill contract and harness |
| `.yazhi/skills/README.md` | Skill index, reading order and maintenance rules |
| `.yazhi/skills/<name>/SKILL.md` | One repo-specific procedure per directory (when present) |
| `docs/README.md` | Current doc index; retired plans live in `archives/` |
| `README.md` | Product overview, install and quick start |

## Skills

No repo-local `.yazhi/skills/<name>/SKILL.md` procedures exist yet. Use the shared [`yazhi-skills`](https://github.com/yazhi-lem/yazhi-skills) catalogue; add a repo-local skill only when the knowledge is specific to this tree and not already owned by `yazhi-skills` (contract in `.yazhi/STRUCTURE.md` §3).

## Cross-repo

- Consumes: dictionary/transliteration data held in-repo; optional user-configured AI providers only.
- Produced for: Tamil users on web and Android; platform consumers of the Rust core.
- Shared skills: `yazhi-skills` (portable) — link, do not copy.

## Rules for this file

- `Status` / `Verified` lines are the freshness contract; update them on every PR that changes an invariant, a store, or a gate.
- Specific beats generic: name the real module, test, and command.
- No secrets, prompts, corpus text, or personal data. Link details; do not restate `AGENTS.md`.
