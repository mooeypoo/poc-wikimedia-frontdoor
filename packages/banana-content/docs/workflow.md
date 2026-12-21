# Workflow: from writing to merge, and setting it up in a repository

This guide covers the whole cycle: what to run after writing, what must be true
before a pull request merges, what CI should run, and how to set all of it up in
another repository.

- **Writing or translating a page?** Read [the cycle](#the-cycle).
- **Adding this to a repository?** Read [setting it up](#setting-it-up-in-another-repository),
  then [CI](#ci).
- **Converting existing pages?** Read [migrating](#migrating-existing-pages).

For the syntax itself, see the [writing guide](writing-guide.md).

The paths and script names below are the ones the setup section creates. Yours
may differ if your config does.

## The cycle

```
1. write      content-i18n/<path>.md            by hand
2. generate   npm run generate-content-i18n
                → i18n/content/en.json          generated
                → i18n/content/qqq.json         placeholders added for new keys
                → content/<locale>/<path>.md    generated
3. document   i18n/content/qqq.json             by hand: replace placeholders
4. check      npm run check:content-i18n        must pass
5. commit     everything above, together
6. CI         runs the same check; merge when green
7. translate  i18n/content/<locale>.json        by translators
              then generate, check and commit again
```

### Who owns which file

| File | Edited by | The command |
| :---- | :---- | :---- |
| `content-i18n/**/*.md` | Writers | Only reads it |
| `i18n/content/en.json` | Nobody | Rewrites it |
| `i18n/content/qqq.json` | Writers | Only adds placeholders for new keys |
| `i18n/content/<locale>.json` | Translators | Only reads it |
| `content/<locale>/…` with `i18nGenerated: true` | Nobody | Deletes and rewrites it |
| `.banana-content-manifest.json` | Nobody | Rewrites it |

Commit all of them. The generated files are part of the repository, so reviewers
see exactly what will be published.

### Before you open a pull request

1. **Generate.** Run this whenever you finish editing anything in
   `content-i18n/`:

   ```bash
   npm run generate-content-i18n
   ```

   If it reports an error, nothing was written. Fix the source and run it again.
   The [writing guide](writing-guide.md) explains each error.

2. **Write the translator notes.** For each new message the command prints:

   ```
   2 missing qqq messages found. Edit these messages in qqq.json according to the style guide:
     - content-data-guide-intro
     - content-data-guide-title
   ```

   In `i18n/content/qqq.json`, replace each `"Content page message"` with a note
   that says what the text is, where it appears, and what must not be translated.
   You do not need to generate again after editing only `qqq.json`.

3. **Check.** This is the same check CI runs. It writes nothing:

   ```bash
   npm run check:content-i18n
   ```

   ```
   ✓ no errors; generated files are up to date
   ```

4. **Review the diff and commit it all:**

   ```bash
   git add content-i18n i18n/content content .banana-content-manifest.json
   ```

### When translations arrive

A new or changed `i18n/content/<locale>.json` also changes the generated pages.
**A pull request containing only translations therefore fails the check until
someone generates:**

```bash
npm run generate-content-i18n
npm run check:content-i18n
```

Commit the regenerated pages with the translations. If translations arrive as
automated pull requests (from translatewiki.net, for example), decide how this
step happens before turning them on. Either a maintainer runs it on the import
branch, or the import job runs it before it opens the pull request.

Generating is a separate command that a person runs, not part of the site build.
That keeps the generated pages in the diff, where they can be reviewed. It makes
no network requests, so a repository that prefers to generate during its build or
import job can do so.

**Changed English text does not mark translations as outdated.** If you reword a
message but keep its key, the old translations stay on the page, and neither the
command nor the check warns you. If the meaning changed, use a new key.

### Merge conflicts in generated files

Do not merge generated files by hand. Resolve conflicts in `content-i18n/`,
`qqq.json` and the translations, accept either side for the rest, then generate
and commit the result.

## CI

Run two things on every pull request:

| Step | What it catches | Needed when |
| :---- | :---- | :---- |
| `npm run check:content-i18n` | Content that was not generated, documented or written correctly | Always |
| `npm run test:banana-content` | A broken change to the library itself | The library's source is in your repository |

As a GitHub Actions workflow:

```yaml
name: Content i18n

on:
  pull_request:
  push:
    branches: [main]

permissions:
  contents: read

jobs:
  content-i18n:
    runs-on: ubuntu-latest
    timeout-minutes: 10
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with:
          node-version: 22
          cache: npm
      - run: npm ci
      # The library's own tests. Remove if you install it as a dependency.
      - run: npm run test:banana-content
      # Fails if content was not regenerated, or a message has no real qqq note.
      - run: npm run check:content-i18n
```

In any other CI system, run the last three commands on Node 22. The check exits
with `1` on failure, makes no network requests and needs no secrets.

**Make the job a required status check** on your main branch. Otherwise it
reports problems but does not stop a merge.

Do not run `generate-content-i18n` in CI as a substitute for the check. It
succeeds on out-of-date files, because it fixes them in a checkout that is then
thrown away.

If your site has a build step, keep it in CI too. The check compares files; it
does not prove that your framework can render them.

### What a failure means

Every problem is listed in one run.

| Message | Cause | Fix |
| :---- | :---- | :---- |
| `out of date — re-run the generator and commit the result` | A source or translation changed without generating, or a generated file was edited by hand | Generate and commit |
| `generated file whose source or locale is gone` | A source file or catalogue was removed or renamed | Generate and commit the deletion |
| `has no documentation` | A new message, not generated yet | Generate, then write its note |
| `still has the placeholder documentation` | The note was never written | Replace it in `qqq.json` |
| `Duplicate message keys found` | One key has two different texts | Give one of them a new key |
| `already exists and is not owned by this tool` | A handwritten page is where a generated one should go | See [migrating](#migrating-existing-pages) |

### Confirm that CI works

Once the job is set up, try each of these on a throwaway branch. Each must fail:

1. Change a word in `content-i18n/` and do not generate.
2. Add a message, generate, and leave its placeholder in `qqq.json`.
3. Edit a generated page by hand.

Undo them, and the check must pass.

## Setting it up in another repository

You need Node 22 or later. The steps do not depend on Nuxt: any site that reads
content files from per-locale paths will work.

**1. Copy the library.** It is deliberately not published to npm. Copy the whole
`packages/banana-content/` directory. It imports nothing from outside itself.

**2. Register it** in the root `package.json`:

```json
{
  "workspaces": ["packages/*"],
  "scripts": {
    "generate-content-i18n": "node packages/banana-content/src/node/cli.js",
    "check:content-i18n": "node packages/banana-content/src/node/cli.js --check",
    "test:banana-content": "npm test --workspace @wikimedia/banana-content"
  }
}
```

**3. Install** its one peer dependency, and commit the lockfile:

```bash
npm install --save-dev banana-i18n@^2.4.0
```

**4. Configure it** in `banana-content.config.json` at the repository root:

```json
{
  "$schema": "./packages/banana-content/banana-content.schema.json",
  "format": "markdown",
  "source": {
    "dir": "content-i18n",
    "include": ["**/*.md"],
    "definitionsOnly": ["_shared/**"]
  },
  "messages": {
    "dir": "i18n/content",
    "sourceLocale": "en",
    "documentation": "catalog"
  },
  "output": { "dir": "content", "path": "%locale%/%path%" },
  "locales": { "include": ["en", "fr", "he"], "minTranslatedPercent": 0 },
  "keys": { "prefix": "content-" }
}
```

Decide these before writing content. Every option is described in
[configuration.md](configuration.md).

| Option | Decide |
| :---- | :---- |
| `output.path` | Where your framework expects a locale's files |
| `messages.dir` | A directory separate from your interface messages |
| `keys.prefix` | Changing it later renames every key in every catalogue |
| `locales.include` | The languages your site supports. This can be a list, a JSON file, or a module that reads the list your site already has |
| `locales.fallback` | A module or map, if your languages fall back to anything other than the source language |
| `locales.minTranslatedPercent` | How complete a translation must be before it gets a page. `0` publishes partly translated pages with English gaps |

If a module you point to imports a TypeScript file, use Node 22.18 or later. That
is the first 22.x release that can load TypeScript without a flag.

**5. Keep other tools away from generated files.** Exclude `i18n/content/en.json`
and the generated pages from formatters such as Prettier. The check compares
exact contents, so reformatting, or converting line endings to CRLF, counts as
out of date.

**6. Test the setup:**

```bash
npm run test:banana-content
```

Then write one small page and take it through [the cycle](#the-cycle).

**7. Add [the CI job](#ci)** and confirm that it fails when it should.

**8. Tell people.** Link the [writing guide](writing-guide.md) and this page from
your contributor documentation.

## Migrating existing pages

Convert one page per pull request, so that each diff stays reviewable.

**1. Create the source file.** Copy the English page to `content-i18n/`, without
the locale directory: `content/en/guide/data.md` becomes
`content-i18n/guide/data.md`. Leave the original where it is for now.

**2. Mark the text** using the [writing guide](writing-guide.md). Mark everything
a reader sees, including text in component attributes. Leave URLs, component
names and frontmatter unmarked. Frontmatter is copied to every locale as it is.

**3. Save the existing translations.** The command cannot extract text from
translated pages. Copy each translated string into
`i18n/content/<locale>.json` under its full key, including the prefix:

```json
{
  "@metadata": {},
  "content-data-guide-title": "מדריך נתונים"
}
```

**4. Delete the handwritten pages**, in every locale you generate. Until you do,
the command refuses to run, so that it can never overwrite handwritten work:

```
✗ en/guide/data.md: already exists and is not owned by this tool — refusing to overwrite it
```

**5. Generate, and compare the English page with the original:**

```bash
npm run generate-content-i18n
git diff content/en/guide/data.md
```

The only expected difference is two added frontmatter lines:

```diff
+i18nGenerated: true
+sourceFile: content-i18n/guide/data.md
```

Anything else means some text changed during marking.

**6. Finish the cycle:** write the `qqq` notes, check, and commit.

If you already use an older version of this library, follow the migration steps in
the [changelog](../CHANGELOG.md) instead.

## Checklists

**Every content pull request**

- [ ] `npm run generate-content-i18n` was run after the last edit
- [ ] Every new message has a real note in `qqq.json`
- [ ] `npm run check:content-i18n` passes
- [ ] Source, catalogues, generated pages and manifest are committed together

**A new repository**

- [ ] Library copied, registered as a workspace, and its tests pass
- [ ] Config reviewed, including the key prefix and the language list
- [ ] Formatters skip generated files
- [ ] CI runs the library tests and the check, and the job is required
- [ ] CI was seen to fail on a missed generate, a placeholder and a hand edit
- [ ] It is decided who generates when translations arrive
- [ ] Contributor documentation links to this guide and the writing guide
