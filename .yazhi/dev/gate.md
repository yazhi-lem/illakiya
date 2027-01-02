# Gate — illakiya

Status: current · Verified: 2027-01-02 against `main`

Run `./check.sh` from the repo root for the unified local gate (same interface across Yazhi repos: `--quick`, `--only id,id`, `--skip id,id`, `--list-gates`, `--help`; logs in `.check/logs/`). Raw commands below.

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
