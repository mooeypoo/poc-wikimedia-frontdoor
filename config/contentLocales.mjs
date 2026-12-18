/**
 * Locales the prose content generator may emit pages for.
 *
 * `@wikimedia/banana-content` reads every `i18n/content/<locale>.json` on disk,
 * but only GENERATES pages for the locales listed here (`locales.include` in
 * banana-content.config.json). It is the portal's supported-language list, so a
 * catalogue for a language the portal does not route — e.g. one arriving early
 * from translatewiki.net — produces no orphan page under `content/`.
 *
 * Catalogues for locales left out are still read: a locale that gets no page
 * may still sit in another locale's fallback chain.
 *
 * Reads `config/languages.ts`, the accessor, and never `languages.generated.ts`
 * directly, so `LANGUAGE_OVERRIDES` applies here exactly as it does to the
 * interface — one language policy, not two. Same pattern as
 * `config/contentLocaleFallbacks.mjs`.
 */

import { SUPPORTED_LANGUAGES } from './languages.ts'

/** @type {string[]} Supported locale codes, in catalog order. */
export default SUPPORTED_LANGUAGES.map( ( language ) => language.code )
