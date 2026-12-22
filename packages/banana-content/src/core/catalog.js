/**
 * Catalogue building and cross-file validation.
 *
 * Keys are global, so the same key may be defined in several places. That is
 * deliberate: a short string such as "Read more" is clearer written out where
 * it appears than referenced from elsewhere, and repeating it costs translators
 * nothing — identical definitions collapse into one message. What is NOT
 * allowed is one key with two different texts: the extracted source would then
 * depend on file traversal order, and a translator could be documenting one
 * string while the page renders another.
 */

import { Diagnostics } from './diagnostics.js'
import { messageTextProblems } from './messageText.js'

/** Markdown-ish syntax that renders inert inside an attribute value. */
const MARKUP_HINT = /\[[^\]]*\]\(|[*_`]/

/**
 * @typedef {object} BuildCatalogOptions
 * @property {'catalog'|'inline'} [documentation] - Where qqq documentation is
 *   authored: in the hand-edited documentation catalogue, or as `qqq`
 *   attributes in the source files.
 * @property {string} [markerName] - Long-form directive name, for the
 *   message-text checks.
 * @property {boolean} [shorthand] - Whether the short form is enabled.
 */

/**
 * Builds the source and documentation catalogues from parsed source files.
 *
 * @param {object[]} sources - Parsed sources from `parseSource`.
 * @param {BuildCatalogOptions} [options] - Catalogue options.
 * @returns {{ messages: Map<string, string>, documentation: Map<string, string>,
 *   definitions: Map<string, object>, diagnostics: Diagnostics }} Catalogue,
 *   definitions (first occurrence per key), and diagnostics. `documentation` is
 *   only populated in inline mode.
 */
export function buildCatalog( sources, options = {} ) {
	const { documentation: mode = 'catalog', markerName = 'message', shorthand = true } = options
	const diagnostics = new Diagnostics()
	const definitions = new Map()

	for ( const source of sources ) {
		diagnostics.absorb( source.diagnostics )
	}

	for ( const source of sources ) {
		for ( const entry of source.markers ) {
			if ( entry.kind !== 'definition' || !entry.key ) {
				continue
			}
			if ( mode === 'catalog' && entry.qqq !== null ) {
				diagnostics.error(
					entry.location,
					`"${ entry.id }" has a qqq attribute, but documentation lives in the qqq.json ` +
					'catalogue here (messages.documentation is "catalog"); remove the attribute and ' +
					'document the key in that file'
				)
			}
			for ( const problem of messageTextProblems( entry.text ?? '', { markerName, shorthand } ) ) {
				diagnostics.error( entry.location, `"${ entry.id }" ${ problem }` )
			}

			const existing = definitions.get( entry.key )
			if ( !existing ) {
				definitions.set( entry.key, entry )
				continue
			}
			if ( existing.text !== entry.text ) {
				diagnostics.error(
					entry.location,
					`Duplicate message keys found: ${ entry.id } in ${ existing.location } and ` +
					`${ entry.id } in ${ entry.location }. Ensure that each unique message has a ` +
					'unique key.'
				)
				continue
			}
			// Identical text: the same message written twice, which is fine. In
			// inline mode the documentation must not disagree either.
			if ( mode === 'inline' && entry.qqq !== null ) {
				if ( existing.qqq === null ) {
					existing.qqq = entry.qqq
				} else if ( existing.qqq !== entry.qqq ) {
					diagnostics.error(
						entry.location,
						`"${ entry.id }" is documented differently at ${ existing.location } and ` +
						`${ entry.location }; give it one qqq, or the same qqq in both places`
					)
				}
			}
		}
	}

	if ( mode === 'inline' ) {
		for ( const [ key, definition ] of definitions ) {
			if ( !definition.qqq ) {
				diagnostics.warn( definition.location, `"${ key }" has no qqq documentation` )
			}
		}
	}

	// Every reference must resolve; values passed into a message must not smuggle
	// a marker into the output; and anything landing in an attribute should not
	// be carrying markup that will render as literal text there.
	for ( const source of sources ) {
		for ( const entry of source.markers ) {
			if ( !entry.key ) {
				continue
			}
			for ( const value of entry.parameters ) {
				if ( messageTextProblems( value, { markerName, shorthand } ).length > 0 ) {
					diagnostics.error(
						entry.location,
						`a parameter value for "${ entry.id }" contains markup that is not allowed ` +
						'in a message (a marker or an MDC component)'
					)
				}
			}
			const definition = definitions.get( entry.key )
			if ( !definition ) {
				const hint = entry.couldBeUnclosedOpener ?
					` — if this line was meant to start a multiline message with parameter ` +
					`values, close that message with a line containing only ::[/${ entry.id }]` :
					''
				diagnostics.error( entry.location, `reference to undefined key "${ entry.id }"${ hint }` )
				continue
			}
			const inAttribute = entry.contexts.some( ( context ) => context.name === 'attribute' )
			if ( inAttribute && MARKUP_HINT.test( definition.text ?? '' ) ) {
				diagnostics.warn(
					entry.location,
					`"${ entry.id }" contains markup but is used in an attribute value, where it ` +
					'will render inert'
				)
			}
		}
	}

	const messages = new Map()
	const documentation = new Map()
	for ( const [ key, definition ] of definitions ) {
		messages.set( key, definition.text )
		if ( mode === 'inline' && definition.qqq ) {
			documentation.set( key, definition.qqq )
		}
	}

	return { messages, documentation, definitions, diagnostics }
}

/**
 * Keys a source file uses, whether defined there or referenced from elsewhere.
 *
 * Used to measure translation coverage per file, which is why it counts keys
 * defined in other files too — a page is only as translated as the strings it
 * actually renders.
 *
 * @param {object} source - Parsed source.
 * @returns {string[]} Unique catalogue keys.
 */
export function keysUsedBy( source ) {
	return [ ...new Set( source.markers.map( ( entry ) => entry.key ).filter( Boolean ) ) ]
}

/**
 * Share of a source file's keys present in a locale's own catalogue.
 *
 * Measured against the locale's own file, not its fallback chain: a key served
 * by fallback is by definition not translated into this locale.
 *
 * @param {object} source - Parsed source.
 * @param {Record<string, string>} localeMessages - That locale's own messages.
 * @returns {number} Percentage from 0 to 100.
 */
export function translatedPercent( source, localeMessages ) {
	const used = keysUsedBy( source )
	if ( used.length === 0 ) {
		return 100
	}
	const present = used.filter( ( key ) => localeMessages[ key ] !== undefined ).length
	return ( present / used.length ) * 100
}
