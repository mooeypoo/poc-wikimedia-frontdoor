/**
 * Reading and writing banana message catalogues.
 *
 * The source-language catalogue (`en.json`) is always generated. The
 * documentation catalogue (`qqq.json`) is generated in `inline` documentation
 * mode, and hand-edited in `catalog` mode, where the generator only ever ADDS
 * missing keys. Every other `<locale>.json` belongs to translators and is only
 * ever read.
 */

import { readFile, readdir } from 'node:fs/promises'
import { basename, join } from 'node:path'

/**
 * Serializes a catalogue: `@metadata` first, then keys sorted for a stable diff.
 *
 * No wall-clock field is written, so an unchanged input regenerates
 * byte-identically and a real diff always means a real change.
 *
 * @param {Map<string, string>} entries - Key to value.
 * @param {object} metadata - The `@metadata` object to write.
 * @param {number|string} indent - JSON indentation.
 * @returns {string}
 */
export function serializeCatalog( entries, metadata, indent ) {
	const sorted = [ ...entries.entries() ].sort( ( a, b ) => ( a[ 0 ] < b[ 0 ] ? -1 : 1 ) )
	return JSON.stringify(
		{ '@metadata': metadata, ...Object.fromEntries( sorted ) },
		null,
		indent
	) + '\n'
}

/**
 * Reads a catalogue, dropping `@metadata` and any other reserved key.
 *
 * @param {string} path - File to read.
 * @returns {Promise<Record<string, string>>}
 */
export async function readCatalog( path ) {
	const parsed = JSON.parse( await readFile( path, 'utf-8' ) )
	const messages = {}
	for ( const [ key, value ] of Object.entries( parsed ) ) {
		if ( !key.startsWith( '@' ) && typeof value === 'string' ) {
			messages[ key ] = value
		}
	}
	return messages
}

/**
 * Reads a hand-edited documentation catalogue, keeping its `@metadata` intact.
 *
 * A human (or translatewiki.net) owns this file's metadata — authors, notes —
 * so it is carried through untouched whenever the generator adds keys.
 *
 * @param {string} path - File to read.
 * @returns {Promise<{ metadata: object, entries: Map<string, string> }|null>}
 *   The catalogue, or null when the file does not exist yet.
 */
export async function readDocumentationCatalog( path ) {
	let parsed
	try {
		parsed = JSON.parse( await readFile( path, 'utf-8' ) )
	} catch ( error ) {
		if ( error.code === 'ENOENT' ) {
			return null
		}
		throw new Error( `${ path }: ${ error.message }`, { cause: error } )
	}
	const entries = new Map()
	for ( const [ key, value ] of Object.entries( parsed ) ) {
		if ( !key.startsWith( '@' ) && typeof value === 'string' ) {
			entries.set( key, value )
		}
	}
	return { metadata: parsed[ '@metadata' ] ?? {}, entries }
}

/**
 * Reads a file, tolerating its absence.
 *
 * @param {string} path - File to read.
 * @returns {Promise<string|null>} Contents, or null when missing.
 */
export async function readIfExists( path ) {
	try {
		return await readFile( path, 'utf-8' )
	} catch {
		return null
	}
}

/**
 * Reads every translator-owned catalogue in a directory.
 *
 * Every catalogue found is returned — including locales that `locales.include`
 * will not generate — because a locale that produces no page may still sit in
 * another locale's fallback chain.
 *
 * @param {object} options - Read options.
 * @param {string} options.dir - Catalogue directory.
 * @param {string} options.sourceLocale - Locale whose catalogue is generated.
 * @param {string} options.documentationLocale - Documentation catalogue name.
 * @returns {Promise<Record<string, Record<string, string>>>} Messages by locale.
 */
export async function readTranslations( { dir, sourceLocale, documentationLocale } ) {
	let entries
	try {
		entries = await readdir( dir )
	} catch {
		return {}
	}
	const byLocale = {}
	for ( const entry of entries.sort() ) {
		if ( !entry.endsWith( '.json' ) ) {
			continue
		}
		const locale = basename( entry, '.json' )
		if ( locale === sourceLocale || locale === documentationLocale ) {
			continue
		}
		byLocale[ locale ] = await readCatalog( join( dir, entry ) )
	}
	return byLocale
}
