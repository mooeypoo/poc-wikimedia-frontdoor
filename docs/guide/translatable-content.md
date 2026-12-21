# Translatable content guide

Some content pages are short, change often, and are worth translating in full.
Maintaining those by hand — one Markdown file per locale — decays predictably:
editing one English sentence means editing every locale copy, or letting the
translations quietly go stale. This guide covers the third content pathway, which
removes that choice by authoring the source language once and generating the rest.

It is one of three pathways into [content/](../../content/), and choosing between
them is a real decision:

| Pathway | Use for | Covered in |
| :---- | :---- | :---- |
| Hand-authored per locale | Long-form pages; anything where a translator needs whole-page context | [content-authoring-guide.md](../content-authoring-guide.md) |
| Imported from a wiki | Content that already lives on-wiki and is translated there | [content-import-guide.md](../content-import-guide.md) |
| **Message-driven** | Short pages that change often and are worth translating fully | this guide |

A page belongs to exactly one pathway. The tooling enforces that: each generator
refuses to overwrite a file it cannot prove it owns.

## The model

The source language is authored once, with translatable segments marked inline.
A command extracts them into a banana message catalogue for translators, and
expands returned translations into one file per locale.

```
content-i18n/<path>.md            source language, authored once
        │  npm run generate-content-i18n
        ▼
i18n/content/en.json              extracted; generated, never hand-edited
i18n/content/qqq.json             translator documentation; hand-edited
i18n/content/<locale>.json        translations return here; translator-owned
        ▼
content/<locale>/<path>.md        generated, marked i18nGenerated: true
```

Authors mark text with a key and the text itself:

```md
## ::[projects-heading](Wikimedia projects)

::[projects-intro]
Discover available content.
::

::define[read-more-on](Read more on {{BIDI:$1}} site)

::navigation-card{url="/explorer" title="::[liftwing-title](Lift Wing API)" supporting-text="::[read-more-on 1='mediawiki.org']"}
::
```

A marker with text **defines** a message and renders it in place; `::define`
defines without rendering; a marker without text **references** a message
defined elsewhere. Keys are **global** — one key is one message across every
page — and the same key may be written more than once only with identical text.
The complete syntax is in
[packages/banana-content/docs/syntax.md](../../packages/banana-content/docs/syntax.md),
and the writer-facing version in
[writing-guide.md](../../packages/banana-content/docs/writing-guide.md).

**Translator documentation is hand-edited.** `qqq.json` is not generated: when a
key has no entry the command adds one with the placeholder `"Content page
message"` and lists it, and `npm run check:content-i18n` — run in CI — fails until
every placeholder has been replaced.

**Which locales get generated** is the intersection of three things: a
`i18n/content/<locale>.json` exists, the locale is one of the portal's supported
languages ([config/contentLocales.mjs](../../config/contentLocales.mjs), read from
[config/languages.ts](../../config/languages.ts)), and the page meets the
completeness threshold. Catalogues outside the supported list are still read, so
fallback chains keep working.

## Where the boundary sits

The mechanism lives in [packages/banana-content/](../../packages/banana-content/)
as `@wikimedia/banana-content`; frontdoor drives it through
[banana-content.config.json](../../banana-content.config.json).

Nothing in the package is specific to frontdoor, Nuxt, or even Markdown. It never
renders and never parses the host format — it substitutes text, and asks a format
adapter only two questions: *where does this file's metadata live*, and *at this
position, which characters are dangerous?* Everything else is format-blind, which
is why it works on file types it has never heard of.

Language policy stays firmly on frontdoor's side. The library never asks which
languages exist. Frontdoor tells it two things, both read from
[config/languages.ts](../../config/languages.ts): which locales it may generate
([config/contentLocales.mjs](../../config/contentLocales.mjs)), and what fallback
chain to walk for each
([config/contentLocaleFallbacks.mjs](../../config/contentLocaleFallbacks.mjs)).
That means `LANGUAGE_OVERRIDES` governs generated content exactly as it governs
the interface: one language policy, not two.

**The containment rule:** nothing under `packages/banana-content/` imports
anything outside it. Hold new work to that — it is what makes extraction into a
standalone repository a `git mv` rather than a refactor.

## Use directly versus treat as reference

**Use directly.** These are production-shaped and worth carrying forward as-is:

- The short marker syntax (`::[key](Text)`, `::[key]` … `::`, `::define`,
  `::[/key]`) and the definition/reference model, with global keys and
  identical-duplicate merging.
- The escaping model: the stored message is the unescaped logical string, and the
  generator escapes per output context on the way out. This is a correctness
  requirement, not a nicety — a translated string is arbitrary text, and a
  translator's stray double quote would otherwise terminate an attribute and break
  the page.
- banana owning the message format while this layer only transports `1='…'`,
  `2='…'` as positional arguments. `{{BIDI:$1}}`, `{{FORMATNUM:$1}}` and `{{PLURAL:}}` belong
  in the message, where a translator can see them.
- Ownership as the union of a manifest and an in-file marker, and the refusal to
  overwrite anything unowned.
- Deriving locales from catalogue files, narrowed by the host's own supported-
  language list rather than a second list.
- Hand-edited `qqq.json` with generator-added placeholders, and `--check` as the
  CI guardrail for drift and documentation.
- The completeness threshold: below it, emit nothing and let content fallback
  serve a clean single-language page, rather than a page that is mostly source
  language with a few translated fragments — which for a right-to-left locale is
  also directionally mixed.

**Treat as reference.** Scaffolding, not product:

- [content-i18n/experiments/](../../content-i18n/experiments/) and the pages it
  generates. The demo page deliberately extends its source with a prose, list and
  table section so that every syntax context is exercised by something real.
- The `he` and `es` catalogues are hand-written fixtures, and the remaining
  locales are pseudo-localized stubs from
  [generate-content-stub-translations.mjs](../../scripts/generate-content-stub-translations.mjs).
  None are reviewed translations. Delete a locale's stub when a real translation
  arrives.
- The format adapter interface has two implementations (`markdown` and a
  deliberately trivial `plainText`). Two is enough to prove the boundary is real
  but not enough to know it is right; expect to adjust it when a third format
  appears.

## Taking this to production

Three things gate a production rollout, in order of how much they matter.

**1. A TranslateWiki message group for `i18n/content/`.** Until translators can
reach these catalogues, the feature's entire value proposition is unrealized —
you have a mechanism for distributing translations and no translations. Nothing
else on this list matters more. The catalogues already follow banana/TWN
conventions (`qqq` documentation, `@metadata`), so this is integration work rather
than redesign.

**2. Stale-translation detection.** Changing the source text under a stable key
leaves every translation of that key silently stale, and there is no mechanism to
notice. MediaWiki solves this with fuzzy flags; we have nothing. The sketched
approach is to store a hash of the source text per key and report translations
whose source hash has moved — cheap, and it turns a silent problem into a
reviewable one. Not designed, let alone built.

**3. A key-rename policy.** Keys are global, so moving or renaming a source *file*
no longer touches any key. Renaming a *key* still orphans its translations and its
`qqq` entry. Orphans are reported and never deleted, so nothing is lost — but
nothing is carried over either. Until there is a rename map, treat renaming a key
as a translation-losing operation.

Two smaller decisions worth making explicitly rather than inheriting:

- **Standalone command or build step.** Decided for this repository: it stays a
  standalone command, for translation-only changes too. The production repository
  may reconsider. Today it is a deliberate command with
  committed output, matching every other generator here. Unlike them it makes no
  network calls, so its output is a pure function of committed inputs and a
  `prebuild` hook would be defensible. It was left standalone because committed
  output works with `nuxt dev` with no extra wiring, and because the first reviews
  of a new syntax are exactly when a human should read the generated Markdown. The
  cost of changing your mind is one line; the cost is diff volume across locales.
- **Whether to extract the library.** If a second consumer appears, extraction is
  a directory move. If not, leaving it in-tree costs nothing. The decision is
  driven by consumers, not by tidiness. It is deliberately not on npm: the package
  layout is there to make it easy to move. Publishing is an option if it proves
  useful.

If the production system consumes the package, it needs only a dependency and a
config file; see
[packages/banana-content/README.md](../../packages/banana-content/README.md) for
configuration, and reuse the marker syntax unchanged so existing source files and
translations carry over. The porting checklist below lists exactly what to move.

## Operating it

The full cycle, step by step, is in
[the workflow guide](../../packages/banana-content/docs/workflow.md). In short:

```bash
npm run generate-content-i18n                  # extract + generate
npm run check:content-i18n                     # what CI runs; writes nothing
npm run generate-content-i18n -- --extract-only
npm run test:banana-content                    # the package's test suite
```

Output is deterministic — keys sorted, no timestamps — so an unchanged input
regenerates byte-identically and a real diff always means a real change. Review
the diff and commit the source file, the catalogues, the generated pages and
`.banana-content-manifest.json` together.

Structural problems are **errors** and nothing at all is written: one key with two
different texts, a reference to nothing, a component inside a message, a table
broken by an unescaped pipe, output that would clobber a file the tool does not
own. Softer problems are **warnings** and the run continues: a translation or
`qqq` entry for a key that no longer exists, a locale skipped for falling under
the threshold.

**CI** (`.github/workflows/ci.yml`, `test` job) runs `npm run
check:content-i18n`, which fails when `en.json`, a generated page or the
manifest no longer matches the English source, or when any message has no real
`qqq` note. All problems are listed in one run.

**Translation-only changes need a regenerate too.** A changed
`i18n/content/<locale>.json` changes the generated pages, so the check fails until
someone runs the command. Here that is done by hand; production should settle who
or what does it before automated translatewiki.net imports are turned on.

**Never hand-edit a file carrying `i18nGenerated: true`** — the next run deletes
and rewrites it. Its `sourceFile` frontmatter names the file to edit instead.

## Porting to the production service

This repository is a prototype. Everything needed to rebuild the feature in the
production frontdoor service is in this guide and the files it names; the pull
request that introduced the short syntax collects the same material in one place.

**Follow
[the workflow guide](../../packages/banana-content/docs/workflow.md)** for the
steps themselves: setup, the CI job, converting existing pages, and the cycle from
writing to merge. It is written for any repository. This section covers only what is
specific to frontdoor.

**What to move.**

| Move as-is | What it is |
| :---- | :---- |
| `packages/banana-content/` | The whole library: `src/`, `test/`, `docs/`, schema, README, CHANGELOG. Self-contained — it imports nothing outside its directory. |
| `banana-content.config.json` | Frontdoor's configuration of it. |
| `config/contentLocales.mjs`, `config/contentLocaleFallbacks.mjs` | The two answers frontdoor gives the library, both read from `config/languages.ts`. |
| `npm` scripts `generate-content-i18n`, `check:content-i18n`, `test:banana-content` | `package.json` |
| The `check:content-i18n` CI step | `.github/workflows/ci.yml`, after the tests |

| Do not move | Why |
| :---- | :---- |
| `content-i18n/experiments/`, `content/*/experiments/` | Demo page, not product content. |
| `i18n/content/*.json` except real translations | `he`/`es` are hand-written fixtures; the rest are pseudo-localized stubs. |
| `scripts/generate-content-stub-translations.mjs` | Demo scaffolding. |

**The content team's requirements, and where each is met.** Each is tested in
`packages/banana-content/test/` — the ticket's own examples verbatim, in
`shorthand.test.js`.

| Requirement | Implementation | Docs |
| :---- | :---- | :---- |
| Single-line `::[key](Text)` | `src/core/markers.js` (`readShortMarker`, `parseInlineParts`) | syntax.md → Single line |
| Multiline `::[key]` … `::` | `src/core/source.js` | syntax.md → Multiline |
| Several messages in one paragraph | (falls out of the block form) | syntax.md → Multiline |
| Reusable message with a parameter (`::define`, `::[key 1='x']`) | `src/core/source.js` | syntax.md → `::define`, References, Parameters |
| Multiline message with parameter values | `src/core/source.js` (`::[/key]` look-ahead) | syntax.md → the named closer |
| Content `en.json`/`qqq.json` separate from interface messages | `i18n/content/` | ADR §7 |
| Duplicate keys: same text merged, different text an error | `src/core/catalog.js` | syntax.md → Duplicates |
| qqq hand-edited; placeholders added and listed | `src/node/run.js` (`planCatalogs`), `src/node/cli.js` | configuration.md → `messages` |
| Syntax correctness | parse errors (`markers.js`, `source.js`), message content rules (`src/core/messageText.js`) | syntax.md → What a message may contain |
| CI fails on English changes not reflected in `en.json` | `src/node/run.js` (`findStale`) + CI step | configuration.md → `--check` |
| Generate only supported locales | `locales.include` (`src/node/config.js`, `run.js`) | configuration.md → `locales` |

**Decisions made along the way**, recorded with rationale in
[ADR §14](../adr-translatable-prose-content.md#14-amendment-short-syntax-global-keys-hand-edited-qqq-locale-allowlist):
global keys with the prefix applied only in catalogue files; `::[/key]` only for
multiline messages with parameter values; no MDC components inside messages;
banana-checker not used for qqq coverage (a placeholder would satisfy it).

## Known gaps

- No TranslateWiki group, no stale-translation detection, and no key-rename map —
  see above; these are the production blockers.
- banana-i18n cannot parse a message that uses a `{{…}}` magic word **and**
  contains a lone `{` or `}`. The run reports it against the key; the message has
  to be reworded.
- Ownership discovery parses every file under the output root, not just the ones
  this tool wrote. Negligible at current scale, wrong order of growth at large
  scale. The manifest half alone is O(generated files); the fix is to narrow the
  scan rather than drop it.
- Translated headings produce translated anchors, so deep links differ per locale.
  Pre-existing for imported content; unchanged here.
- Nothing has been verified in a browser. The right-to-left rendering of the
  Hebrew page in particular deserves a look.

## Further reading

- [adr-translatable-prose-content.md](../adr-translatable-prose-content.md) — every
  decision above with its rationale, the rejected alternatives, and why the
  language catalog is deliberately not an input to generation.
- [packages/banana-content/README.md](../../packages/banana-content/README.md) —
  configuration, and the marker syntax and format adapter references.
- [packages/banana-content/docs/writing-guide.md](../../packages/banana-content/docs/writing-guide.md) —
  the syntax for content writers: what to type, what to escape, what errors mean.
- [packages/banana-content/CHANGELOG.md](../../packages/banana-content/CHANGELOG.md) —
  what changed in the short-syntax change set, with a migration guide.
- [content-authoring-guide.md](../content-authoring-guide.md) Part 5 — the
  authoring workflow for content maintainers.
- [language-and-internationalization.md](language-and-internationalization.md) —
  how this sits beside the two existing i18n systems.
