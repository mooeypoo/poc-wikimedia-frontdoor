---
status: mockup
sidebar: false
i18nGenerated: true
sourceFile: content-i18n/experiments/open-data.md
---

# Acceder a datos abiertos

Explora datos públicos que puedes usar en investigación y aprendizaje automático.

:::navigation-card-grid
::navigation-card{url="https://meta.wikimedia.org/wiki/Special:MyLanguage/Research:Data" title="Introducción a los datos abiertos de Wikimedia" description="Accede a datos públicos y con licencia abierta sobre los proyectos de Wikimedia, incluidas descargas masivas, flujos de cambios recientes y estadísticas de páginas." supporting-text="Más información en ‪Meta-Wiki‬"}
::

::navigation-card{url="https://www.wikidata.org/wiki/Special:MyLanguage/Wikidata:Data_access" title="Explorar datos estructurados con Wikidata" description="Wikidata es una base de conocimiento libre y abierta que pueden leer y editar tanto personas como máquinas. Aprende a acceder a los datos de Wikidata y sigue las buenas prácticas para reutilizarlos." supporting-text="Más información en ‪Wikidata‬"}
::

::navigation-card{url="https://meta.wikimedia.org/wiki/Special:MyLanguage/Data_dumps" title="Descargar contenido de forma masiva" description="Accede a descargas gratuitas de contenido y datos wiki que puedes usar en investigación, lectura sin conexión, edición con bots y otros proyectos." supporting-text="Más información en ‪Meta-Wiki‬"}
::
:::

## Before you start

All of the data linked from this page is publicly available and openly licensed.

You do not need an account or an API key to read it, though Wikimedia asks that every client identify itself with a descriptive [User-Agent header](https://meta.wikimedia.org/wiki/Special:MyLanguage/User-Agent_policy).

- Identify your client with a descriptive User-Agent header.
- Check the license of each dataset before you redistribute it.
- Prefer bulk downloads over crawling when you need data at scale.

| Data source | Format | Best for |
| --- | --- | --- |
| Dumps | XML \| SQL | Bulk analysis of a project's full history |
| Streams | JSON | Reacting to changes as they happen |

## Explorar las API

:::navigation-card-grid
::navigation-card{url="/explorer" title="Lift Wing API" description="Obtén predicciones de los modelos de aprendizaje automático de Wikimedia"}
::
:::

## Acceso comercial y de alto volumen

:::navigation-card-grid
::navigation-card{url="/get-started/wikimedia-enterprise" title="Wikimedia Enterprise APIs" description="Wikimedia Enterprise provides a suite of APIs and services designed for high-volume, commercial access to Wikimedia content and data."}
::

::navigation-card{url="https://meta.wikimedia.org/wiki/Special:MyLanguage/Data_dumps" title="Bulk data downloads" description="Accede a descargas gratuitas de contenido y datos wiki que puedes usar en investigación, lectura sin conexión, edición con bots y otros proyectos." supporting-text="Más información en ‪Meta-Wiki‬"}
::
:::

## Aprender con tutoriales

:::navigation-card-grid
::navigation-card{url="https://doc.wikimedia.org/generated-data-platform/aqs/analytics-api/tutorials/compare-page-metrics.html" title="Compare page metrics" description="Analyze page viewership and edit data from Wikipedia." supporting-text="Leer el tutorial"}
::

::navigation-card{url="/get-started/tutorials" title="Browse all tutorials" description="Browse featured tutorials."}
::
:::

## Obtener ayuda con los datos abiertos

Si un conjunto de datos falta, está desactualizado o es difícil de usar, infórmalo en ‪Phabricator‬, donde los proyectos de Wikimedia hacen seguimiento de **errores y solicitudes de funciones**.

Si tienes preguntas sobre cómo encontrar o usar datos, consulta la página [Obtener ayuda](/get-help).
