# Marker syntax

The complete reference for what you write in a source file. For a shorter,
task-oriented version aimed at content writers, see
[writing-guide.md](writing-guide.md).

There are two syntaxes, and they produce **identical** catalogues and output:

- The **short syntax** — `::[key](Text)` — is the default authoring syntax. It
  is on unless `marker.shorthand` is `false`.
- The **long syntax** — `:message[Text]{#key}` — is always available. Its name
  is configurable (`marker.name`); it is shown here as `message`.

A file may use both. Translators never see the difference: they receive the same
`en.json` either way.

---

## The short syntax at a glance

| You want to… | Write | Renders |
| :---- | :---- | :---- |
| Define a message where it appears | `::[key](Text)` | `Text` |
| Define one with parameter values, where it appears | `::[key 1='x'](Text $1)` | `Text x` |
| Define a multi-line message where it appears | `::[key]` … `::` | the lines between |
| Define a multi-line message with parameter values | `::[key 1='x']` … `::[/key]` | the lines between, with `$1` = `x` |
| Define without rendering (for reuse) | `::define[key](Text)` | nothing |
| Define a multi-line message without rendering | `::define[key]` … `::` | nothing |
| Use a message defined elsewhere | `::[key]` within a line | its text |
| Use one with parameter values | `::[key 1='x']` anywhere | its text, with `$1` = `x` |

### Single line

```md
## ::[projects-heading](Wikimedia projects)
```

The key goes in the brackets; the text goes in the parentheses, which must touch
the closing `]`. This renders `## Wikimedia projects`, and `en.json` gets
`"content-projects-heading": "Wikimedia projects"` (with the default prefix —
see [Keys](#keys)).

It works anywhere text can go: headings, paragraphs, list items, table cells,
and inside quoted attribute values:

```md
::navigation-card{url="/explorer" title="::[liftwing-title](Lift Wing API)"}
```

### Multiline

```md
::[projects-intro]
Discover available content.

A second paragraph, with a [link](https://example.org).
::
```

A line containing **only** `::[key]` opens a multiline message, and the next line
containing **only** `::` closes it. The message is every line in between, trimmed,
stored **exactly as written** — no escaping applies inside (see
[Escaping](#escaping)).

Two messages with no blank line between them render as one Markdown paragraph:

```md
::[projects-intro]
Discover available content.
::
::[read-more]
Read more.
::
```

renders

```md
Discover available content.
Read more.
```

Use this only for sentences that stand on their own. Translators cannot move text
from one message into another, so never split a sentence across messages. Also
note that the line break renders as a space, which is wrong for languages written
without spaces between sentences (Chinese, Japanese, Thai) — prefer one message
when the sentences belong together.

The opener must start at the beginning of a line, so a multiline message cannot
sit inside a list item or a blockquote. Mark each list item separately; that is
also what translators should receive.

### Multiline with parameter values: the named closer

```md
::[intro 1='Wikidata']
First paragraph mentioning {{BIDI:$1}}.

Second paragraph.
::[/intro]
```

A multiline message whose opener carries parameter values closes with
`::[/key]` — the same key, after a slash — instead of `::`.

**Why only here.** `::[key 1='x']` alone on a line is also the ordinary way to
*use* a message with values (see [References](#references)). The parser tells
the two apart by looking ahead for `::[/key]`: if it follows, this is a
multiline message; if not, it is a reference. That look-ahead is only safe
because `::[/key]` can mean nothing else. A plain `::` could not serve: it is
also MDC's component closer, so looking ahead for one might claim the `::` that
closes a surrounding card. A plain `::[key]` never needs to look ahead — alone on
a line, it is always an opener — so it keeps the short `::` closer.

Mistakes are caught, never silently misread:

| Mistake | Result |
| :---- | :---- |
| A parameterised opener closed with `::` | Read as a reference. If the key is not defined anywhere, the "undefined key" error adds: *close that message with a line containing only `::[/key]`* |
| `::[/key]` closing a message without parameters | Error: plain multiline messages close with `::` |
| `::[/other]` with a different key, or no opener | Error: the closer has no opener |

### Definitions that render nothing: `::define`

```md
::define[read-more-on](Read more on {{BIDI:$1}} site)

::define[long-intro]
A multi-paragraph message, defined here and used elsewhere.

With parameters: $1.
::
```

`::define` declares a message without rendering it. It must be alone on its line,
and it is removed from the output together with **one** following blank line, so
removing it never leaves a doubled gap.

A `::define` never renders, so it cannot carry parameter values — put them on the
reference that uses it. That also makes a multiline `::define` the second way to
render a long message with values: define it once, then reference it with
`::[key 1='x']`.

### References

A reference uses a message defined elsewhere — earlier or later in the same
file, or in another file:

```md
See ::[read-more]                                within a line
supporting-text="::[read-more-on 1='Meta-Wiki']"  in an attribute, with a value
::[read-more-on 1='mediawiki.org']               alone on a line, with a value
```

| Reference | Allowed |
| :---- | :---- |
| `::[key]` inside a line or attribute | Yes |
| `::[key 1='x']` anywhere, including alone on a line | Yes |
| `::[key]` **alone on its own line** | **No** — that is a multiline opener |

To reuse a whole paragraph without parameter values, write it out again with the
same key and text: identical duplicates are allowed and stored once (see
[Duplicates](#duplicates)).

`(text)` belongs to a marker only when it touches the `]`. A space in between
leaves the parenthesis to the surrounding prose: `::[k] (see below)` is a
reference followed by `(see below)`.

---

## The long syntax

The original syntax. Fully supported, including parameters:

| Form | Example |
| :---- | :---- |
| Inline definition, renders in place | `:message[Access open data]{#title}` |
| With parameter values | `:message[Read more on $1]{#read-more-on 1='Wikidata'}` |
| Reference | `:message{#title}`, `:message{#read-more-on 1='Meta-Wiki'}` |
| Multiline definition, renders in place | `::message{#intro 1='x'}` … `::` |
| Definitions-only block | `:::messages` … `:::` |

The long form's recognition rule: a marker is **only** the marker name preceded
by a colon and followed *immediately* by `[` or `{`. Anything else — such as an
MDC heading id after a space, `## :message[Title]{#t} {#anchor}` — is not
ours, and passes through untouched.

### `:::messages`

```md
:::messages
:message[Introduction to open data]{#card-title}
::[card-description](Access publicly-available data.)
:::
```

A region that renders nothing, holding **single-line** definitions of either
syntax. It is removed from the output with one following blank line. A
`::define` line or a multiline message inside it is an error: `::define` is
already definitions-only, and a multiline definition goes in a multiline
`::define[key]` … `::` on its own. Parameter values inside it are an error, as
for `::define`.

The block's name is configured separately (`marker.definitionsBlock`) because
deriving it would mean pluralising `message` — English morphology the library
has no business performing.

---

## Keys

A key is what a message is called in the catalogue files. Write it as lowercase
letters, digits and hyphens (`keys.pattern`, default `^[a-z0-9-]+$`).

**Keys are global.** `read-more` means the same message on every page, whatever
file it is written in. There is no per-file namespacing, so moving or renaming a
source file does not change any key, and translations survive it.

**The prefix is added in the catalogue files, never written.** With the default
`keys.prefix` of `content-`, an author writes `read-more` and `en.json`, `qqq.json`
and every translation store `content-read-more`. An empty prefix stores keys
exactly as written. Writing the prefix yourself (`::[content-read-more]…`) is an
error, because it would be stored twice.

The pattern checks the key **as written**, so changing or removing the prefix
never requires changing the pattern.

### Duplicates

Because keys are global, the same key may appear more than once:

- **Same key, same text** — fine. The message is stored once. This is the
  intended way to repeat a short string such as "Read more": writing it out where
  it appears keeps the source readable, and translators still translate it once.
- **Same key, different text** — an error:

  > Duplicate message keys found: read-more in a.md:3 and read-more in b.md:9.
  > Ensure that each unique message has a unique key.

Texts are compared after escapes are removed, so `XML \| SQL` in a table cell and
`XML | SQL` elsewhere are the same text.

### Files that render nothing

A file or directory matched by `source.definitionsOnly` (default: anything whose
name starts with `_`) emits no output. It is a conventional home for messages
shared across pages, typically written as `::define` lines. Its keys are global
like any other.

---

## Parameters

banana owns the message format; this library only transports parameter
*values*. Write them as `1='…'`, `2='…'` — the number matches `$1`, `$2` in the
message — numbered from 1 without gaps. Either quote style works.

```md
::define[read-more-on](Read more on {{BIDI:$1}})

supporting-text="::[read-more-on 1='Meta-Wiki']"
supporting-text="::[read-more-on 1='Wikidata']"
```

The old `p1='…'` spelling is rejected with a pointer to `1='…'`.

Values are passed to banana **verbatim**. Anything that needs doing to a value
belongs in the message, where a translator can see it:

| Need | Write in the message |
| :---- | :---- |
| Isolate a value whose text direction may differ | `{{BIDI:$1}}` |
| Localise digits in a numeric value | `{{FORMATNUM:$1}}` |
| Vary wording by count | `{{PLURAL:$1|…}}` |

`{{BIDI:$1}}` matters more than it looks. A Latin-script name dropped into a
Hebrew or Arabic sentence will scramble the surrounding text without it, and it
costs nothing in the source language. Wrap any name, title, or label you
substitute.

> **banana limitation:** once a message contains `{{…}}`, banana parses it fully,
> and a single `{` or `}` anywhere else in that message — even inside inline
> code — makes banana fail. The run reports it as an error naming the key. Reword
> the message, or drop the magic word.

### What the library does not author, but translators may write

Because banana owns the format, a translated string can legally contain the
whole magic-word set — including forms that make no sense in static content, or
that emit HTML into a document that isn't HTML. These are **warned about, never
rewritten**:

- `{{GENDER:…}}` resolves against a specific user; static content has none.
- `{{WIKILINK:…}}`, `{{EXTLINK:…}}`, `{{HTMLELEMENT:…}}` emit raw `<a>`/HTML, and
  `WIKILINK` builds a wiki-relative URL.

---

## What a message may contain

A message is what a translator edits, so it holds prose only:

| Allowed | Not allowed (an error) |
| :---- | :---- |
| Plain text, paragraphs | Another message marker — messages do not nest |
| **Bold**, _italics_, `inline code` | MDC block components (`::card`, `:::grid`) |
| Links, `[text](url)` | MDC inline components (`:icon{…}`, `:badge[…]`) |
| banana magic words, `{{BIDI:$1}}` | MDC attribute syntax (`[text]{.class}`, `**b**{…}`) |

Component structure — URLs, props, nesting — belongs in the page around the
message, where authors control it, not in a string a translator could break.
Put the component **around** the message instead:

```md
::callout{type="notice"}
::[callout-body]
Paragraph one, with a [link](https://example.org).
::
::
```

The message takes its own lines first, so the outer `::` stays the callout's
closer.

These checks run on **translations too**: a translated message containing a
component fails the run exactly as a source one does. Code is exempt — component
syntax inside inline code or a fenced block is literal text.

---

## Escaping

One rule governs every case:

> The stored message is the **unescaped logical string**. Escaping belongs to the
> surrounding syntax — the source file on the way in, the generated file on the
> way out. The generator escapes per output context and never stores an escape.

### Writing source files

| Where | Escape | Why |
| :---- | :---- | :---- |
| `::[key](…)` | An **unbalanced** `(` or `)` → `\(` `\)` | The parentheses delimit the text |
| `:message[…]{#key}` | An **unbalanced** `[` or `]` → `\[` `\]` | The brackets delimit the text |
| Any single-line message in a table cell | `\|` | Markdown's own table rule |
| A literal marker in prose | `\::[` · `\::define[` · `\:message[` | Otherwise it is read as a marker |
| A quote inside a parameter (or `qqq`) value using that quote | `\'` or `\"`, or use the other quote style | The value is quote-delimited |
| **Inside a multiline message** | **Nothing** | It ends only at its closing line |

Balanced pairs never need escaping: `::[k](See [Foo](https://en.wikipedia.org/wiki/Foo_(bar)))`
is fine as written. Only the delimiter pair in use is counted — square brackets
are free inside `(…)`, and parentheses are free inside `[…]`.

Quotes and apostrophes in the **text** never need escaping, even inside an
attribute: `title="::[k](A project's "best" tools)"` works, because the text is
delimited by parentheses, not quotes. Nest a parameterised reference inside an
attribute with the other quote style: `title="::[k 1='x']"`.

### Generating output

The generator escapes each substituted value for the context it lands in, as
declared by the format adapter. For `markdown`:

| Context | Escaped |
| :---- | :---- |
| Quoted attribute value | The delimiter → `&quot;` / `&#39;` |
| Table row | `\|` |
| Anything else | Nothing |

This is a correctness requirement, not a nicety: a translated string is
arbitrary text, and a translator's stray double quote would otherwise terminate
an attribute and break the page.

One consequence: **Markdown inside an attribute renders as plain text.** A
message containing a link is fine in prose and inert in `title="…"`. The run
warns when a message used in attribute position contains Markdown syntax.

---

## The leak check

No marker may survive into the output. Every unescaped marker in a source file
either parses or is an error, and every message — source or translated — is
checked for markers before it is used. As a last line of defence, the rendered
output is scanned too; text you deliberately escaped (`\::[`) is exempt, and
reaches the output as written.

---

## Turning the short syntax off

`marker.shorthand: false` makes `::[` ordinary text, leaving only the long
syntax. Do this only if the host format already uses `::[` or `::define[` for
something else.
