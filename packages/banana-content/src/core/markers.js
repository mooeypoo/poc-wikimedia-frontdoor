/**
 * Marker tokenizing.
 *
 * Two syntaxes produce identical marker objects, so everything downstream —
 * catalogue building, rendering, escaping — is unaware which one was written.
 *
 * The LONG form is recognised by one rule: the marker name preceded by a colon
 * and followed IMMEDIATELY by `[` or `{` (`:message[Text]{#key}`,
 * `:message{#key}`). Nothing else belongs to this library. That is what lets
 * markers be dropped into a host format this code has never heard of without
 * colliding with that format's own syntax — an MDC heading id trailing a
 * marker (`{#anchor}` after a space) is not ours, and passes through untouched.
 *
 * The SHORT form (on unless `marker.shorthand` is false) is `::[` or
 * `::define[` — a key and optional attributes in the brackets, then an optional
 * `(text)` IMMEDIATELY after the closing bracket: `::[key](Text)`,
 * `::[key 1='x']`, `::define[key](Text)`. Line-level forms (multiline openers,
 * `::define` lines, `::[/key]` closers) are recognised in `source.js`; this
 * module reads one marker at a given position.
 */

/**
 * Characters an escape may protect inside an inline definition's text span.
 * Brackets protect the long form's `[...]`, parentheses the short form's
 * `(...)`; the pipe protects GFM table cells; quotes and the backslash itself
 * round out the set. Multiline message bodies are stored verbatim and never
 * pass through this.
 */
const TEXT_ESCAPES = /\\([[\]()|"'\\])/g

/** Attribute names carrying a parameter value: `1`, `2`, … */
const PARAMETER_NAME = /^\d+$/

/** The legacy parameter spelling, rejected with a pointer to the new one. */
const LEGACY_PARAMETER_NAME = /^p(\d+)$/

/** Opening of a short-form marker, at a given position. */
export const SHORT_OPEN = '::['

/** Opening of a short-form definitions-only marker, at a given position. */
export const SHORT_DEFINE_OPEN = '::define['

/**
 * Finds the bracket closing a delimited block, ignoring closers inside quoted
 * values.
 *
 * Used for `{...}` attribute blocks and for the short form's `[key ...]` head,
 * both of which may carry quoted attribute values containing the closer.
 *
 * @param {string} source - Line or fragment.
 * @param {number} openIndex - Index of the opening bracket.
 * @param {string} [closer] - Closing character.
 * @returns {number} Index of the closer, or -1 when unterminated.
 */
export function findClosingBrace( source, openIndex, closer = '}' ) {
	let quote = null
	for ( let i = openIndex + 1; i < source.length; i++ ) {
		const char = source[ i ]
		if ( quote ) {
			if ( char === '\\' ) {
				i++
			} else if ( char === quote ) {
				quote = null
			}
			continue
		}
		if ( char === '"' || char === '\'' ) {
			quote = char
		} else if ( char === closer ) {
			return i
		}
	}
	return -1
}

/**
 * Reads a definition's text span: `[...]` in the long form, `(...)` in the
 * short form.
 *
 * Matching is nesting-aware for the delimiter pair in use, so balanced pairs
 * need no escaping — Markdown links pass through as written. Only an
 * UNBALANCED delimiter must be escaped (`\]`, `\)`). The other pair is not
 * counted at all: inside `(...)` square brackets are free, and vice versa.
 *
 * @param {string} source - Line or fragment.
 * @param {number} openIndex - Index of the opening delimiter.
 * @param {string} [open] - Opening delimiter.
 * @param {string} [close] - Closing delimiter.
 * @returns {{ raw: string, end: number }|null} Raw span with escapes intact and
 *   the index of the closing delimiter, or null when unbalanced.
 */
export function readTextSpan( source, openIndex, open = '[', close = ']' ) {
	let depth = 1
	let raw = ''
	let i = openIndex + 1
	while ( i < source.length ) {
		const char = source[ i ]
		if ( char === '\\' ) {
			raw += char + ( source[ i + 1 ] ?? '' )
			i += 2
			continue
		}
		if ( char === open ) {
			depth++
		} else if ( char === close ) {
			depth--
			if ( depth === 0 ) {
				return { raw, end: i }
			}
		}
		raw += char
		i++
	}
	return null
}

/**
 * Removes syntax escapes, leaving the logical message value.
 *
 * Escaping is a property of the file, never of the stored message: a value
 * written `XML \| SQL` in a table cell is stored as `XML | SQL`, and re-escaped
 * per context on the way out.
 *
 * @param {string} raw - Escaped text.
 * @returns {string}
 */
export function unescapeText( raw ) {
	return raw.replace( TEXT_ESCAPES, '$1' )
}

/**
 * Parses `#id name="value"` attribute syntax.
 *
 * Values may contain any character including the other quote style; the
 * delimiter itself is backslash-escaped.
 *
 * @param {string} source - Text between the delimiters.
 * @param {string} location - Source location for diagnostics.
 * @param {import('./diagnostics.js').Diagnostics} diagnostics - Problem sink.
 * @returns {{ id: string|null, attributes: Map<string, string> }}
 */
export function parseAttributes( source, location, diagnostics ) {
	const attributes = new Map()
	let id = null
	let i = 0
	while ( i < source.length ) {
		if ( /\s/.test( source[ i ] ) ) {
			i++
			continue
		}
		if ( source[ i ] === '#' ) {
			let end = i + 1
			while ( end < source.length && !/\s/.test( source[ end ] ) ) {
				end++
			}
			id = source.slice( i + 1, end )
			i = end
			continue
		}
		const equals = source.indexOf( '=', i )
		if ( equals === -1 ) {
			diagnostics.error( location, `unparseable attribute near "${ source.slice( i, i + 24 ) }"` )
			break
		}
		const name = source.slice( i, equals ).trim()
		const quote = source[ equals + 1 ]
		if ( quote !== '"' && quote !== '\'' ) {
			diagnostics.error( location, `attribute "${ name }" value must be quoted` )
			break
		}
		let value = ''
		let j = equals + 2
		let terminated = false
		for ( ; j < source.length; j++ ) {
			if ( source[ j ] === '\\' ) {
				value += source[ j + 1 ] ?? ''
				j++
			} else if ( source[ j ] === quote ) {
				terminated = true
				break
			} else {
				value += source[ j ]
			}
		}
		if ( !terminated ) {
			diagnostics.error( location, `unterminated value for attribute "${ name }"` )
			break
		}
		attributes.set( name, value )
		i = j + 1
	}
	return { id, attributes }
}

/**
 * Whether parsed attributes carry any parameter value (`1='…'`, `2='…'`, …).
 *
 * @param {Map<string, string>} attributes - Parsed attributes.
 * @returns {boolean}
 */
export function hasParameterAttributes( attributes ) {
	return [ ...attributes.keys() ].some( ( name ) => PARAMETER_NAME.test( name ) )
}

/**
 * Collects `1`…`N` into positional order and reports unknown attributes.
 *
 * Parameter names are bare numbers so that `1='…'` visibly fills `$1` in the
 * message. The old `p1` spelling is rejected with a pointer to the new one
 * rather than silently accepted, so one project never carries both.
 *
 * @param {Map<string, string>} attributes - Parsed attributes.
 * @param {string} location - Source location for diagnostics.
 * @param {import('./diagnostics.js').Diagnostics} diagnostics - Problem sink.
 * @returns {string[]} Ordered parameter values.
 */
export function orderedParameters( attributes, location, diagnostics ) {
	const numbered = []
	for ( const [ name, value ] of attributes ) {
		const legacy = LEGACY_PARAMETER_NAME.exec( name )
		if ( PARAMETER_NAME.test( name ) ) {
			numbered.push( [ Number( name ), value ] )
		} else if ( legacy ) {
			diagnostics.error(
				location,
				`parameters are written ${ legacy[ 1 ] }='…' (filling $${ legacy[ 1 ] }), not ${ name }='…'`
			)
		} else if ( name !== 'qqq' ) {
			diagnostics.error( location, `unknown attribute "${ name }"` )
		}
	}
	numbered.sort( ( a, b ) => a[ 0 ] - b[ 0 ] )
	numbered.forEach( ( [ index ], position ) => {
		if ( index !== position + 1 ) {
			diagnostics.error(
				location,
				`parameters must be numbered from 1 without gaps (found ${ index })`
			)
		}
	} )
	return numbered.map( ( [ , value ] ) => value )
}

/**
 * Builds a marker object from parsed parts. Both syntaxes go through here, which
 * is what keeps them interchangeable downstream.
 *
 * @param {object} parts - Marker parts.
 * @param {'definition'|'reference'} parts.kind - What the marker does.
 * @param {string|null} parts.id - Key as written.
 * @param {string|null} parts.text - Definition text, or null for a reference.
 * @param {Map<string, string>} parts.attributes - Parsed attributes.
 * @param {object[]} parts.contexts - Matched escaping contexts.
 * @param {string} parts.location - Source location.
 * @param {'long'|'short'} parts.syntax - Which syntax produced it.
 * @param {import('./diagnostics.js').Diagnostics} diagnostics - Problem sink.
 * @returns {object} Marker object.
 */
export function createMarker( parts, diagnostics ) {
	const { kind, id, text, attributes, contexts, location, syntax } = parts
	return {
		kind,
		id,
		text,
		qqq: attributes.get( 'qqq' ) ?? null,
		parameters: orderedParameters( attributes, location, diagnostics ),
		hasParameters: hasParameterAttributes( attributes ),
		contexts,
		location,
		syntax
	}
}

/**
 * Whether a short-form marker starts at a position.
 *
 * A preceding colon disqualifies it (so `:::[` is not ours), and a preceding
 * backslash is the escape for a literal `::[`.
 *
 * @param {string} line - Source line.
 * @param {number} index - Candidate position.
 * @returns {boolean}
 */
export function isShortMarkerStart( line, index ) {
	if ( line[ index - 1 ] === ':' || line[ index - 1 ] === '\\' ) {
		return false
	}
	return line.startsWith( SHORT_OPEN, index ) || line.startsWith( SHORT_DEFINE_OPEN, index )
}

/**
 * Reads the short-form marker starting at a position, without interpreting it.
 *
 * Returns the raw pieces; callers decide what the marker means from where it
 * sits (alone on a line, or inside other text) — that decision is the whole
 * difference between a multiline opener and a reference.
 *
 * @param {string} line - Source line.
 * @param {number} index - Position of the first `:` of `::[` or `::define[`.
 * @returns {{ define: boolean, closer: boolean, id: string, attributeSource: string,
 *   text: string|null, end: number }|{ error: string }} The marker's parts, or a
 *   problem description.
 */
export function readShortMarker( line, index ) {
	const define = line.startsWith( SHORT_DEFINE_OPEN, index )
	const headOpen = index + ( define ? SHORT_DEFINE_OPEN.length : SHORT_OPEN.length ) - 1
	const headClose = findClosingBrace( line, headOpen, ']' )
	if ( headClose === -1 ) {
		return { error: `unterminated "${ define ? SHORT_DEFINE_OPEN : SHORT_OPEN }" — the key needs a closing ]` }
	}

	const head = line.slice( headOpen + 1, headClose ).trim()
	if ( head.startsWith( '/' ) ) {
		if ( define ) {
			return { error: 'a closer is written ::[/key], never ::define[/key]' }
		}
		return {
			define: false,
			closer: true,
			id: head.slice( 1 ).trim(),
			attributeSource: '',
			text: null,
			end: headClose + 1
		}
	}

	const id = /^\S*/.exec( head )[ 0 ]
	if ( id.startsWith( '#' ) ) {
		return { error: 'in ::[…] the key comes first and has no # — write ::[key], not ::[#key]' }
	}
	let text = null
	let end = headClose + 1
	// `(text)` belongs to the marker only when it touches the `]`: a space in
	// between leaves the parenthesis to the surrounding prose.
	if ( line[ end ] === '(' ) {
		const span = readTextSpan( line, end, '(', ')' )
		if ( !span ) {
			return {
				error: 'unbalanced ( ) in a message; escape a literal parenthesis as \\( or \\)'
			}
		}
		text = unescapeText( span.raw )
		end = span.end + 1
	}
	return { define, closer: false, id, attributeSource: head.slice( id.length ), text, end }
}

/**
 * Parses a short-form head's attributes, rejecting the long form's `#key`.
 *
 * @param {string} attributeSource - Everything in the brackets after the key.
 * @param {string} location - Source location for diagnostics.
 * @param {import('./diagnostics.js').Diagnostics} diagnostics - Problem sink.
 * @returns {Map<string, string>} Parsed attributes.
 */
export function parseShortAttributes( attributeSource, location, diagnostics ) {
	const { id, attributes } = parseAttributes( attributeSource, location, diagnostics )
	if ( id !== null ) {
		diagnostics.error(
			location,
			'in ::[…] the key comes first and has no # — write ::[key 1=\'…\'], not ::[#key]'
		)
	}
	return attributes
}

/**
 * Runs a format's context rules against a marker's position in its line.
 *
 * Rules are evaluated in the order the adapter declares them, and every match
 * is kept — several may apply to one marker, and their escapes compose in the
 * same order at render time.
 *
 * @param {string} line - The whole line.
 * @param {number} start - Marker start index.
 * @param {number} end - Index just past the marker.
 * @param {object[]} contextRules - Format adapter context rules.
 * @returns {{ name: string, match: object }[]} Matched contexts, in order.
 */
export function detectContexts( line, start, end, contextRules ) {
	const matched = []
	for ( const rule of contextRules ) {
		const match = rule.detect( line, start, end )
		if ( match ) {
			matched.push( { name: rule.name, match: match === true ? {} : match } )
		}
	}
	return matched
}

/**
 * Scans one line for inline markers.
 *
 * Returns literal strings, marker objects, and `{ kind: 'escaped' }` parts for
 * deliberately escaped marker text. The escaped parts are kept distinct so the
 * output leak check can tell "the author asked for a literal `::[`" from "a
 * marker failed to expand".
 *
 * @param {string} line - Source line.
 * @param {string} location - Source location for diagnostics.
 * @param {object} options - Tokenizer options.
 * @param {string} options.markerName - Directive name, without the colon.
 * @param {boolean} [options.shorthand] - Whether the short form is enabled.
 * @param {object[]} options.contextRules - Format adapter context rules.
 * @param {import('./diagnostics.js').Diagnostics} options.diagnostics - Problem sink.
 * @returns {Array<string|object>} Ordered literals and marker objects.
 */
export function parseInlineParts( line, location, options ) {
	const { markerName, shorthand = false, contextRules, diagnostics } = options
	const marker = `:${ markerName }`
	const parts = []
	let literal = ''
	let i = 0

	/**
	 * Moves pending literal text into the parts list.
	 *
	 * @returns {void}
	 */
	const flush = () => {
		if ( literal ) {
			parts.push( literal )
			literal = ''
		}
	}

	while ( i < line.length ) {
		// `\:message` is a literal marker, not a marker.
		if ( line.startsWith( `\\${ marker }`, i ) ) {
			flush()
			parts.push( { kind: 'escaped', text: marker } )
			i += marker.length + 1
			continue
		}
		// `\::[` (and `\::define[`) is a literal short marker.
		if (
			shorthand && line[ i ] === '\\' &&
			( line.startsWith( SHORT_OPEN, i + 1 ) || line.startsWith( SHORT_DEFINE_OPEN, i + 1 ) )
		) {
			flush()
			parts.push( { kind: 'escaped', text: '::' } )
			i += 3
			continue
		}

		if ( shorthand && isShortMarkerStart( line, i ) ) {
			const read = readShortMarker( line, i )
			if ( read.error ) {
				diagnostics.error( location, read.error )
				literal += line[ i ]
				i++
				continue
			}
			if ( read.closer ) {
				diagnostics.error(
					location,
					`::[/${ read.id }] must be alone on its own line, closing a multiline ` +
					`::[${ read.id } 1='…'] message that has parameter values`
				)
			} else if ( read.define ) {
				diagnostics.error(
					location,
					`::define[${ read.id }] must be alone on its own line — it renders nothing, ` +
					'so it cannot sit inside other text'
				)
			} else {
				flush()
				parts.push( createMarker( {
					kind: read.text === null ? 'reference' : 'definition',
					id: read.id || null,
					text: read.text,
					attributes: parseShortAttributes( read.attributeSource, location, diagnostics ),
					contexts: detectContexts( line, i, read.end, contextRules ),
					location,
					syntax: 'short'
				}, diagnostics ) )
			}
			i = read.end
			continue
		}

		const isMarkerStart =
			line.startsWith( marker, i ) &&
			line[ i - 1 ] !== ':' &&
			( line[ i + marker.length ] === '[' || line[ i + marker.length ] === '{' )
		if ( !isMarkerStart ) {
			literal += line[ i ]
			i++
			continue
		}

		let text = null
		let braceOpen = i + marker.length
		if ( line[ braceOpen ] === '[' ) {
			const span = readTextSpan( line, braceOpen )
			if ( !span ) {
				diagnostics.error(
					location,
					'unbalanced [ ] in a definition; escape a literal bracket as \\]'
				)
				literal += line[ i ]
				i++
				continue
			}
			text = unescapeText( span.raw )
			braceOpen = span.end + 1
			if ( line[ braceOpen ] !== '{' ) {
				diagnostics.error( location, 'a definition must be followed by {#key …}' )
				literal += line[ i ]
				i++
				continue
			}
		}

		const braceClose = findClosingBrace( line, braceOpen )
		if ( braceClose === -1 ) {
			diagnostics.error( location, 'unterminated attribute block { }' )
			literal += line[ i ]
			i++
			continue
		}

		const { id, attributes } = parseAttributes(
			line.slice( braceOpen + 1, braceClose ), location, diagnostics
		)
		const end = braceClose + 1
		flush()
		parts.push( createMarker( {
			kind: text === null ? 'reference' : 'definition',
			id,
			text,
			attributes,
			contexts: detectContexts( line, i, end, contextRules ),
			location,
			syntax: 'long'
		}, diagnostics ) )
		i = end
	}

	flush()
	return parts
}
