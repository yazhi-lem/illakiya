# Contributing to Illakiya

Clone the repository and create a branch from `main`. Use a short name such as `fix/dictionary-lookup` or `docs/android-setup`. Run the commands below from the repository root.

## Web

Use Node.js 22 and npm. Install the locked dependencies, run the unit tests, and build the web app:

```bash
cd web
npm ci
npm test
npm run build
```

Run `npm run dev` from `web/` to preview the app locally.

## Rust core

Install the stable Rust toolchain with rustfmt and Clippy. From the repository root, run:

```bash
cd core-rust
cargo fmt --all -- --check
cargo clippy --all-targets -- -D warnings
cargo test --all-targets
cargo check --release
```

## Android

Read the [Android settings guide](docs/ANDROID_SETTINGS_GUIDE.md) for the keyboard and settings structure. The [scripts directory](scripts/) contains [`scripts/build-apk.sh`](scripts/build-apk.sh) for the APK and [`scripts/generate-bindings.sh`](scripts/generate-bindings.sh) for the UniFFI Kotlin bindings.


Before building the APK with [`scripts/build-apk.sh`](scripts/build-apk.sh), which also uses [`scripts/generate-bindings.sh`](scripts/generate-bindings.sh), install these prerequisites:


- A JDK for `./gradlew`.
- The Android SDK, including the platform and build-tools, with `ANDROID_HOME` or `ANDROID_SDK_ROOT` set.
- The Android NDK r25+ (as stated in the [`scripts/build-apk.sh`](scripts/build-apk.sh) header).
- The Rust toolchain with the Android targets: `rustup target add aarch64-linux-android armv7-linux-androideabi x86_64-linux-android i686-linux-androideabi`. The script adds them if needed.
- Optional: `adb` and a device or emulator for installing the APK.


The `core-rust` tests (`cargo test --all-targets`) only need the stable Rust toolchain; they do not need the Android SDK or NDK.

## Tamil text

Write Tamil UI copy in Tamil. Process text by grapheme cluster so a base letter and its marks stay together. Avoid letter spacing for Tamil, including in styles shared with Latin text.

## Pull requests

Keep each PR to one change. Link the issue, list the tests and lint checks you ran, and call out any platform you could not verify.
