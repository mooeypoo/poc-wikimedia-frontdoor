# API catalog

**Prototype note**: For the latest design of this page, see [Figma](https://www.figma.com/design/WT1U0UugpM7CXgc2v8LmK3/Developer-Portal-v2?node-id=2214-58633&t=ilVgkYWP6pB5jEYV-0).

::api-catalog-wikimedia-section
::

## Wikimedia Enterprise APIs

Wikimedia Enterprise offers high-volume access to Wikimedia data at scale.

:::navigation-card-grid
::navigation-card{url="/explorer" title="Snapshot API" description="The Enterprise Snapshot API allows users to retrieve entire Wikimedia projects as a database dump file." }
::

::navigation-card{url="/explorer" title="On-demand API" description="The Wikimedia Enterprise On-demand API allows users to retrieve single articles from any supported Wikimedia project at anytime." }
::

::navigation-card{url="/explorer" title="Realtime API" description="Receive real-time event updates from all supported Wikimedia projects using a streaming endpoint, or via batch file endpoints that are generated hourly."  }
::

::navigation-card{url="/explorer" title="Metadata API" description="Get reference data to use the APIs effectively."  }
::

::navigation-card{url="/explorer" title="Authentication API" description="Retrieve and manage tokens for using the APIs."  }
::
:::

## Classic APIs

Lean about the original set of MediaWiki APIs designed for interacting with wikis.

:::navigation-card-grid
::navigation-card{url="https://www.mediawiki.org/wiki/Special:MyLanguage/API:Main_page" title="MediaWiki Action API" description="The original and most comprehensive Wikimedia API. 100+ action modules covering page reads, edits, user management, file uploads, search, patrol and more." supporting-text="Read more on mediawiki.org"}
::

::navigation-card{url="https://www.wikidata.org/wiki/Special:MyLanguage/Wikidata:Data_access" title="Wikibase Action API" description="Extension to the MediaWiki Action API adding Wikidata-specific operations: wbgetentities, wbsetclaim, wbsearchentities, etc." supporting-text="Read more on Wikidata"}
::
:::
