/**
 * Source structure: block forms, definitions-only blocks, keys, and frontmatter.
 */

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { build, parse, messages, MARKER, KEYS } from './helpers.js'
import { parseSource } from '../src/core/source.js'
import { buildCatalog } from '../src/core/catalog.js'
import { markdown } from '../src/formats/markdown.js'

test( 'a definitions-only block renders nothing and absorbs one blank line', () => {
	const { body } = build( [
		':message[Intro]{#intro qqq="Intro."}',
		'',
		':::messages',
		':message[Card]{#card qqq="Card title."}',
		':::',
		'',
		'::card{title=":message{#card}"}',
		''
	].join( '\n' ) )
	// Without absorbing the blank line the stripped block leaves a doubled gap.
	assert.equal( body, 'Intro\n\n::card{title="Card"}\n' )
} )

test( 'a block definition captures multiple paragraphs as one message', () => {
	const { body, catalog } = build( [
		'::message{#intro qqq="Two paragraphs."}',
		'First paragraph.',
		'',
		'Second paragraph.',
		'::',
		''
	].join( '\n' ) )
	assert.equal(
		catalog.messages.get( 'content-intro' ),
		'First paragraph.\n\nSecond paragraph.'
	)
	assert.equal( body, 'First paragraph.\n\nSecond paragraph.\n' )
} )

test( 'parameters on a definition inside a definitions block are an error', () => {
	const source = parse( [
		':::messages',
		':message[Read more on $1]{#k 1="Meta" qqq="Q."}',
		':::',
		''
	].join( '\n' ) )
	assert.match(
		messages( source.diagnostics, 'error' ).join( '\n' ),
		/never renders in place, so it cannot carry parameter values/
	)
} )

test( 'a reference inside a definitions block is an error', () => {
	const source = parse( [ ':::messages', ':message{#shared-x}', ':::', '' ].join( '\n' ) )
	assert.match(
		messages( source.diagnostics, 'error' ).join( '\n' ),
		/may only contain definitions/
	)
} )

test( 'an unterminated definitions block is an error', () => {
	const source = parse( [ ':::messages', ':message[A]{#k qqq="Q."}', '' ].join( '\n' ) )
	assert.match( messages( source.diagnostics, 'error' ).join( '\n' ), /unterminated/ )
} )

test( 'keys are global: the file path plays no part in a key', () => {
	const source = parse( ':message[Text]{#intro qqq="Q."}\n', { path: 'experiments/open-data.md' } )
	assert.equal( source.markers[ 0 ].key, 'content-intro' )
} )

test( 'the prefix is added in the catalogue, and an empty prefix adds nothing', () => {
	const source = parse( '::[intro](Text)\n', { keys: { prefix: '', pattern: /^[a-z0-9-]+$/ } } )
	assert.equal( source.markers[ 0 ].key, 'intro' )
} )

test( 'a written key that already carries the prefix is an error', () => {
	const source = parse( '::[content-intro](Text)\n' )
	assert.match(
		messages( source.diagnostics, 'error' ).join( '\n' ),
		/already starts with the prefix "content-"; write it as "intro"/
	)
} )

test( 'a key failing the pattern is an error', () => {
	const source = parse( ':message[Text]{#Bad_Key qqq="Q."}\n' )
	assert.match( messages( source.diagnostics, 'error' ).join( '\n' ), /does not match/ )
} )

test( 'a definitions-only file needs no special key form', () => {
	const source = parse( ':::messages\n:message[Text]{#local qqq="Q."}\n:::\n', {
		path: '_shared/common.md',
		definitionsOnly: true
	} )
	assert.deepEqual( messages( source.diagnostics, 'error' ), [] )
	assert.equal( source.markers[ 0 ].key, 'content-local' )
} )

test( 'frontmatter is separated from the body and preserved', () => {
	const source = parse( '---\nstatus: mockup\n---\n\n# :message[Title]{#t qqq="Q."}\n' )
	assert.deepEqual( source.metadata, { status: 'mockup' } )
	assert.equal( source.markers[ 0 ].key, 'content-t' )
} )

test( 'the same key with the same text may be written twice, and is stored once', () => {
	const a = parse( '::[read-more](Read more.)\n', { path: 'a.md' } )
	const b = parse( 'Intro. ::[read-more](Read more.)\n', { path: 'b.md' } )
	const catalog = buildCatalog( [ a, b ] )
	assert.deepEqual( messages( catalog.diagnostics, 'error' ), [] )
	assert.equal( catalog.messages.size, 1 )
	assert.equal( catalog.messages.get( 'content-read-more' ), 'Read more.' )
} )

test( 'texts are compared unescaped, so a table-cell escape is still the same text', () => {
	const a = parse( '| ::[formats](XML \\| SQL) |\n', { path: 'a.md' } )
	const b = parse( '::[formats](XML | SQL)\n', { path: 'b.md' } )
	assert.deepEqual( messages( buildCatalog( [ a, b ] ).diagnostics, 'error' ), [] )
} )

test( 'the same key with different text is an error naming both places', () => {
	const options = { format: markdown(), marker: MARKER, keys: KEYS }
	const a = parseSource( '::[read-more](Read more.)\n', { path: 'a.md', ...options } )
	const b = parseSource( '::[read-more](Read more!)\n', { path: 'b.md', ...options } )
	const errors = messages( buildCatalog( [ a, b ] ).diagnostics, 'error' )
	assert.deepEqual( errors, [
		'Duplicate message keys found: read-more in a.md:1 and read-more in b.md:1. Ensure that ' +
		'each unique message has a unique key.'
	] )
} )

test( 'inline mode: duplicates must not disagree on qqq', () => {
	const a = parse( '::[k qqq=\'One.\'](Text)\n', { path: 'a.md' } )
	const b = parse( '::[k qqq=\'Two.\'](Text)\n', { path: 'b.md' } )
	const catalog = buildCatalog( [ a, b ], { documentation: 'inline' } )
	assert.match( messages( catalog.diagnostics, 'error' ).join( '\n' ), /documented differently/ )
} )

test( 'catalog mode: a qqq attribute is an error, and no missing-qqq warning is given', () => {
	const catalog = buildCatalog( [ parse( '::[k qqq=\'Note.\'](Text)\n::[j](Text)\n' ) ] )
	assert.match(
		messages( catalog.diagnostics, 'error' ).join( '\n' ),
		/has a qqq attribute, but documentation lives in the qqq\.json catalogue/
	)
	assert.deepEqual( messages( catalog.diagnostics, 'warning' ), [] )
} )

test( 'a reference to an undefined key is an error', () => {
	const { catalog } = build( ':message{#shared-missing}\n' )
	assert.match(
		messages( catalog.diagnostics, 'error' ).join( '\n' ),
		/reference to undefined key/
	)
} )

test( 'a definition without qqq is a warning, not an error', () => {
	const { catalog } = build( ':message[Text]{#k}\n' )
	assert.match( messages( catalog.diagnostics, 'warning' ).join( '\n' ), /no qqq documentation/ )
	assert.equal( catalog.diagnostics.hasErrors, false )
} )

test( 'markup used in attribute position is a warning', () => {
	const { catalog } = build(
		'::card{title=":message[See the [guide](/g) page]{#t qqq=\'T.\'}"}\n'
	)
	assert.match( messages( catalog.diagnostics, 'warning' ).join( '\n' ), /render inert/ )
} )
