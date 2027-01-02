# AGENTS.md — illakiya

Status: current · Owner: Illakiya federal lead (Linear) · Verified: 2027-01-02 against `main`

Scope: the agent and developer harness for changing `illakiya`. Read this before the first edit of a session. The links below own current detail; this file is the map and the gate.

## Read order

1. [`YAZHI.md`](./YAZHI.md) — identity: vision, mission, ownership, contribution, final goals.
2. [`.yazhi/README.md`](./.yazhi/README.md) — repo-specific agent map; `.yazhi/STRUCTURE.md` is the layout standard.
3. [`CONTRIBUTING.md`](./CONTRIBUTING.md) — web, Rust core and Android commands; PR expectations.
4. [`README.md`](./README.md) — product, live URL, architecture.
5. [`docs/README.md`](./docs/README.md) — current docs index, rules for new docs.
6. [`docs/ANDROID_SETTINGS_GUIDE.md`](./docs/ANDROID_SETTINGS_GUIDE.md) — keyboard and settings structure.
7. [`docs/SPEC_NATIVE_V2.md`](./docs/SPEC_NATIVE_V2.md) and [`docs/BRIDGE.md`](./docs/BRIDGE.md) — native scope and Kotlin ↔ Rust bridge.
8. [`skills/README.md`](./skills/README.md) — repo-local skills pointer.

## Hard rules

1. **Keyboard is offline-first.** Nothing typed leaves the phone; the Android keyboard build must not request `INTERNET` permission (project launch gate).
2. **Rust core owns language logic.** `core-rust/` owns the PM0100 layout, dictionary and transliteration core; Android, web and typewriter consume it — do not duplicate the rules in Kotlin or TypeScript.
3. **Tamil is native text, processed by grapheme cluster.** Never letter-space Tamil, including in shared styles (`CONTRIBUTING.md`).
4. **User-visible Tamil copy is a draft until native review.** No caste content.
5. **One change per PR.** Name any platform you could not verify (web, Rust, Android) in the PR body (`CONTRIBUTING.md`).
6. **Local-first and sovereign by default.** The web writer works offline; any AI provider call is BYOK/Indian-services-first and must degrade honestly when no provider is configured.

## Repo map

| Path | Owns |
|---|---|
| `core-rust/` | Rust core: layout, transliteration, dictionary, sandhi |
| `web/` | React web writer and Cloudflare Pages function |
| `android/` | Android IME app and UniFFI Kotlin bindings |
| `typewriter/` | PM0100 keyboard renderer (Rust/GPU) |
| `data/`, `pm0100-keymap.json` | Dictionary data and keyboard layout keymap |
| `scripts/` | APK build and binding generation scripts |
| `docs/` | Specs, architecture plans, deployment, research |
| `skills/` | Repo-local skills directory |

## Development loop

1. **Orient** with `yazhi-code-orient`: read `CONTRIBUTING.md`, the owning module, and its tests.
2. **Frame** with `yazhi-code-frame`: one outcome, out-of-scope, main risk.
3. **Implement in slices** with `yazhi-code-implement`; keep the touched platform buildable.
4. **Test** with `yazhi-code-test`: run the platform gate below and add a regression case.
5. **Document** the owning doc when a layout, bridge contract, or command changes.
6. **Hand off** with `yazhi-code-handoff` and `org-impactful-change`.

## Gate

```bash
# Web (Node.js 22 and npm), from web/
cd web && npm ci && npm test && npm run build

# Rust core, from core-rust/
cd core-rust
cargo fmt --all -- --check
cargo clippy --all-targets -- -D warnings
cargo test --all-targets
cargo check --release

# Android (after JDK, Android SDK/NDK r25+, Rust Android targets; see CONTRIBUTING.md)
scripts/build-apk.sh
```

State which platform gates you ran in the PR body. If Android could not be built locally, say so under **Gaps** rather than calling the change done.

## Shared skills — leverage `yazhi-skills`

The portable workflow lives in the [`yazhi-skills`](https://github.com/yazhi-lem/yazhi-skills) collection. Install it once (`claude plugin marketplace add yazhi-lem/yazhi-skills`, then `claude plugin install yazhi-skills@yazhi-skills`) or run `./install.sh` from a clone. Do not copy shared skill text into this repo — cite the skill by name.

| Step | Skill |
|---|---|
| Orient (read-only) | `yazhi-code-orient` |
| Frame one outcome | `yazhi-code-frame` |
| Design across a boundary | `yazhi-code-design`, `code-architect` |
| Implement in slices | `yazhi-code-implement`, `yazhi-code-standards` |
| Test and prove | `yazhi-code-test` |
| Branch, commit, PR | `yazhi-git`, `yazhi-git-commit`, `yazhi-git-pr`, `yazhi-code-handoff` |
| PR scope and evidence | `org-healthy-code`, `org-impactful-change` |
| Cross-repo contract | `org-cross-repo-change` |
| Review | `yazhi-review`, `reviewer-matrix`, `yazhi-pr-comment` |
| Tamil text and UI | `tamil-review`, `language-native-review`, `tamil-content-writing`, `tamil-localization` |
| Security-sensitive diff | `secure-code-review`, `pr-loophole-review`, `llm-security-review` |

Repo-local skills, when present, add rules specific to this tree. Shared skills own the portable workflow. If this file conflicts with the repository tree, trust the tree, fix this file in a small PR, and note it.

## Clean focused PR contract (mandatory)

1. **One outcome per PR.** One issue or behaviour, one short-lived branch, one worktree from `origin/main`. Never commit on `main` or push directly to a protected branch. Do not commit another agent's dirty tree; stage only files this change owns.
2. **Keep it reviewable.** Typical PR ≤300 changed lines; split at ~400. Never mix a refactor, feature, docs rewrite, and contract change. If the outcome sentence needs "and", split the PR.
3. **Link the source of truth.** Open or cite the issue, ADR, or plan. If none exists, open the PR as draft until the intent is written.
4. **Evidence, not adjectives.** The PR body must fill: What / Why / Test plan (exact command, where it ran, result) / Evidence / Contract impact (or "none") / Status (`done`, `draft`, or `plan only`) / Gaps. "Tests pass" without a command is not evidence.
5. **Cross-repo contract?** Name the consumer repo and merge order: consumer tolerance first, producer next, cleanup last (`org-cross-repo-change`).
6. **Human gates remain.** Request the named owner for auth, secrets, CI, migrations, or a large diff. A second human reviews within 48 hours; a green check on an older SHA is not a gate. Merge only when the reviewed head SHA is unchanged, every **BLOCK** is closed, and evidence is in the body. Then remove the worktree and delete the branch.
7. **Aram and language gates.** No foreign cloud or API call on the default path; no secrets or personal data. Tamil is native text in Noto Sans Tamil with no letter-spacing; every user-visible Tamil string is a draft until native review. Child-facing, legal, or data-moving changes name their counsel/security gate in the PR.
