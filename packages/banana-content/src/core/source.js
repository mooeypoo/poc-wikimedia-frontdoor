/**
 * Source file parsing.
 *
 * Produces a render template — an ordered mix of literal strings, escaped
 * literals, and marker objects — plus the list of markers the file declares or
 * uses. Nothing here knows what the host format is beyond the two questions it
 * asks the adapter: where the metadata lives, and which characters are
 * dangerous where.
 *
 * Line-level forms are decided here, from the line alone:
 *
 * | Line (alone, nothing else on it) | Meaning                                       |
 * | :---- | :---- |
 * | `::[key]`                        | Multiline message, closed by a `::` line      |
 * | `::[key 1='x']`                  | Multiline message with parameter values IF a  |
 * |                                  | `::[/key]` line follows; otherwise a reference |
 * | `::define[key](Text)`            | Definition that renders nothing               |
 * | `::define[key]`                  | Multiline definition that renders nothing,    |
 * |                                  | closed by a `::` line                         |
 * | `::message{#key …}`              | Long-form multiline message, closed by `::`   |
 * | `:::messages`                    | Long-form definitions-only block              |
 *
 * Why a plain `::[key]` closes with `::` but a parameterised one needs
 * `::[/key]`: a bare `::[key]` alone on a line is always an opener, so it never
 * needs to look ahead. `::[key 1='x']` alone on a line is ALSO the ordinary way
 * to reference a message with values, so the parser must look ahead to tell the
 * two apart — and only a closer nothing else can produce makes that safe. A
 * bare `::` cannot serve: it is also MDC's component closer, so looking ahead
 * for one could claim the `::` closing a surrounding card.
 */

import { Diagnostics } from './diagnostics.js'
import {
	parseInlineParts,
	findClosingBrace,
	parseAttributes,
	createMarker,
	readShortMarker,
	parseShortAttributes,
	hasParameterAttributes,
	SHORT_OPEN,
	SHORT_DEFINE_OPEN
} from './markers.js'
import { catalogKey, writtenKeyProblem } from './keys.js'

/** A line that closes a multiline message: exactly `::`. */
const BLOCK_CLOSER = /^::\s*$/

/**
 * @typedef {object} ParseSourceOptions
 * @property {string} path - Path relative to the source root.
 * @property {object} format - Format adapter.
 * @property {{ name: string, definitionsBlock: string, shorthand?: boolean }} marker - Marker settings.
 * @property {{ prefix: string, pattern: RegExp }} keys - Key policy.
 * @property {boolean} [definitionsOnly] - Whether this file emits no output.
 */

/**
 * Reads a short-form marker that occupies a whole line.
 *
 * @param {string} line - Source line.
 * @returns {object|null} The marker's parts when the line is exactly one short
 *   marker (trailing whitespace allowed); null otherwise.
 */
function readWholeLineShortMarker( line ) {
	if ( !line.startsWith( SHORT_OPEN ) && !line.startsWith( SHORT_DEFINE_OPEN ) ) {
		return null
	}
	const read = readShortMarker( line, 0 )
	if ( read.error || line.slice( read.end ).trim() !== '' ) {
		return null
	}
	return read
}

/**
 * Parses one source file.
 *
 * @param {string} text - File contents.
 * @param {ParseSourceOptions} options - Parse options.
 * @returns {object} Parsed source.
 */
export function parseSource( text, options ) {
	const { path, format, marker, keys, definitionsOnly = false } = options
	const shorthand = marker.shorthand ?? false
	const diagnostics = new Diagnostics()
	const contextRules = format.contexts ?? []

	const { metadata, body } = format.envelope ?
			format.envelope.parse( text ) :
			{ metadata: {}, body: text }

	const template = []
	const markers = []
	const lines = body.split( '\n' )
	const definitionsFence = `:::${ marker.definitionsBlock }`
	const longBlockOpen = new RegExp( `^::${ marker.name }\\s*\\{` )
	const inlineOptions = { markerName: marker.name, shorthand, contextRules, diagnostics }

	/**
	 * Resolves a marker's key and records it.
	 *
	 * @param {object} entry - Marker from the tokenizer.
	 * @returns {object} The same marker, with `key` set.
	 */
	function register( entry ) {
		if ( !entry.id ) {
			diagnostics.error(
				entry.location,
				entry.syntax === 'short' ? 'marker is missing its key: ::[key]' : 'marker is missing its {#key}'
			)
			entry.key = ''
			return entry
		}
		const problem = writtenKeyProblem( entry.id, keys )
		if ( problem ) {
			diagnostics.error( entry.location, problem )
		}
		entry.key = catalogKey( entry.id, keys.prefix )
		markers.push( entry )
		return entry
	}

	/**
	 * Collects a multiline message body up to its closing line.
	 *
	 * The body is returned verbatim — no unescaping — because nothing inside it
	 * is delimiter-sensitive: it ends only at its closing line. Authors write
	 * plain Markdown there, and Markdown's own escapes (`\*`) survive intact.
	 *
	 * @param {number} start - Index of the first body line.
	 * @param {(line: string) => boolean} isCloser - Whether a line closes the body.
	 * @param {string} openerLocation - Location of the opener, for diagnostics.
	 * @param {string} label - How to name the block in an error.
	 * @returns {{ text: string, next: number }} Body text, and the index after the closer.
	 */
	function collectBody( start, isCloser, openerLocation, label ) {
		const inner = []
		let i = start
		while ( i < lines.length ) {
			if ( isCloser( lines[ i ] ) ) {
				return { text: inner.join( '\n' ).trim(), next: i + 1 }
			}
			const named = shorthand ? readWholeLineShortMarker( lines[ i ] ) : null
			if ( named?.closer ) {
				diagnostics.error(
					`${ path }:${ i + 1 }`,
					`::[/${ named.id }] only closes a multiline message that has parameter values; ` +
					`${ label } closes with a line containing only ::`
				)
			}
			inner.push( lines[ i ] )
			i++
		}
		diagnostics.error( openerLocation, `unterminated ${ label } — close it with a line containing only ::` )
		return { text: inner.join( '\n' ).trim(), next: i }
	}

	/**
	 * Finds the line closing a parameterised multiline message.
	 *
	 * @param {number} start - Index to start searching from.
	 * @param {string} id - Key as written on the opener.
	 * @returns {number} Index of the `::[/id]` line, or -1.
	 */
	function findNamedCloser( start, id ) {
		for ( let i = start; i < lines.length; i++ ) {
			const read = shorthand ? readWholeLineShortMarker( lines[ i ] ) : null
			if ( read?.closer && read.id === id ) {
				return i
			}
		}
		return -1
	}

	/**
	 * Skips one blank line after a construct that renders nothing, so removing
	 * it does not leave a doubled blank line in the output.
	 *
	 * @param {number} i - Index just after the construct.
	 * @returns {number} Index to continue from.
	 */
	function absorbBlankLine( i ) {
		return lines[ i ] !== undefined && lines[ i ].trim() === '' ? i + 1 : i
	}

	let i = 0
	while ( i < lines.length ) {
		const line = lines[ i ]
		const location = `${ path }:${ i + 1 }`

		// `:::messages` — long-form definitions only, stripped from the output.
		if ( line.trimEnd() === definitionsFence ) {
			i++
			let closed = false
			while ( i < lines.length ) {
				if ( /^:::\s*$/.test( lines[ i ] ) ) {
					closed = true
					i++
					break
				}
				const innerLocation = `${ path }:${ i + 1 }`
				const wholeLine = shorthand ? readWholeLineShortMarker( lines[ i ] ) : null
				if ( wholeLine && ( wholeLine.define || wholeLine.text === null ) ) {
					diagnostics.error(
						innerLocation,
						`${ definitionsFence } may only hold single-line definitions. A ::define line ` +
						`is already definitions-only, and a multiline message cannot go here: use ` +
						`::define[key] … :: on its own, outside the ${ definitionsFence } block`
					)
					i++
					continue
				}
				for ( const part of parseInlineParts( lines[ i ], innerLocation, inlineOptions ) ) {
					if ( typeof part === 'string' || part.kind === 'escaped' ) {
						continue
					}
					if ( part.kind !== 'definition' ) {
						diagnostics.error(
							innerLocation,
							`a ${ definitionsFence } block may only contain definitions`
						)
					}
					if ( part.hasParameters ) {
						diagnostics.error(
							innerLocation,
							`a definition inside ${ definitionsFence } never renders in place, so it ` +
							'cannot carry parameter values; put 1=…, 2=… on the references instead'
						)
					}
					register( part )
				}
				i++
			}
			if ( !closed ) {
				diagnostics.error( location, `unterminated ${ definitionsFence } block` )
			}
			i = absorbBlankLine( i )
			continue
		}

		// `::message{…}` … `::` — long-form multiline message.
		if ( longBlockOpen.test( line ) ) {
			const braceOpen = line.indexOf( '{' )
			const braceClose = findClosingBrace( line, braceOpen )
			if ( braceClose === -1 ) {
				diagnostics.error( location, 'unterminated attribute block { }' )
				i++
				continue
			}
			const { id, attributes } = parseAttributes(
				line.slice( braceOpen + 1, braceClose ), location, diagnostics
			)
			const collected = collectBody(
				i + 1, ( candidate ) => BLOCK_CLOSER.test( candidate ), location, `::${ marker.name } block`
			)
			template.push( register( createMarker( {
				kind: 'definition', id, text: collected.text, attributes, contexts: [], location, syntax: 'long'
			}, diagnostics ) ), '\n' )
			i = collected.next
			continue
		}

		const wholeLine = shorthand ? readWholeLineShortMarker( line ) : null

		// `::[/key]` — a valid closer is consumed with its opener, so one met
		// here has no opener.
		if ( wholeLine?.closer ) {
			diagnostics.error(
				location,
				`::[/${ wholeLine.id }] has no opener: it closes a multiline ` +
				`::[${ wholeLine.id } 1='…'] message, and must use the same key`
			)
			i++
			continue
		}

		// `::define[key](Text)` and `::define[key]` … `::` — definitions that
		// render nothing.
		if ( wholeLine?.define ) {
			const attributes = parseShortAttributes( wholeLine.attributeSource, location, diagnostics )
			if ( hasParameterAttributes( attributes ) ) {
				diagnostics.error(
					location,
					'::define never renders in place, so it cannot carry parameter values; put ' +
					`them on the reference that uses it: ::[${ wholeLine.id } 1='…']`
				)
			}
			let definitionText = wholeLine.text
			i++
			if ( definitionText === null ) {
				const collected = collectBody(
					i, ( candidate ) => BLOCK_CLOSER.test( candidate ), location, `::define[${ wholeLine.id }]`
				)
				definitionText = collected.text
				i = collected.next
			}
			register( createMarker( {
				kind: 'definition', id: wholeLine.id || null, text: definitionText, attributes,
				contexts: [], location, syntax: 'short'
			}, diagnostics ) )
			i = absorbBlankLine( i )
			continue
		}

		// `::[key …]` alone on a line, with no `(text)`: a multiline opener, or
		// — when it carries parameter values and no `::[/key]` follows — a
		// reference, which the inline pass below handles.
		if ( wholeLine && wholeLine.text === null ) {
			// Parsed into a scratch sink: if the line turns out to be a reference,
			// the inline pass parses it again and reports any problem itself.
			const probe = new Diagnostics()
			const attributes = parseShortAttributes( wholeLine.attributeSource, location, probe )
			if ( !hasParameterAttributes( attributes ) ) {
				diagnostics.absorb( probe )
				const collected = collectBody(
					i + 1, ( candidate ) => BLOCK_CLOSER.test( candidate ), location, `::[${ wholeLine.id }]`
				)
				template.push( register( createMarker( {
					kind: 'definition', id: wholeLine.id || null, text: collected.text, attributes,
					contexts: [], location, syntax: 'short'
				}, diagnostics ) ), '\n' )
				i = collected.next
				continue
			}
			const closerIndex = findNamedCloser( i + 1, wholeLine.id )
			if ( closerIndex !== -1 ) {
				diagnostics.absorb( probe )
				template.push( register( createMarker( {
					kind: 'definition',
					id: wholeLine.id || null,
					text: lines.slice( i + 1, closerIndex ).join( '\n' ).trim(),
					attributes,
					contexts: [], location, syntax: 'short'
				}, diagnostics ) ), '\n' )
				i = closerIndex + 1
				continue
			}
		}

		for ( const part of parseInlineParts( line, location, inlineOptions ) ) {
			if ( typeof part === 'string' || part.kind === 'escaped' ) {
				template.push( part )
				continue
			}
			// A parameterised reference alone on its line is the one form that
			// could have been meant as an unclosed multiline opener; the catalogue
			// adds a hint to its error if the key turns out to be undefined.
			if ( wholeLine && part.kind === 'reference' ) {
				part.couldBeUnclosedOpener = true
			}
			template.push( register( part ) )
		}
		template.push( '\n' )
		i++
	}

	return { path, metadata, template, markers, definitionsOnly, diagnostics }
}
