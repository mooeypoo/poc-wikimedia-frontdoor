---
# Definitions-only source. The leading underscore in `_shared/` means this file
# emits no page (ADR §2); it is a conventional home for messages reused across
# several pages. Keys are global, so a message defined here is referenced
# exactly as it would be from any other file.
#
# `::define` lines render nothing, so they carry no parameter values — those go
# on the references that use them, e.g. ::[shared-read-more-on 1='Wikidata'].
# Translator documentation for every key lives in i18n/content/qqq.json.
---

::define[shared-read-more-on](Read more on {{BIDI:$1}})

::define[shared-read-the-tutorial](Read the tutorial)
