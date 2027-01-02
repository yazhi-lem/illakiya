# Rules — illakiya

Status: current · Verified: 2027-01-02 against `main`
Scope: hard rules specific to this tree. Shared PR and skill workflow live in [`pr-contract.md`](./pr-contract.md) and [`skills.md`](./skills.md).

- **Keyboard is offline-first.** Nothing typed leaves the phone; the Android keyboard build must not request `INTERNET` permission (project launch gate).
- **Rust core owns language logic.** `core-rust/` owns the PM0100 layout, dictionary and transliteration core; Android, web and typewriter consume it — do not duplicate the rules in Kotlin or TypeScript.
- **Tamil is native text, processed by grapheme cluster.** Never letter-space Tamil, including in shared styles (`CONTRIBUTING.md`).
- **User-visible Tamil copy is a draft until native review.** No caste content.
- **One change per PR.** Name any platform you could not verify (web, Rust, Android) in the PR body (`CONTRIBUTING.md`).
- **Local-first and sovereign by default.** The web writer works offline; any AI provider call is BYOK/Indian-services-first and must degrade honestly when no provider is configured.
