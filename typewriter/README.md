# Illakiya typewriter

The PM0100 keyboard drawn with [Rune](https://github.com/anomalyco/rune),
composing Tamil through `core-rust`.

Tap a key to type it. Swipe up on a vowel, or press ⇧ first, for its long
(நெடில்) form. Dictionary words appear above the keys; tap one to complete
the word. A physical keyboard follows the same layout; Shift gives நெடில்.

```bash
cd typewriter
cargo run                 # desktop window
cargo test                # headless interaction tests
cargo run -- --snap out.png --scene typed   # headless screenshot
./web/build.sh && python3 -m http.server -d dist
```

The web build needs the `wasm32-unknown-unknown` target and `wasm-bindgen-cli`
at the version in `Cargo.lock`. Without WebGPU, Rune draws on the CPU.

Noto Sans Tamil is bundled under the SIL Open Font License
(`fonts/LICENSE-NotoSansTamil.txt`).
