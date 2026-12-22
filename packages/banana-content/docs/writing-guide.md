# Writing translatable content

For content writers. You write the English page once, marking each piece of text
a translator should translate. A command turns those marks into message files
for translators, and builds one page per language from what comes back.

This guide covers what to type. [syntax.md](syntax.md) is the complete
reference, and your project's own guide covers its commands and review process.

---

## The one thing to learn: `::[key](Text)`

Every translatable piece of text gets a **key** — a short name, in lowercase
letters, digits and hyphens — and the text itself:

```md
## ::[projects-heading](Wikimedia projects)
```

The page shows `## Wikimedia projects`. Translators see the text under the name
`projects-heading`.

Pick keys that say what the text is (`projects-heading`, `api-intro`,
`dumps-card-title`), and make them unique across the whole site: the same key on
two pages means the **same message**.

## Longer text: put it on its own lines

```md
::[projects-intro]
Discover available content.

A second paragraph, with a [link](https://example.org) and **bold** text.
::
```

Open with `::[key]` alone on a line, close with `::` alone on a line. Everything
in between is the message, exactly as you typed it — **no backslashes needed
anywhere inside**.

Keep two messages in one paragraph by leaving no blank line between them:

```md
::[projects-intro]
Discover available content.
::
::[read-more]
Read more.
::
```

Only do that with sentences that make sense on their own. Never split one
sentence across two messages: translators cannot move words between messages,
and many languages need to.

## Text inside a card or other component

Mark the text inside the attribute, just like anywhere else:

```md
::navigation-card{url="/explorer" title="::[liftwing-title](Lift Wing API)"}
::
```

When a component has a lot of text, its line gets hard to read. Define the text
just above it with `::define`, which shows nothing on the page, and use the key
in the attribute:

```md
::define[intro-card-title](Introduction to Wikimedia open data)
::define[intro-card-description](Access publicly-available, open-licensed data about Wikimedia projects.)

::navigation-card{url="https://meta.wikimedia.org/…" title="::[intro-card-title]" description="::[intro-card-description]"}
::
```

## Text that repeats

**Short text like "Read more":** just write it again, with the same key and the
same text. It is stored once, and translated once.

```md
::[read-more](Read more.)
…
::[read-more](Read more.)
```

If the text differs even slightly, the run stops with *Duplicate message keys
found* — give the different text its own key.

**Text that differs only by a name or number:** write it once with `$1` where the
name goes, then fill in the name each time you use it:

```md
::define[read-more-on](Read more on {{BIDI:$1}} site)

::[read-more-on 1='mediawiki.org']
supporting-text="::[read-more-on 1='Wikidata']"
```

Always wrap names in `{{BIDI:$1}}` like this. It changes nothing in English, and
stops a Latin-script name from scrambling the sentence in Hebrew, Arabic or
Persian.

**A longer message with a name in it:** open with the values, and close with the
key after a slash:

```md
::[intro 1='Wikidata']
This guide explains how to read data from {{BIDI:$1}}.

It assumes no prior knowledge.
::[/intro]
```

This is the only message that closes with `::[/key]` instead of `::`. Why: a
line like `::[intro 1='Wikidata']` on its own is also how you *use* a message
defined elsewhere, and the closing `::[/intro]` is what tells the two apart.

## What you can and can't put in a message

| Fine | Not allowed |
| :---- | :---- |
| Plain text and paragraphs | Cards, callouts, grids or any other component |
| **Bold**, _italics_, `code` | Component attributes like `[text]{.class}` |
| Links | Another message inside this one |
| `{{BIDI:$1}}` and other `{{…}}` words | A single `{` or `}` in a message that uses `{{…}}` |

Translators should only ever see prose. If you need a component, put it
**around** the message:

```md
::callout{type="notice"}
::[callout-body]
The text of the callout.
::
::
```

Lists: give each list item its own message, rather than putting the whole list in
one.

## When you need a backslash

Only for single-line messages, and only in these cases:

| You want | Write |
| :---- | :---- |
| A `(` or `)` that has no partner, in `::[key](…)` | `\(` or `\)` — e.g. `::[k](Step a\) first)` |
| A `\|` inside a table cell | `\|` — e.g. `\| ::[k](XML \| SQL) \|` |
| The characters `::[` shown literally on the page | `\::[` |

Parentheses that open and close — `(like this)`, or a link such as
`[Foo](https://en.wikipedia.org/wiki/Foo_(bar))` — need nothing. Square brackets
and quotes never need anything inside `(…)`.

**Inside a multi-line message, you never need a backslash.**

One spacing rule: keep a space between `)` and anything after it in braces.
`## ::[k](Heading) {#anchor}` keeps a heading anchor working.

## What the errors mean

| Message | Fix |
| :---- | :---- |
| `Duplicate message keys found: KEY in FILE and KEY in FILE` | The same key has two different texts. Rename one, or make the texts identical. |
| `unbalanced ( ) in a message` | A `(` or `)` without a partner in `::[key](…)`. Escape it: `\(` or `\)`. |
| `unterminated ::[key] — close it with a line containing only ::` | A multi-line message is missing its `::`. Also happens if you put `::[key]` alone on a line meaning to *use* a message: write it inside a sentence, or repeat the text instead. |
| `reference to undefined key "KEY"` | No message has that key. Check the spelling. If the line was meant to open a long message with values, close it with `::[/KEY]`. |
| `::[/KEY] only closes a multiline message that has parameter values` | Close plain multi-line messages with `::`. |
| `contains an MDC block component` / `inline component` / `attribute syntax` | Move the component out of the message and around it. |
| `key "…" already starts with the prefix` | Write the key without the `content-` part; it is added automatically. |
| `has a qqq attribute, but documentation lives in the qqq.json catalogue` | Translator notes go in `qqq.json`, not on the marker. Remove the `qqq='…'`. |
| `could not be rendered by banana-i18n` | A message using `{{…}}` also contains a lone `{` or `}`. Reword it. |

## Notes for translators (qqq)

Every message needs a note telling translators what it is, where it appears and
anything they must not translate — written for someone who cannot see the page.
Depending on your project, notes live in `qqq.json` (the default; the command
adds a placeholder for each new key, which you replace) or on the marker itself
as `qqq='…'`. Your project guide says which.
