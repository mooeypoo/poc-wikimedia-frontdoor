# Configuration

## Where the config lives

Resolved in this order, first hit wins:

1. `--config <path>` on the command line
2. `banana-content.config.mjs`
3. `banana-content.config.js`
4. `banana-content.config.json`
5. `bananaContent` in `package.json`

**JSON is the recommended default.** It is what a content maintainer can edit
without touching JavaScript, and it gets editor autocomplete and inline
validation for free from the published schema:

```json
{
  "$schema": "./node_modules/@wikimedia/banana-content/banana-content.schema.json",
  "format": "markdown"
}
```

The JavaScript form exists for configs that want inline functions or types:

```js
import { defineConfig, markdown } from '@wikimedia/banana-content'

export default defineConfig( {
	format: markdown(),
	output: { path: ( source, locale ) => `${ locale }/${ source.name }.md` }
} )
```

### Functions in a JSON config

Every option that accepts a function also accepts a **module specifier** — a
path to a module whose default export is that function. This is what keeps JSON
fully expressive:

```json
{
  "format": "./tools/my-format.mjs",
  "locales": { "fallback": "./config/localeFallbacks.mjs" },
  "output": { "path": "./tools/outputPath.mjs" }
}
```

Paths are resolved relative to the config file. Anything not starting with `.`
or `/` is treated as a bare module name and imported as such.

Regular expressions are written as plain strings and compiled with no flags.

---

## Options

### `format`

**Type:** `string | FormatAdapter` · **Default:** `"markdown"`

The format adapter. A built-in name (`"markdown"`, `"plainText"`), a module
specifier, or — in a JS config — an adapter object. See
[formats.md](formats.md).

### `source`

| Option | Type | Default | Description |
| :---- | :---- | :---- | :---- |
| `source.dir` | `string` | *required* | Root of the source files, relative to the config file. |
| `source.include` | `string[]` | `["**/*"]` | Globs, relative to `source.dir`. |
| `source.exclude` | `string[]` | `[]` | Globs to skip entirely. |
| `source.definitionsOnly` | `string[]` | `["**/_*", "_*/**"]` | Files that contribute definitions but emit no output — a conventional home for messages shared across pages. Their keys are global like any other. |

### `messages`

| Option | Type | Default | Description |
| :---- | :---- | :---- | :---- |
| `messages.dir` | `string` | *required* | Where message catalogues live. |
| `messages.sourceLocale` | `string` | `"en"` | The language source files are authored in. Its catalogue is **generated**; never hand-edit it. |
| `messages.documentationLocale` | `string` | `"qqq"` | Filename for translator documentation. |
| `messages.documentation` | `"catalog" \| "inline"` | `"catalog"` | Where translator documentation is written. See below. |
| `messages.documentationPlaceholder` | `string` | `"Content page message"` | In `catalog` mode, the value given to a key added to the documentation catalogue. |
| `messages.indent` | `number \| string` | `2` | JSON indentation, for matching an existing house style. |

Every other `<locale>.json` in this directory is **translator-owned** and is only
ever read. The generator will not write one.

#### Translator documentation: `catalog` or `inline`

**`catalog` (default)** — documentation is written by hand in `qqq.json`, and
source files carry no `qqq` attributes (one is an error). The generator only ever
**adds** to that file:

- A key in `en.json` with no entry in `qqq.json` is added, with
  `documentationPlaceholder` as its value, and the run ends with a list:
  *"N missing qqq messages found. Edit these messages in qqq.json according to
  the style guide: …"*.
- Existing values and the file's `@metadata` are never changed. The file is
  only rewritten when a key is added — and then with keys sorted, like every
  catalogue it writes. A run that adds nothing leaves it byte-for-byte alone.
- A documented key that no source defines any more is warned about and left in
  place — it may be a rename awaiting a fix.
- `--check` **fails** on any key with no entry, or still carrying the
  placeholder. That is the guarantee a page cannot merge undocumented.

Use it when documentation is reviewed separately from the prose, and when
translatewiki.net is in the loop: there, `qqq` is also edited by translators and
exported back, which a generated file would overwrite.

**`inline`** — documentation is written on each definition,
`::[key qqq='Page heading.'](Text)`, and `qqq.json` is **generated** and
overwritten on every run. A definition without `qqq` is a warning. Two identical
definitions of a key must not carry different `qqq`.

#### Optional: the standard banana checker

[banana-checker](https://www.mediawiki.org/wiki/Banana-checker) (npm package
`grunt-banana-checker`, which ships a standalone `banana-checker` command) is the
tool MediaWiki projects run over banana catalogues. It is **not needed** for
`qqq` coverage — in `catalog` mode a placeholder counts as documentation to
banana-checker, so this library's own `--check` is the real guard. It remains
useful as general catalogue hygiene (for example, unused documentation or blank
translations) if you want it:

```bash
npm install --save-dev grunt-banana-checker
npx banana-checker i18n/content
```

Expect to tune its options for your catalogues; review its defaults before
adding it to CI.

### `output`

| Option | Type | Default | Description |
| :---- | :---- | :---- | :---- |
| `output.dir` | `string` | *required* | Root the generated files are written under. |
| `output.path` | `string \| function` | `"%locale%/%path%"` | Template, or a function receiving `(source, locale)`. |
| `output.overrides` | `object` | `{}` | Per-source-file template overrides, keyed by path relative to `source.dir`. |

**Path tokens:**

| Token | Means | For `experiments/open-data.md` |
| :---- | :---- | :---- |
| `%locale%` | Locale code | `he` |
| `%path%` | Source-relative path, extension included | `experiments/open-data.md` |
| `%dir%` | Directory portion, no trailing slash | `experiments` |
| `%name%` | Basename without extension | `open-data` |
| `%ext%` | Extension, with the dot | `.md` |

```json
"path": "%locale%/%path%"          → content/he/experiments/open-data.md
"path": "%locale%_%name%%ext%"     → content/he_open-data.md
"path": "%dir%/%name%.%locale%%ext%" → content/experiments/open-data.he.md
```

Overrides take the same tokens:

```json
"overrides": { "experiments/open-data.md": "%locale%/special/open-data.md" }
```

### `locales`

> **The library never enumerates languages.** It reads every catalogue present in
> `messages.dir`; adding `fr.json` makes French available, and deleting it removes
> the French output on the next run. What a project *can* do is narrow which of
> those locales get output, with `locales.include` — a filter over what is on
> disk, never a list of what exists.

| Option | Type | Default | Description |
| :---- | :---- | :---- | :---- |
| `locales.include` | `string[] \| string` | unset | Allowlist of locales to generate. An array, a path to a JSON file holding one, or a module whose default export is one. Unset generates every catalogue found. |
| `locales.fallback` | `object \| function` | `[locale, sourceLocale]` | Per-locale chain walked when a key is missing from that locale's catalogue. A map, or a function/module returning a chain. |
| `locales.minTranslatedPercent` | `number` | `0` | Below this share of a file's keys, that locale is skipped for that file and nothing is written. |

The source locale is always emitted, never filtered by `locales.include`, and
never subject to the threshold.

**On the allowlist.** A locale is generated only if its catalogue exists, **and**
it is listed (when a list is given), **and** the file meets the threshold. Use it
to stop a catalogue for a language your site does not serve — arriving early from
a translation platform, say — from producing pages your router has no route for.

Catalogues for locales left out are **still read**, because a locale that gets no
pages may still sit in another locale's fallback chain: excluding Spanish must not
send a Catalan reader straight to English. The run lists what it left out.

Prefer feeding the list from wherever your project already keeps its supported
languages, so the two cannot drift:

```json
"locales": { "include": "./config/contentLocales.mjs" }
```

```js
// config/contentLocales.mjs
import { SUPPORTED_LANGUAGES } from './languages.ts'
export default SUPPORTED_LANGUAGES.map( ( language ) => language.code )
```

A JSON file works the same way — `"include": "./config/content-locales.json"` —
for a list maintained by something that is not JavaScript.

**On the threshold.** banana falls back per message, so a 20%-translated file
renders 80% source language — and for a right-to-left locale, mixed direction as
well. Emitting nothing is usually better: whatever content fallback your host
already has then serves a clean single-language file. Set it to `0` to emit
everything regardless.

**On fallback chains.** The default is a two-step chain to the source locale. If
your project has a real fallback graph — Catalan through Spanish before English,
say — supply it, because a Catalan reader is better served by Spanish than by
English:

```json
"locales": { "fallback": "./config/localeFallbacks.mjs" }
```

```js
// config/localeFallbacks.mjs
import { CATALOG } from './languages.generated.ts'
export default ( locale ) =>
	CATALOG.find( ( l ) => l.code === locale )?.fallbackChain ?? [ locale, 'en' ]
```

### `keys`

| Option | Type | Default | Description |
| :---- | :---- | :---- | :---- |
| `keys.prefix` | `string` | `"content-"` | Added to every key in the catalogue files. `""` for none. |
| `keys.pattern` | `string` | `"^[a-z0-9-]+$"` | Every key, **as written**, must match. |

Keys are **global**: a key means the same message in every source file. There is
no per-file namespacing, so renaming or moving a source file changes no key.

The prefix namespaces the whole catalogue — for instance, to keep content keys
apart from interface keys on a translation platform. Authors never write it:
`::[read-more](…)` is stored as `content-read-more`. A written key that already
starts with the prefix is an error.

Because the pattern checks the key as written, changing or removing the prefix
never requires changing the pattern.

> `keys.namespace` (per-file key namespacing) was removed; a config still setting
> it is rejected with an explanation.

### `marker`

| Option | Type | Default | Description |
| :---- | :---- | :---- | :---- |
| `marker.shorthand` | `boolean` | `true` | Enables the short syntax: `::[key](Text)`, `::[key]` … `::`, `::define[…]`, `::[/key]`. |
| `marker.name` | `string` | `"message"` | The long-form directive name: `:message[…]`, `::message{…}`. |
| `marker.definitionsBlock` | `string` | `"messages"` | The definitions-only fence: `:::messages`. |

Names must match `^[a-z][a-z0-9-]*$`. The short syntax's own words (`define`,
`::`, `::[/key]`) are fixed rather than configurable, so every project using the
short syntax reads the same.

> **Change these only to resolve a collision** — for example, a host format that
> already uses `::[`, or already has a component called `message`. Turning the
> short syntax off, or renaming the long form after adoption, is a breaking
> change to every source file in the project.

### `ownership`

| Option | Type | Default | Description |
| :---- | :---- | :---- | :---- |
| `ownership.manifest` | `string \| false` | `".banana-content-manifest.json"` | Path to the generated-file manifest, relative to the config file. |
| `ownership.marker` | `string \| false` | `"i18nGenerated"` | Metadata field stamped into generated files, when the format has an envelope. |

Generated files are identified by the **union** of the two: anything listed in
the manifest, plus anything carrying the in-file marker. Each covers the other's
failure — a deleted manifest, or a hand-stripped marker — and each run deletes
that union before writing.

Set `ownership.marker` to `false` for formats with no envelope; the manifest
carries it alone. Setting **both** to `false` disables wipe-and-recreate, which
means renamed or removed source files leave orphans behind. Don't.

The wipe also prunes directories it empties, so a locale that loses its last
translation leaves no trace. A directory still holding anything — hand-authored
files living beside generated ones — is left exactly as it was.

> **Known limitation: the marker scan is O(output tree).** Finding marker-bearing
> files means reading and parsing the envelope of *every* file under
> `output.dir`, whatever this tool actually generated. At tens or low hundreds of
> output files that is unmeasurable; on a large content tree it is wasted work
> proportional to the wrong thing.
>
> The manifest half of the union is already O(generated files) and would suffice
> on its own. The scan exists purely as the redundant half. If this becomes a
> problem, the shape of the fix is to narrow it rather than drop it — scan only
> the directories the output templates could possibly reach, or make the second
> half opt-in above some tree size. Not addressed yet; the union is cheap enough
> at current scale and the redundancy is worth more than the microseconds.

The generator refuses to overwrite any file it cannot prove it owns, so a source
file whose output path collides with a hand-authored file is a hard error rather
than a silent deletion.

---

## A complete example

```json
{
  "$schema": "./node_modules/@wikimedia/banana-content/banana-content.schema.json",
  "format": "markdown",
  "source": {
    "dir": "content-i18n",
    "include": [ "**/*.md" ],
    "definitionsOnly": [ "_shared/**" ]
  },
  "messages": {
    "dir": "i18n/content",
    "sourceLocale": "en",
    "documentationLocale": "qqq",
    "documentation": "catalog",
    "documentationPlaceholder": "Content page message"
  },
  "output": {
    "dir": "content",
    "path": "%locale%/%path%"
  },
  "locales": {
    "include": "./config/contentLocales.mjs",
    "fallback": "./config/contentLocaleFallbacks.mjs",
    "minTranslatedPercent": 0
  },
  "keys": { "prefix": "content-", "pattern": "^[a-z0-9-]+$" },
  "marker": { "name": "message", "definitionsBlock": "messages", "shorthand": true }
}
```

---

## Command line

```bash
banana-content                      # extract, then generate
banana-content --extract-only       # write message catalogues only
banana-content --generate-only      # write output files only
banana-content --config path.json   # explicit config
banana-content --check              # validate and compare with disk; write nothing
```

Everything is computed in memory before anything is written. Structural
problems — a key with two different texts, a reference to nothing, a component
inside a message, output that would clobber a file the generator does not own —
are **errors**: the run exits non-zero having written nothing at all. Softer
problems — a translation for a key that no longer exists, a locale skipped for
falling under the threshold — are **warnings**, reported while the run continues.

### `--check`: the CI guardrail

`--check` writes nothing, and exits non-zero when:

- any rule above is broken;
- `en.json`, a generated file, or the manifest differs from what a run would
  write now — an English edit that was never regenerated, a removed source whose
  output is still committed;
- in `catalog` documentation mode, any key is missing from `qqq.json` or still
  has the placeholder.

It reports every such problem in one pass, so one CI run tells a contributor
everything to fix. Run it in CI after the test suite:

```bash
banana-content --check
```

Output is deterministic: keys sorted, no timestamps, so an unchanged input
regenerates byte-identically and a real diff always means a real change.
