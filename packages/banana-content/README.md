# @wikimedia/banana-content

Generate per-locale content files from a single source file, using
[banana-i18n](https://github.com/wikimedia/banana-i18n) messages.

You author the source language **once**, marking the translatable segments
inline. This extracts them into a banana message catalogue for translators, and
expands the translations back into one output file per locale.

```
src/<path>                        source language, authored once
        │  banana-content
        ▼
messages/en.json                  extracted for translators (generated)
messages/qqq.json                 translator documentation (hand-edited)
messages/<locale>.json            translations come back here
        │
        ▼
out/<locale>/<path>               generated, one file per locale
```

It exists because a short, frequently-edited page translated by hand — one file
per locale — decays: editing a single sentence means editing every locale copy,
or letting them go stale. Small, discrete, documented strings are what banana
already handles well; this puts page prose on that footing.

> **Status: experimental (`0.0.0`).** Developed inside
> [wikimedia/frontdoor](https://gitlab.wikimedia.org/repos/wikimedia/frontdoor)
> as a workspace package, with exactly one consumer. It is deliberately
> self-contained so it can be lifted out into its own repository unchanged if a
> second consumer appears. Nothing under this directory imports anything outside
> it. Treat the marker syntax and the config shape as unstable until `1.0.0`.

## What it does not do

Understanding the three things this is *not* responsible for is most of
understanding what it is.

- **It does not render.** Markdown stays Markdown, JSX stays JSX. Turning the
  output into HTML is a later build step's job, and none of this library's
  business.
- **It does not parse the host format.** It performs textual substitution. It
  asks a format adapter only two questions: *where does this file's metadata
  live*, and *at this position, which characters are dangerous?* Everything else
  is format-blind — which is why it works on files it has never heard of.
- **It does not translate, and it never writes a translation.** It writes exactly
  two files into the catalogue directory — the source language and the
  documentation catalogue. Every other file there belongs to translators and is
  only ever read.
- **It does not know what languages exist.** It reads every catalogue file on
  disk. A host project may narrow which of those get output (`locales.include`),
  typically by feeding in its own supported-language list — a filter over what
  is on disk, never a list of what exists. Language policy belongs to the host.

## Install

This is not published to npm, on purpose. It is packaged like a library so that it
is easy to move between repositories, not because it is a released one. To use it
elsewhere, copy this directory in as a workspace: see
[docs/workflow.md](docs/workflow.md#setting-it-up-in-another-repository).

If it proves useful enough to publish, it would install as:

```bash
npm install --save-dev @wikimedia/banana-content banana-i18n
```

`banana-i18n` is a peer dependency, so your project controls its version.

## Quick start

**1. Configure** — `banana-content.config.json` in your project root:

```json
{
  "format": "markdown",
  "source": { "dir": "content-i18n", "include": ["**/*.md"] },
  "messages": { "dir": "i18n/content", "sourceLocale": "en" },
  "output": { "dir": "content", "path": "%locale%/%path%" }
}
```

**2. Author** — `content-i18n/about.md`:

```md
# ::[open-data-title](Access open data)

::[open-data-intro]
Explore public data you can use in research.

No account or API key needed.
::
```

**3. Run:**

```bash
npx banana-content
```

You get `i18n/content/en.json` for translators, a `qqq.json` with a placeholder
for each new key (replace them with real translator notes), and
`content/en/about.md` with the markers expanded. Drop a translated
`i18n/content/fr.json` beside them and re-run to get `content/fr/about.md` too.

## The syntax in one table

| Write | Means |
| :---- | :---- |
| `::[key](Text)` | A message, shown where it is written |
| `::[key]` … `::` | A multi-line message, shown where it is written |
| `::[key 1='x']` … `::[/key]` | A multi-line message with parameter values |
| `::define[key](Text)` | A message defined for reuse; shows nothing |
| `::[key]` in a line · `::[key 1='x']` | Use a message defined elsewhere |

Keys are global — the same key means the same message in every file — and the
same key may be written twice only with the same text. The original long syntax
(`:message[Text]{#key}`) is still supported. See
[docs/writing-guide.md](docs/writing-guide.md) for writers, and
[docs/syntax.md](docs/syntax.md) for the full reference.

## Configuring it

Config lives in `banana-content.config.json` (or `.mjs`/`.js`, or a
`bananaContent` key in `package.json`). Point `$schema` at the bundled schema and
your editor will autocomplete and validate every option:

```json
{
  "$schema": "./node_modules/@wikimedia/banana-content/banana-content.schema.json"
}
```

**JSON is the recommended form**, and it stays fully expressive because every
option that takes a function also takes a **module specifier** — a path to a
module whose default export is that function, resolved relative to the config
file. So you never need JavaScript config just to supply a callback:

```json
{
  "format": "./tools/my-format.mjs",
  "locales": { "fallback": "./config/localeFallbacks.mjs" }
}
```

Three options carry most of the decisions.

### `output.path` — where files land

A template, expanded per locale. Tokens are `%locale%`, `%path%` (source-relative
path with extension), `%dir%`, `%name%` (basename, no extension) and `%ext%`:

```json
"path": "%locale%/%path%"              → content/he/experiments/open-data.md
"path": "%locale%_%name%%ext%"         → content/he_open-data.md
"path": "%dir%/%name%.%locale%%ext%"   → content/experiments/open-data.he.md
```

The default suits framework conventions that route on a locale directory (Nuxt
i18n, Next.js, Astro). Empty segments collapse, so `%dir%` being empty for a file
at the source root does not leave a stray separator. `output.overrides` takes the
same tokens for per-file exceptions, and a module specifier gives full control.

### `locales` — which files get generated

Output locales come from the catalogue files in `messages.dir`: add `fr.json`
and the next run produces French; delete it and the French output is removed.

- `locales.include` — an optional allowlist, as an array, a JSON file, or a
  module (frontdoor feeds in its supported-language list). A locale is generated
  only if its catalogue exists **and** it is listed **and** the threshold below
  is met. Excluded catalogues are still read, for fallback chains.
- `locales.fallback` — the chain walked when a key is missing from a locale's own
  catalogue. Defaults to `[locale, sourceLocale]`. Supply a map or a module if
  your project has a real fallback graph, so a Catalan reader gets Spanish before
  English rather than jumping straight to English.
- `locales.minTranslatedPercent` — below this share of a file's keys, that locale
  is skipped and nothing is written. Worth setting above `0` in production:
  banana falls back per message, so a 20%-translated page renders 80% source
  language, and on a right-to-left locale that is also directionally mixed.
  Emitting nothing lets your framework's own content fallback serve a clean
  single-language page instead. `0` emits everything.

### `messages.documentation` — where translator notes live

`catalog` (default): notes are written by hand in `qqq.json`. The generator only
adds missing keys there, with a placeholder, and `--check` fails until every
placeholder is replaced. `inline`: notes are `qqq='…'` attributes in the source,
and `qqq.json` is generated.

### `ownership` — how files are reclaimed

Each run deletes what it previously wrote before writing again, so a renamed or
removed source file leaves no orphan. Generated files are identified by the
**union** of two records: a manifest listing what was written, and a marker
stamped into each file's metadata. Each covers the other's failure — a deleted
manifest, or a hand-stripped marker.

Set `ownership.marker` to `false` for formats with no metadata slot (plain text),
leaving the manifest to carry it alone. Setting both to `false` disables
reclamation entirely and will accumulate orphans.

The tool refuses to overwrite any file it cannot prove it owns, so generated
output can safely share a directory with hand-authored files.

### Everything else

`source.definitionsOnly` marks files that contribute definitions but emit no
output — shared strings referenced from several pages. `keys.prefix` is added to
every key in the catalogue files (`""` for none), and `keys.pattern` validates
keys as written. `marker.shorthand` turns the short syntax off, and
`marker.name` / `marker.definitionsBlock` rename the long-form directives — do
either only to resolve a collision with your host format: it is a breaking change
to every source file.

[docs/configuration.md](docs/configuration.md) is the exhaustive per-option
reference.

## Commands

```bash
banana-content                    # extract, then generate
banana-content --check            # validate and compare with disk; write nothing
banana-content --extract-only     # catalogues only
banana-content --generate-only    # output files only
banana-content --config <path>    # explicit config
```

Structural problems are **errors** — one key with two different texts, a
reference to nothing, a component inside a message, output that would clobber a
file the tool does not own — and the run exits non-zero having written nothing at
all. Softer problems are **warnings** and the run continues: a translation for a
key that no longer exists, a locale skipped for falling under the threshold.

`--check` is the CI guardrail: it also fails when the committed catalogues or
generated files no longer match the sources (an English edit that was never
regenerated), and when any message lacks real translator documentation.

Output is deterministic: keys sorted, no timestamps, so an unchanged input
regenerates byte-identically and a real diff always means a real change. Commit
the source files, the catalogues, the generated output and the manifest together.

## Formats

| Adapter | Handles |
| :---- | :---- |
| `markdown` | YAML frontmatter, GFM tables, MDC/HTML attribute values |
| `plainText` | No envelope, no escaping contexts |

Custom adapters are a module specifier away — see [docs/formats.md](docs/formats.md).

The real constraint is not "is it Markdown" but: **any line-oriented text format
whose files can carry the marker text literally.** JSON does not qualify, because
the block forms occupy whole lines and JSON has nowhere to put them.

## Known limitations

- **JSON source files are out of scope.** The block forms occupy whole lines and
  JSON has nowhere to put a bare line. See [docs/formats.md](docs/formats.md).
- **Ownership discovery scans the whole output tree.** Finding marker-bearing
  files parses every file under `output.dir`, not just the ones this tool wrote.
  Negligible at current scale, wrong-order at large scale — see
  [docs/configuration.md](docs/configuration.md#ownership).
- **No fuzzy or stale-translation detection.** Changing the source text under a
  stable key leaves every translation of it silently stale.
- **Renaming a key orphans its translations.** Orphans are reported, never
  deleted. (Renaming or moving a source *file* no longer does: keys are global.)
- **banana rejects a lone `{` or `}` in a message that uses `{{…}}`.** The run
  reports it as an error against the key.

## Documentation

- [docs/workflow.md](docs/workflow.md) — the full cycle from writing to merge, what to run in CI, and how to set this up in another repository
- [docs/writing-guide.md](docs/writing-guide.md) — for content writers: what to type, what to escape, what errors mean
- [docs/syntax.md](docs/syntax.md) — the complete marker syntax, keys, parameters, escaping
- [docs/configuration.md](docs/configuration.md) — every config option
- [docs/formats.md](docs/formats.md) — the format adapter interface
- [CHANGELOG.md](CHANGELOG.md) — what changed, with a migration guide

Design rationale is recorded as an ADR in the consuming project, at
`docs/adr-translatable-prose-content.md` in wikimedia/frontdoor. These documents
are reference material — *what* and *how*; the ADR carries the *why*. If this
package is ever extracted, the mechanism sections of that ADR travel with it.

## License

MIT.
