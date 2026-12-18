/**
 * The short syntax: `::[key](Text)`, `::[key]` … `::`, `::[key 1='x']` …
 * `::[/key]`, `::define[…]`, and references.
 *
 * The first group mirrors the syntax examples in the content team's ticket
 * verbatim, so a regression in any of them fails a test named after it.
 */

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { build, parse, messages } from './helpers.js'
import { buildCatalog } from '../src/core/catalog.js'

/**
 * Every error from parsing, the catalogue, and rendering, joined for matching.
 *
 * @param {object} built - Result of `build`.
 * @returns {string}
 */
function allErrors( built ) {
	return [
		...messages( built.catalog.diagnostics, 'error' ),
		...messages( built.rendered.diagnostics, 'error' )
	].join( '\n' )
}

// ---- the ticket's examples ------------------------------------------------

test( 'ticket: basic message, single line', () => {
	const { body, catalog } = build( '## ::[projects-heading](Wikimedia projects)\n' )
	assert.equal( catalog.messages.get( 'content-projects-heading' ), 'Wikimedia projects' )
	assert.equal( body, '## Wikimedia projects\n' )
} )

test( 'ticket: basic message, multi line', () => {
	const { body, catalog } = build( '::[projects-intro]\nDiscover available content.\n::\n' )
	assert.equal( catalog.messages.get( 'content-projects-intro' ), 'Discover available content.' )
	assert.equal( body, 'Discover available content.\n' )
} )

test( 'ticket: multiple messages in the same rendered paragraph', () => {
	const { body, catalog } = build( [
		'::[projects-intro]',
		'Discover available content.',
		'::',
		'::[read-more]',
		'Read more.',
		'::',
		''
	].join( '\n' ) )
	assert.equal( catalog.messages.get( 'content-read-more' ), 'Read more.' )
	// No blank line between them, so Markdown renders one paragraph.
	assert.equal( body, 'Discover available content.\nRead more.\n' )
} )

test( 'ticket: reusable message with a parameter', () => {
	const { body, catalog } = build( [
		'::define[read-more-on](Read more on {{BIDI:$1}} site)',
		'',
		'::[read-more-on 1=\'mediawiki.org\']',
		''
	].join( '\n' ) )
	assert.equal( catalog.messages.get( 'content-read-more-on' ), 'Read more on {{BIDI:$1}} site' )
	// BIDI wraps the value in directional isolation marks; the define line and
	// its following blank line leave nothing behind.
	assert.equal( body, 'Read more on \u202Amediawiki.org\u202C site\n' )
} )

// ---- single line ------------------------------------------------------------

test( 'balanced parentheses need no escaping, including inside a link URL', () => {
	const { catalog } = build(
		'::[k](See [Foo](https://en.wikipedia.org/wiki/Foo_(bar)) for more)\n'
	)
	assert.equal(
		catalog.messages.get( 'content-k' ),
		'See [Foo](https://en.wikipedia.org/wiki/Foo_(bar)) for more'
	)
} )

test( 'an unbalanced parenthesis is escaped, and stored unescaped', () => {
	const { catalog } = build( '::[k](Step a\\) then b\\))\n' )
	assert.equal( catalog.messages.get( 'content-k' ), 'Step a) then b)' )
} )

test( 'an unescaped unbalanced parenthesis is an error that names the fix', () => {
	const source = parse( '::[k](Step (a then b)\n' )
	assert.match( messages( source.diagnostics, 'error' ).join( '\n' ), /escape a literal parenthesis/ )
} )

test( 'square brackets are free inside ( ), balanced or not', () => {
	const { catalog } = build( '::[k](An ] odd [ bracket)\n' )
	assert.equal( catalog.messages.get( 'content-k' ), 'An ] odd [ bracket' )
} )

test( '( ) belongs to the marker only when it touches the ]', () => {
	const { body } = build( '::[k](Defined)\n\nSee ::[k] (this one is a reference).\n' )
	assert.match( body, /See Defined \(this one is a reference\)\./ )
} )

test( 'a heading id after a space is left to the host format', () => {
	const { body } = build( '## ::[k](High-volume access) {#commercial}\n' )
	assert.equal( body, '## High-volume access {#commercial}\n' )
} )

test( 'an inline definition can render with its own parameter values', () => {
	const { body } = build( '::[k 1=\'Wikidata\'](Read more on $1)\n' )
	assert.equal( body, 'Read more on Wikidata\n' )
} )

test( 'a definition and a reference inside attribute values are escaped for them', () => {
	const { body } = build(
		'::card{title="::[t](Lift Wing API)" more="::[t]"}\n', {
			locale: 'he',
			translations: { he: { 'content-t': 'the "best" API' } }
		}
	)
	assert.match( body, /title="the &quot;best&quot; API" more="the &quot;best&quot; API"/ )
} )

test( 'a parameterised reference nests in an attribute with the other quote style', () => {
	const { body } = build( [
		'::define[more](Read more on $1)',
		'',
		'::card{supporting-text="::[more 1=\'Meta-Wiki\']"}',
		''
	].join( '\n' ) )
	assert.equal( body, '::card{supporting-text="Read more on Meta-Wiki"}\n' )
} )

test( 'a pipe in a table cell is escaped on the way in and out', () => {
	const { body, catalog } = build( '| ::[k](XML \\| SQL) |\n' )
	assert.equal( catalog.messages.get( 'content-k' ), 'XML | SQL' )
	assert.equal( body, '| XML \\| SQL |\n' )
} )

test( 'the long form\'s #key is rejected inside short brackets', () => {
	const source = parse( '::[#k](Text)\n' )
	assert.match( messages( source.diagnostics, 'error' ).join( '\n' ), /the key comes first and has no #/ )
} )

// ---- multiline ---------------------------------------------------------------

test( 'a multiline body is stored verbatim: no backslashes needed, Markdown escapes kept', () => {
	const { catalog } = build( [
		'::[k]',
		'An (unbalanced paren, a ] bracket, a | pipe, and a literal \\* asterisk.',
		'',
		'Second paragraph with a [link](https://example.org/a_(b)).',
		'::',
		''
	].join( '\n' ) )
	assert.equal(
		catalog.messages.get( 'content-k' ),
		'An (unbalanced paren, a ] bracket, a | pipe, and a literal \\* asterisk.\n\n' +
		'Second paragraph with a [link](https://example.org/a_(b)).'
	)
} )

test( 'a multiline message nests inside a component that surrounds it', () => {
	const { body } = build( [
		'::callout{type="notice"}',
		'::[k]',
		'Inside the callout.',
		'::',
		'::',
		''
	].join( '\n' ) )
	assert.equal( body, '::callout{type="notice"}\nInside the callout.\n::\n' )
} )

test( 'a bare ::[key] alone on a line always opens a message, and must be closed', () => {
	const source = parse( 'Intro.\n\n::[k]\n\nMore prose.\n' )
	assert.match(
		messages( source.diagnostics, 'error' ).join( '\n' ),
		/unterminated ::\[k\] — close it with a line containing only ::/
	)
} )

test( 'a translated multiline message renders in place', () => {
	const { body } = build( '::[k]\nFirst.\n\nSecond.\n::\n', {
		locale: 'fr',
		translations: { fr: { 'content-k': 'Premier.\n\nSecond.' } }
	} )
	assert.equal( body, 'Premier.\n\nSecond.\n' )
} )

// ---- multiline with parameter values: the named closer ---------------------

test( 'a multiline message with parameter values closes with ::[/key]', () => {
	const { body, catalog } = build( [
		'::[intro 1=\'Wikidata\']',
		'First paragraph mentioning $1.',
		'',
		'Second paragraph.',
		'::[/intro]',
		''
	].join( '\n' ) )
	assert.equal(
		catalog.messages.get( 'content-intro' ),
		'First paragraph mentioning $1.\n\nSecond paragraph.'
	)
	assert.equal( body, 'First paragraph mentioning Wikidata.\n\nSecond paragraph.\n' )
} )

test( 'a parameterised line with no closer is a reference, not an opener', () => {
	// The `::` below belongs to the callout. Treating the reference as an opener
	// would have swallowed "Some paragraph." into the message without an error.
	const { body } = build( [
		'::define[note](Note about $1.)',
		'',
		'::callout',
		'::[note 1=\'x\']',
		'Some paragraph.',
		'::',
		''
	].join( '\n' ) )
	assert.equal( body, '::callout\nNote about x.\nSome paragraph.\n::\n' )
} )

test( 'an opener closed with :: by mistake becomes an undefined reference, with a hint', () => {
	const built = build( '::[intro 1=\'x\']\nText about $1.\n::\n' )
	assert.match(
		allErrors( built ),
		/reference to undefined key "intro" — if this line was meant to start a multiline message with parameter values, close that message with a line containing only ::\[\/intro\]/
	)
} )

test( 'a named closer on a message without parameters is an error', () => {
	const source = parse( '::[k]\nText.\n::[/k]\n::\n' )
	assert.match(
		messages( source.diagnostics, 'error' ).join( '\n' ),
		/::\[\/k\] only closes a multiline message that has parameter values/
	)
} )

test( 'a closer with no opener is an error', () => {
	const source = parse( 'Text.\n::[/k]\n' )
	assert.match( messages( source.diagnostics, 'error' ).join( '\n' ), /::\[\/k\] has no opener/ )
} )

test( 'a closer must name the same key as its opener', () => {
	const built = build( '::[intro 1=\'x\']\nText $1.\n::[/intor]\n' )
	const errors = allErrors( built )
	assert.match( errors, /::\[\/intor\] has no opener/ )
	assert.match( errors, /reference to undefined key "intro"/ )
} )

// ---- ::define ---------------------------------------------------------------

test( '::define renders nothing, single or multiline, and absorbs one blank line', () => {
	const { body, catalog } = build( [
		'Before.',
		'',
		'::define[one](One line.)',
		'',
		'::define[two]',
		'Two',
		'lines.',
		'::',
		'',
		'After.',
		''
	].join( '\n' ) )
	assert.equal( body, 'Before.\n\nAfter.\n' )
	assert.equal( catalog.messages.get( 'content-two' ), 'Two\nlines.' )
} )

test( 'a multiline ::define is how a long message is reused with values', () => {
	const { body } = build( [
		'::define[intro]',
		'About {{BIDI:$1}}.',
		'',
		'More.',
		'::',
		'',
		'::[intro 1=\'Wikidata\']',
		''
	].join( '\n' ) )
	assert.equal( body, 'About \u202AWikidata\u202C.\n\nMore.\n' )
} )

test( '::define with parameter values is an error that says where they go', () => {
	const source = parse( '::define[k 1=\'x\'](Text $1)\n' )
	assert.match(
		messages( source.diagnostics, 'error' ).join( '\n' ),
		/::define never renders in place, so it cannot carry parameter values/
	)
} )

test( '::define inside other text is an error', () => {
	const source = parse( 'Prose ::define[k](Text) more.\n' )
	assert.match( messages( source.diagnostics, 'error' ).join( '\n' ), /must be alone on its own line/ )
} )

test( 'a ::define or multiline message inside :::messages is an error that says what to do', () => {
	for ( const inner of [ '::define[k](Text)', '::[k]' ] ) {
		const source = parse( `:::messages\n${ inner }\n:::\n` )
		assert.match(
			messages( source.diagnostics, 'error' ).join( '\n' ),
			/may only hold single-line definitions.*use ::define\[key\] … :: on its own/
		)
	}
} )

test( 'single-line short definitions are allowed inside :::messages', () => {
	const { body, catalog } = build( ':::messages\n::[k](Text)\n:::\n\n::card{t="::[k]"}\n' )
	assert.equal( catalog.messages.get( 'content-k' ), 'Text' )
	assert.equal( body, '::card{t="Text"}\n' )
} )

// ---- what a message may contain --------------------------------------------

test( 'bold, italics, links, inline code and magic words are allowed', () => {
	assert.equal( allErrors( build( '::[k](**Bold**, _italic_, [a link](/x), and {{BIDI:$1}})\n' ) ), '' )
	// Braces inside inline code are literal text, not MDC attribute syntax.
	assert.equal( allErrors( build( '::[k](Put `{lang}` in the URL)\n' ) ), '' )
} )

test( 'a lone brace next to a magic word is reported, not a crash', () => {
	// banana-i18n throws on this; the renderer must turn that into a diagnostic.
	const built = build( '::[k](Use `{lang}` with {{BIDI:$1}})\n' )
	assert.match(
		messages( built.rendered.diagnostics, 'error' ).join( '\n' ),
		/"content-k" could not be rendered by banana-i18n .*cannot also contain a single \{ or \}/
	)
} )

test( 'an MDC block component inside a message is an error', () => {
	const built = build( '::[k]\nIntro.\n\n:::card{url="/x"}\nCard.\n:::\n::\n' )
	assert.match( allErrors( built ), /MDC block component/ )
} )

test( 'an MDC inline component inside a message is an error', () => {
	const built = build( '::[k](Click :icon{name="x"} here)\n' )
	assert.match( allErrors( built ), /MDC inline component \(:icon…\)/ )
} )

test( 'MDC attribute syntax inside a message is an error', () => {
	const built = build( '::[k](A [styled]{.red} word)\n' )
	assert.match( allErrors( built ), /MDC attribute syntax/ )
} )

test( 'a marker inside a message is an error: messages do not nest', () => {
	const built = build( '::[k]\nSee ::[other](x).\n::\n' )
	assert.match( allErrors( built ), /a message cannot contain another message/ )
} )

// ---- escaping and the leak check -------------------------------------------

test( '\\::[ is a literal, and the leak check lets it through', () => {
	const built = build( 'Write \\::[key](Text) to mark a string.\n' )
	assert.equal( built.body, 'Write ::[key](Text) to mark a string.\n' )
	assert.equal( allErrors( built ), '' )
} )

test( 'a short marker smuggled in by a translation is caught by the leak check', () => {
	// Translations are validated by the runner too; this proves the last line of
	// defence holds even when that check is bypassed.
	const built = build( '::[k](Text)\n', {
		locale: 'fr',
		translations: { fr: { 'content-k': 'Voir ::[x]' } }
	} )
	assert.match( messages( built.rendered.diagnostics, 'error' ).join( '\n' ), /unexpanded marker/ )
} )

test( 'with marker.shorthand false, short syntax is ordinary text', () => {
	const shorthandOff = { name: 'message', definitionsBlock: 'messages', shorthand: false }
	const source = parse( '::[k](Text)\n', { marker: shorthandOff } )
	assert.deepEqual( source.markers, [] )
	assert.deepEqual( messages( buildCatalog( [ source ] ).diagnostics, 'error' ), [] )
} )

// ---- claims made in docs/syntax.md ------------------------------------------

test( 'quotes in short-form text need no escaping, even inside an attribute', () => {
	const { body, catalog } = build( '::card{title="::[k](A project\'s "best" tools)"}\n' )
	assert.equal( catalog.messages.get( 'content-k' ), 'A project\'s "best" tools' )
	assert.equal( body, '::card{title="A project\'s &quot;best&quot; tools"}\n' )
} )

test( 'the long-form multiline block renders with parameter values', () => {
	const { body } = build( '::message{#intro 1=\'Wikidata\'}\nAbout $1.\n\nMore.\n::\n' )
	assert.equal( body, 'About Wikidata.\n\nMore.\n' )
} )
