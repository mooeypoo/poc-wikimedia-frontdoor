# Changelog

The package is unversioned (`0.0.0`) while it has a single consumer; entries are
grouped by change set rather than release. Treat every entry as potentially
breaking until `1.0.0`.

## Short syntax, global keys, hand-edited qqq, locale allowlist, CI check

Implements the content team's requested authoring syntax and checks. Every
change below has tests under `test/`; the content team's syntax examples are
covered verbatim in `test/shorthand.test.js`.

### Added

- **Short syntax** (on by default; `marker.shorthand: false` turns it off):
  - `::[key](Text)` — single-line message, rendered in place; parameter values
    in the brackets: `::[key 1='x'](Text $1)`.
  - `::[key]` … `::` — multiline message, rendered in place, stored verbatim (no
    escaping inside).
  - `::[key 1='x']` … `::[/key]` — multiline message with parameter values. The
    named closer is required only here; see [docs/syntax.md](docs/syntax.md)
    for why.
  - `::define[key](Text)` and `::define[key]` … `::` — definitions that render
    nothing.
  - References: `::[key]` within a line or attribute; `::[key 1='x']` anywhere.
  - `\::[` writes a literal `::[`.
- **Identical duplicate definitions are allowed.** The same key with the same
  text may be written any number of times and is stored once; the same key with
  different text is an error: *"Duplicate message keys found: KEY in FILE and
  KEY in FILE. Ensure that each unique message has a unique key."*
- **`messages.documentation`** — `catalog` (default) or `inline`. In `catalog`
  mode `qqq.json` is hand-edited; the generator only adds missing keys with
  **`messages.documentationPlaceholder`** (default `"Content page message"`) and
  prints *"N missing qqq messages found. Edit these messages in qqq.json
  according to the style guide: …"*.
- **`locales.include`** — an allowlist of locales to generate: an array, a path
  to a JSON file, or a module. Applied at output time, so excluded catalogues
  still serve fallback chains.
- **`--check` detects drift.** It now fails when `en.json`, a generated file or
  the manifest differs from what a run would write, and (in `catalog` mode) when
  any key is missing from `qqq.json` or still has the placeholder. All problems
  are reported in one pass.
- **Message content validation**, on source definitions and on translations:
  no nested markers, no MDC block or inline components, no MDC attribute syntax.
  Bold, italics, links, inline code and banana magic words remain allowed.
- A banana-i18n parse failure (a lone `{`/`}` in a message that uses `{{…}}`) is
  reported as an error naming the key and locale, instead of crashing the run.

### Changed

- **Keys are global.** A key is no longer namespaced by its source file's path:
  `::[intro]…` in any file is the key `intro`. Moving or renaming a source file
  no longer orphans its translations.
- **`keys.prefix` is added in the catalogue files and never written by
  authors.** Writing it (`::[content-intro]`) is an error. `""` means no prefix.
- **`keys.pattern` checks the key as written**, without the prefix. Default
  `^[a-z0-9-]+$` (was `^content-[a-z0-9-]+$`).
- **Parameters are `1='…'`, `2='…'`** (was `p1`, `p2`), matching `$1`, `$2`.
  `p1` is rejected with a pointer to the new spelling.
- **Multiline message bodies are stored verbatim** — the long-form
  `::message{#key}` … `::` block included. Previously `\[`, `\|`, `\\` and quote
  escapes inside a block were unescaped; now Markdown's own escapes survive.
- **Nothing is written until everything has been computed.** Previously
  `en.json` and `qqq.json` were written before rendering, so an error found while
  rendering could leave updated catalogues behind.
- `serializeCatalog( entries, metadata, indent )` takes the `@metadata` object
  rather than a note string, so a hand-edited `qqq.json` keeps its metadata.
- `renderSource` accepts `shorthand` and `locale`; `buildCatalog` accepts
  `{ documentation, markerName, shorthand }`.

### Removed

- **`keys.namespace`** and per-file key namespacing. A config still setting it is
  rejected with an explanation.
- The rule that definitions in a `source.definitionsOnly` file must use
  fully-qualified (prefixed) keys — with global keys it no longer means anything.
- Exports `keyPrefixForPath`, `resolveKey`, `isQualified` (replaced by
  `catalogKey` and `writtenKeyProblem`).

### Fixed

- The output leak check no longer reports a deliberately escaped marker
  (`\:message[`, `\::[`) as an unexpanded one.

### Migrating a project

1. **Config:** remove `keys.namespace` if set. Change `keys.pattern` to describe
   keys as written, without the prefix (`^[a-z0-9-]+$`). Add
   `"documentation": "catalog"` (or `"inline"` to keep `qqq` attributes) under
   `messages`, and `locales.include` if you want an allowlist.
2. **Keys:** every key was `prefix + path + id`; it is now `prefix + id`. To keep
   existing translations valid, write each key as its old catalogue key minus
   the prefix — e.g. `#title` in `experiments/open-data.md` (catalogue key
   `content-experiments-open-data-title`) becomes `experiments-open-data-title`.
   Cross-file references (`#content-shared-x`) drop the prefix: `shared-x`.
   Alternatively, choose shorter keys and rename them in every catalogue.
3. **Parameters:** `p1='…'` → `1='…'`.
4. **qqq (catalog mode):** remove `qqq` attributes from source files —
   `qqq.json` already holds every note, generated by the previous version.
   Replace its `@metadata` note, which still says it is generated.
5. **Syntax (optional):** convert to the short form. `:message[Text]{#k}` →
   `::[k](Text)`; `:message{#k}` → `::[k]`; `::message{#k}` … `::` →
   `::[k]` … `::`; a `:::messages` block → `::define[k](Text)` lines (each
   absorbs one following blank line, as the block did). Escape any unbalanced
   `(`/`)` in single-line text.
6. Run the generator, then `--check`. With keys preserved as in step 2, `en.json`
   and every generated file should be byte-identical to before — a good
   end-to-end check that nothing changed meaning.
