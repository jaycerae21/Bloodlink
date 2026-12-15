# Typography & Font Licensing (`BloodLink`)

BloodLink self-hosts all web fonts locally via `next/font/local` from `app/fonts/` with zero runtime or build-time requests to external font CDNs.

## Active Font Pairing (SIL OFL 1.1)

Because **Magi Sans (DIN Studio)** is a commercial licensed typeface and no licensed files were supplied in `design/fonts/`, BloodLink uses a genuine open-source **SIL Open Font License v1.1** pairing with matching modernist geometric display + Swiss neo-grotesque clarity:

| Role | Token | Family | Weights | File | License |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Display, headings, stat numerals, section labels, primary buttons | `--font-display` | **Outfit** | `100`–`900` (Variable) | `app/fonts/outfit-variable.woff2` | SIL OFL 1.1 (The Outfit Project Authors) |
| Body copy, forms, dense tables, badges, blood-type labels | `--font-sans` | **Inter** | `100`–`900` (Variable, `opsz 14–32`) | `app/fonts/inter-variable.woff2` | SIL OFL 1.1 (The Inter Project Authors) |
| Monospace IDs, dates, phone numbers, code | `--font-mono` | **JetBrains Mono** | `100`–`800` (Variable) | `app/fonts/jetbrains-mono-variable.woff2` | SIL OFL 1.1 (JetBrains s.r.o.) |

## Subset & Glyph Coverage Notes

All three `.woff2` files were subsetted with `fonttools` (`pyftsubset`) to:
- Basic Latin (`U+0020–007E`), Latin-1 Supplement (`U+00A0–00FF`, including `Ñ`/`ñ`, `×`, `·`), Latin Extended-A (`U+0100–017F`)
- Typographic punctuation (`U+2010–2027`: `–`, `—`, `‘`, `’`, `“`, `”`, `•`, `…`), Euro (`U+20AC`), Peso (`₱` `U+20B1`), Arrows (`U+2190–2193`: `→`), Minus (`−` `U+2212`), Division slash (`U+2215`)
- OpenType features preserved: `kern`, `liga`, `calt`, `ccmp`, `locl`, `case`, `cpsp`, `tnum`, `pnum`, `zero`
- **Glyph note:** **Inter** covers 100% of checked glyphs including `₱` (`U+20B1`) and all strings in `app/barangays.ts`, `app/hospitals.ts`, and `app/donation-sites.ts`. **Outfit** and **JetBrains Mono** omit `₱` (`U+20B1`), which falls back cleanly to **Inter** (`var(--font-sans)`) in the `--font-display` stack.

## Switching to Commercial Magi Sans Later

If the project owner purchases a commercial web license for **Magi Sans (DIN Studio)**:
- **License Holder:** `[PLACEHOLDER: Owner / Organization Name]`
- **License Reference / Invoice:** `[PLACEHOLDER: DIN Studio License ID]`

1. Convert the licensed Magi Sans `.otf`/`.ttf` weights to `.woff2` in `app/fonts/`.
2. Update the `src` array of `displayFont` (and optionally `sansFont`) in `app/layout.tsx`.
3. All components automatically inherit the change through `--font-display` and `--font-sans` in `app/globals.css`.
