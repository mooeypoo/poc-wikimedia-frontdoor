/**
 * What a message's text may contain.
 *
 * A message is what a translator edits. It may carry ordinary Markdown — bold,
 * italics, links, inline code, paragraphs — and banana magic words such as
 * `{{BIDI:$1}}`. It may NOT carry:
 *
 * - Another message marker. Messages do not nest: a reference or definition
 *   inside a message's text would reach translators as raw syntax, and would
 *   survive into the output unexpanded.
 * - MDC components or MDC attribute syntax. Component structure (URLs, props,
 *   nesting) belongs in the page around the message, where authors control
 *   it, not in a string a translator can break.
 *
 * The same checks run on source definitions AND on translated messages, because
 * a translator's string reaches the page exactly as an author's does.
 */

/** A line opening an MDC block component: `::card{…}`, `:::grid`. */
const BLOCK_COMPONENT = /^[ \t]*:{2,}[A-Za-z]/m

/**
 * An MDC inline component: `:icon{…}`, `:badge[…]`. The colon must not follow a
 * word character or another colon (so `https://`, `10:30` and banana's
 * `{{BIDI:$1}}` never match), and the name must be followed by `[` or `{`.
 */
const INLINE_COMPONENT = /(?:^|[^\w:\\]):([A-Za-z][\w-]*)[[{]/g

/**
 * MDC attribute syntax directly after text: `[text]{.class}`, `**bold**{…}`,
 * `[link](url){target=…}`. A double brace is banana's (`{{BIDI:$1}}`), not
 * MDC's, so it is excluded.
 */
const ATTRIBUTE_SPAN = /[\])*_]\{(?!\{)/

/**
 * Fenced code blocks and inline code spans. Component syntax inside code is
 * inert, literal text (an API guide may well write "use `{lang}` in the URL"),
 * so code is removed before the component and attribute checks run.
 */
const CODE = /^[ \t]*(`{3,}|~{3,})[^\n]*\n[\s\S]*?^[ \t]*\1[ \t]*$|`+[^`\n]*`+/gm

/**
 * Lists what is wrong with a message's text.
 *
 * @param {string} text - Message text (source or translated).
 * @param {object} options - Marker settings.
 * @param {string} options.markerName - Long-form directive name.
 * @param {boolean} options.shorthand - Whether the short form is enabled.
 * @returns {string[]} Problem descriptions; empty when the text is acceptable.
 */
export function messageTextProblems( text, { markerName, shorthand } ) {
	const problems = []
	const longMarker = new RegExp( `(?:^|[^\\\\]):${ markerName }[[{]` )
	const shortMarker = /(?:^|[^\\:])::(?:define)?\[/
	if ( longMarker.test( text ) || ( shorthand && shortMarker.test( text ) ) ) {
		problems.push(
			'contains a message marker; a message cannot contain another message — ' +
			'end this one first, or repeat the text'
		)
	}
	const prose = text.replace( CODE, '' )
	if ( BLOCK_COMPONENT.test( prose ) ) {
		problems.push(
			'contains an MDC block component (a line starting with ::name or :::name); ' +
			'put the component in the page around the message, not inside it'
		)
	}
	for ( const match of prose.matchAll( INLINE_COMPONENT ) ) {
		// The long-form marker is already reported above, as a marker.
		if ( match[ 1 ] !== markerName ) {
			problems.push(
				`contains an MDC inline component (:${ match[ 1 ] }…); translators should not ` +
				'edit component syntax — keep it outside the message'
			)
			break
		}
	}
	if ( ATTRIBUTE_SPAN.test( prose ) ) {
		problems.push(
			'contains MDC attribute syntax ({…} directly after text); only plain Markdown — ' +
			'bold, italics, links, inline code — may appear in a message'
		)
	}
	return problems
}
