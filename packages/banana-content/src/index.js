/**
 * @wikimedia/banana-content — public API.
 *
 * Generate per-locale content files from a single source file, using
 * banana-i18n messages.
 *
 * This module is the pure core: it performs no file system access. The Node
 * runner and CLI build on it.
 */

export { Diagnostics } from './core/diagnostics.js'
export { parseSource } from './core/source.js'
export { buildCatalog, keysUsedBy, translatedPercent } from './core/catalog.js'
export {
	renderSource,
	createResolver,
	mergeChain,
	escapeForContexts,
	unexpandedMarkerPattern,
	warnOnDiscouragedMagicWords,
	DISCOURAGED_MAGIC_WORDS
} from './core/render.js'
export { catalogKey, writtenKeyProblem } from './core/keys.js'
export { messageTextProblems } from './core/messageText.js'
export { DEFAULT_CONFIG, DOCUMENTATION_MODES } from './core/defaults.js'
export { markdown, yamlFrontmatter } from './formats/markdown.js'
export { plainText } from './formats/plainText.js'

/**
 * Identity helper that gives a JavaScript config file editor completion and
 * type checking without importing types at runtime.
 *
 * @param {object} config - Configuration object.
 * @returns {object} The same object.
 */
export function defineConfig( config ) {
	return config
}
