# YAZHI.md — illakiya

Status: current · Owner: Jai Prakash · Verified: 2027-01-02 against `main`
Scope: The Tamil keyboard and writer: Rust core, Android IME, web writer and PM0100 typewriter — research and write anything in Tamil. This file is the identity and entry point; details are fragmented under `.yazhi/dev/` and linked from there.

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
| Contributors | Pulavars, agents and community contributors | Small focused PRs under `.yazhi/dev/pr-contract.md` |
| Shared workflow | [`yazhi-skills`](https://github.com/yazhi-lem/yazhi-skills) maintainers | Portable skills; link, never copy |
| Consumers / producers | web, Android and typewriter users (end-user product); shared `yazhi-skills` | Contract merge order via `org-cross-repo-change` |

## Contribution

Chain: `AGENTS.md` → `YAZHI.md` → [`.yazhi/README.md`](./.yazhi/README.md) → `.yazhi/dev/`. Do not restate the rules here; follow the fragment that owns the question:

- [`.yazhi/dev/pr-contract.md`](./.yazhi/dev/pr-contract.md) — clean focused PR contract (shared pattern)
- [`.yazhi/dev/skills.md`](./.yazhi/dev/skills.md) — shared `yazhi-skills` workflow (shared pattern)
- [`.yazhi/dev/rules.md`](./.yazhi/dev/rules.md) — repo-specific hard rules
- [`.yazhi/dev/gate.md`](./.yazhi/dev/gate.md) — exact commands and proof
- [`.yazhi/dev/map.md`](./.yazhi/dev/map.md) — repo map, read order and cross-repo contracts
- [`.yazhi/dev/languages.md`](./.yazhi/dev/languages.md) — language policy: C, Rust, Blood (optional) (shared pattern)
- [`.yazhi/dev/autonomy.md`](./.yazhi/dev/autonomy.md) — atomic autonomous growth rules (shared pattern)

Repo-specific rules and commands live in [`.yazhi/dev/rules.md`](./.yazhi/dev/rules.md) and [`.yazhi/dev/gate.md`](./.yazhi/dev/gate.md).

## Final goals

1. Ship one release-ready Tamil keyboard and writer across web and Android, with the Rust core owning PM0100 layout, dictionary and language rules.
2. Keep privacy as the default: the offline writer works without a network and nothing typed leaves the phone.
3. Deliver native-reviewed Tamil copy, accessible UI and store-ready Android plus live `illakiya.yazhi.dev`.

## `.yazhi`

Entry map: [`.yazhi/README.md`](./.yazhi/README.md) · layout standard: [`.yazhi/dev/standard.md`](./.yazhi/dev/standard.md).

## Rules for this file

- `Status` / `Verified` lines are the freshness contract; update them on every PR that changes an invariant, a store, or a gate.
- Vision, ownership and final goals are owned by the federal lead; changes need their review.
- No secrets, prompts, corpus text, or personal data.
