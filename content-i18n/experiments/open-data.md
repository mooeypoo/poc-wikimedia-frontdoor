---
status: mockup
sidebar: false
---

# ::[experiments-open-data-title](Access open data)

::[experiments-open-data-intro](Explore public data that you can use in research and machine learning.)

::define[experiments-open-data-card-intro-title](Introduction to Wikimedia open data)
::define[experiments-open-data-card-intro-description](Access publicly-available, open-licensed data about Wikimedia projects, including bulk downloads, streams of recent changes, and page statistics.)

::define[experiments-open-data-card-wikidata-title](Explore structured data with Wikidata)
::define[experiments-open-data-card-wikidata-description](Wikidata is a free and open knowledge base that can be read and edited by both humans and machines. Learn how to access data from Wikidata, and follow best practices for reusing it.)

::define[experiments-open-data-card-dumps-title](Download content in bulk)
::define[experiments-open-data-card-dumps-description](Access free downloads of wiki content and data that you can use in research, offline reading, bot editing, and other projects.)

:::navigation-card-grid
::navigation-card{url="https://meta.wikimedia.org/wiki/Special:MyLanguage/Research:Data" title="::[experiments-open-data-card-intro-title]" description="::[experiments-open-data-card-intro-description]" supporting-text="::[shared-read-more-on 1='Meta-Wiki']"}
::

::navigation-card{url="https://www.wikidata.org/wiki/Special:MyLanguage/Wikidata:Data_access" title="::[experiments-open-data-card-wikidata-title]" description="::[experiments-open-data-card-wikidata-description]" supporting-text="::[shared-read-more-on 1='Wikidata']"}
::

::navigation-card{url="https://meta.wikimedia.org/wiki/Special:MyLanguage/Data_dumps" title="::[experiments-open-data-card-dumps-title]" description="::[experiments-open-data-card-dumps-description]" supporting-text="::[shared-read-more-on 1='Meta-Wiki']"}
::
:::

## ::[experiments-open-data-heading-before-you-start](Before you start)

::[experiments-open-data-before-you-start-intro]
All of the data linked from this page is publicly available and openly licensed.

You do not need an account or an API key to read it, though Wikimedia asks that every client identify itself with a descriptive [User-Agent header](https://meta.wikimedia.org/wiki/Special:MyLanguage/User-Agent_policy).
::

- ::[experiments-open-data-practice-user-agent](Identify your client with a descriptive User-Agent header.)
- ::[experiments-open-data-practice-license](Check the license of each dataset before you redistribute it.)
- ::[experiments-open-data-practice-bulk](Prefer bulk downloads over crawling when you need data at scale.)

| ::[experiments-open-data-table-header-source](Data source) | ::[experiments-open-data-table-header-format](Format) | ::[experiments-open-data-table-header-best-for](Best for) |
| --- | --- | --- |
| ::[experiments-open-data-table-dumps-source](Dumps) | ::[experiments-open-data-table-dumps-format](XML \| SQL) | ::[experiments-open-data-table-dumps-best-for](Bulk analysis of a project's full history) |
| ::[experiments-open-data-table-streams-source](Streams) | ::[experiments-open-data-table-streams-format](JSON) | ::[experiments-open-data-table-streams-best-for](Reacting to changes as they happen) |

## ::[experiments-open-data-heading-explore-apis](Explore APIs)

:::navigation-card-grid
::navigation-card{url="/explorer" title="::[experiments-open-data-card-liftwing-title](Lift Wing API)" description="::[experiments-open-data-card-liftwing-description](Get predictions from Wikimedia machine learning models)"}
::
:::

## ::[experiments-open-data-heading-commercial](High-volume and commercial access)

::define[experiments-open-data-card-enterprise-title](Wikimedia Enterprise APIs)
::define[experiments-open-data-card-enterprise-description](Wikimedia Enterprise provides a suite of APIs and services designed for high-volume, commercial access to Wikimedia content and data.)

::define[experiments-open-data-card-bulk-title](Bulk data downloads)

:::navigation-card-grid
::navigation-card{url="/get-started/wikimedia-enterprise" title="::[experiments-open-data-card-enterprise-title]" description="::[experiments-open-data-card-enterprise-description]"}
::

::navigation-card{url="https://meta.wikimedia.org/wiki/Special:MyLanguage/Data_dumps" title="::[experiments-open-data-card-bulk-title]" description="::[experiments-open-data-card-dumps-description]" supporting-text="::[shared-read-more-on 1='Meta-Wiki']"}
::
:::

## ::[experiments-open-data-heading-tutorials](Learn with tutorials)

::define[experiments-open-data-card-metrics-title](Compare page metrics)
::define[experiments-open-data-card-metrics-description](Analyze page viewership and edit data from Wikipedia.)

::define[experiments-open-data-card-all-tutorials-title](Browse all tutorials)
::define[experiments-open-data-card-all-tutorials-description](Browse featured tutorials.)

:::navigation-card-grid
::navigation-card{url="https://doc.wikimedia.org/generated-data-platform/aqs/analytics-api/tutorials/compare-page-metrics.html" title="::[experiments-open-data-card-metrics-title]" description="::[experiments-open-data-card-metrics-description]" supporting-text="::[shared-read-the-tutorial](Read the tutorial)"}
::

::navigation-card{url="/get-started/tutorials" title="::[experiments-open-data-card-all-tutorials-title]" description="::[experiments-open-data-card-all-tutorials-description]"}
::
:::

## ::[experiments-open-data-heading-get-help](Get help with open data)

::[experiments-open-data-get-help-intro 1='Phabricator']
If a dataset is missing, out of date, or hard to use, report it on {{BIDI:$1}}, where Wikimedia projects track **bugs and feature requests**.

For questions about finding or using data, see the [Get help](/get-help) page.
::[/experiments-open-data-get-help-intro]
