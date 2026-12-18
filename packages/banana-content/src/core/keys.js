/**
 * Message keys.
 *
 * Keys are GLOBAL across all source files: `read-more` means the same message
 * on every page, whichever file it is written in. There is no per-file
 * namespacing — the key an author writes is the key, and translations survive a
 * source file being renamed or moved.
 *
 * The configured prefix (`keys.prefix`, e.g. `content-`) is a namespace for the
 * whole content catalogue, applied only where keys meet the catalogue files:
 * authors write `read-more`, and `en.json`, `qqq.json` and every translation
 * store `content-read-more`. An empty prefix stores keys exactly as written.
 */

/**
 * The key as stored in the catalogue files.
 *
 * @param {string} id - Key as written in a source file.
 * @param {string} prefix - Configured key prefix; may be empty.
 * @returns {string}
 */
export function catalogKey( id, prefix ) {
	return prefix + id
}

/**
 * Checks a key as written in a source file.
 *
 * The pattern applies to the written key, not the prefixed one, so changing or
 * removing the prefix never requires changing the pattern too. A written key
 * that already starts with the prefix is rejected: it would be stored with the
 * prefix twice, and is almost always someone copying a key out of `en.json`.
 *
 * @param {string} id - Key as written.
 * @param {{ prefix: string, pattern: RegExp }} keys - Key policy.
 * @returns {string|null} Problem description, or null when the key is valid.
 */
export function writtenKeyProblem( id, keys ) {
	if ( keys.prefix && id.startsWith( keys.prefix ) ) {
		return `key "${ id }" already starts with the prefix "${ keys.prefix }"; write it as ` +
			`"${ id.slice( keys.prefix.length ) }" — the prefix is added in the catalogue files`
	}
	if ( !keys.pattern.test( id ) ) {
		return `key "${ id }" does not match ${ keys.pattern }`
	}
	return null
}
