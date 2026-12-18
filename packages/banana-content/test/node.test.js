/**
 * The Node runner: path templating, ownership, and end-to-end runs against a
 * temporary project.
 */

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, writeFile, readFile, rm, readdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { applyPathTemplate, matchesAny } from '../src/node/files.js'
import { resolveConfig } from '../src/node/config.js'
import { run } from '../src/node/run.js'

/**
 * Builds a throwaway project on disk.
 *
 * @param {object} files - Path to contents, relative to the project root.
 * @returns {Promise<string>} Project root.
 */
async function project( files ) {
	const root = await mkdtemp( join( tmpdir(), 'banana-content-' ) )
	for ( const [ path, contents ] of Object.entries( files ) ) {
		const absolute = join( root, path )
		await mkdir( join( absolute, '..' ), { recursive: true } )
		await writeFile( absolute, contents, 'utf-8' )
	}
	return root
}

/**
 * Replaces a project's documentation catalogue, as a human editing it would.
 *
 * @param {string} root - Project root.
 * @param {Record<string, string>} entries - Key to documentation.
 * @returns {Promise<void>}
 */
async function writeQqq( root, entries ) {
	await writeFile(
		join( root, 'messages/qqq.json' ),
		JSON.stringify( { '@metadata': { authors: [ 'A writer' ] }, ...entries }, null, 2 ) + '\n',
		'utf-8'
	)
}

const BASE_CONFIG = {
	source: { dir: 'src-content', include: [ '**/*.md' ], definitionsOnly: [ '_shared/**' ] },
	messages: { dir: 'messages' },
	output: { dir: 'out' }
}

/**
 * Runs the generator against a throwaway project.
 *
 * @param {object} files - Project files.
 * @param {object} [overrides] - Config overrides.
 * @param {object} [options] - Run options.
 * @returns {Promise<object>} Root and result.
 */
async function generate( files, overrides = {}, options = {} ) {
	const root = await project( files )
	const config = await resolveConfig( { ...BASE_CONFIG, ...overrides }, root )
	const result = await run( config, options )
	return { root, result }
}

test( 'path templates expand every token', () => {
	const path = 'experiments/open-data.md'
	assert.equal( applyPathTemplate( '%locale%/%path%', path, 'he' ), 'he/experiments/open-data.md' )
	assert.equal( applyPathTemplate( '%locale%_%name%%ext%', path, 'he' ), 'he_open-data.md' )
	assert.equal(
		applyPathTemplate( '%dir%/%name%.%locale%%ext%', path, 'he' ),
		'experiments/open-data.he.md'
	)
} )

test( 'an empty %dir% does not leave a stray separator', () => {
	assert.equal( applyPathTemplate( '%locale%/%dir%/%name%%ext%', 'about.md', 'fr' ), 'fr/about.md' )
} )

test( 'glob matching handles the definitions-only patterns', () => {
	assert.equal( matchesAny( '_shared/common.md', [ '_shared/**' ] ), true )
	assert.equal( matchesAny( 'experiments/open-data.md', [ '_shared/**' ] ), false )
	assert.equal( matchesAny( 'a/_draft.md', [ '**/_*' ] ), true )
	assert.equal( matchesAny( 'a/b.md', [ '**/_*' ] ), false )
} )

test( 'an end-to-end run extracts catalogues and generates the source locale', async () => {
	const { root, result } = await generate( {
		'src-content/about.md': '# ::[title](Access open data)\n'
	} )
	assert.equal( result.diagnostics.hasErrors, false )

	const english = JSON.parse( await readFile( join( root, 'messages/en.json' ), 'utf-8' ) )
	assert.equal( english[ 'content-title' ], 'Access open data' )

	const page = await readFile( join( root, 'out/en/about.md' ), 'utf-8' )
	// sourceFile carries the config-relative source directory, so that a reader
	// of a generated file knows exactly where to go and edit it.
	assert.match(
		page,
		/^---\ni18nGenerated: true\nsourceFile: src-content\/about\.md\n---\n\n# Access open data\n$/
	)
	await rm( root, { recursive: true, force: true } )
} )

test( 'without locales.include, every catalogue on disk is generated', async () => {
	const { root, result } = await generate( {
		'src-content/about.md': '# :message[Title]{#title}\n',
		'messages/fr.json': JSON.stringify( { 'content-title': 'Titre' } ),
		'messages/he.json': JSON.stringify( { 'content-title': 'כותרת' } )
	} )
	assert.deepEqual( result.locales.sort(), [ 'en', 'fr', 'he' ] )
	assert.match( await readFile( join( root, 'out/fr/about.md' ), 'utf-8' ), /# Titre/ )
	assert.match( await readFile( join( root, 'out/he/about.md' ), 'utf-8' ), /# כותרת/ )
	await rm( root, { recursive: true, force: true } )
} )

test( 'locales.include filters what is generated, never what is read', async () => {
	// Catalan is generated; Spanish is not — but Spanish is still read, because
	// it sits in Catalan's fallback chain. Filtering at read time would silently
	// send a Catalan reader straight to English.
	const { root, result } = await generate( {
		'src-content/about.md': '# ::[title](Title)\n\n::[body](Body)\n',
		'messages/es.json': JSON.stringify( { 'content-title': 'Título', 'content-body': 'Cuerpo' } ),
		'messages/ca.json': JSON.stringify( { 'content-title': 'Títol' } )
	}, {
		locales: { include: [ 'ca' ], fallback: { ca: [ 'ca', 'es', 'en' ] } }
	} )
	assert.deepEqual( result.locales, [ 'en', 'ca' ] )
	assert.deepEqual( result.excludedLocales, [ 'es' ] )
	const outputLocales = await readdir( join( root, 'out' ) )
	assert.deepEqual( outputLocales.sort(), [ 'ca', 'en' ] )
	assert.match( await readFile( join( root, 'out/ca/about.md' ), 'utf-8' ), /Cuerpo/ )
	await rm( root, { recursive: true, force: true } )
} )

test( 'locales.include may be a JSON file or a module, resolved from the config', async () => {
	const files = {
		'src-content/about.md': '# ::[title](Title)\n',
		'messages/fr.json': JSON.stringify( { 'content-title': 'Titre' } ),
		'messages/de.json': JSON.stringify( { 'content-title': 'Titel' } ),
		'config/locales.json': JSON.stringify( [ 'fr' ] ),
		'config/locales.mjs': 'export default [ "de" ]\n'
	}
	const fromJson = await generate( files, { locales: { include: './config/locales.json' } } )
	assert.deepEqual( fromJson.result.locales, [ 'en', 'fr' ] )
	const fromModule = await generate( files, { locales: { include: './config/locales.mjs' } } )
	assert.deepEqual( fromModule.result.locales, [ 'en', 'de' ] )
	await rm( fromJson.root, { recursive: true, force: true } )
	await rm( fromModule.root, { recursive: true, force: true } )
} )

test( 'the allowlist and the threshold both apply', async () => {
	const { result } = await generate( {
		'src-content/about.md': '# ::[title](Title)\n\n::[body](Body)\n',
		'messages/fr.json': JSON.stringify( { 'content-title': 'Titre' } ),
		'messages/de.json': JSON.stringify( { 'content-title': 'Titel', 'content-body': 'Text' } ),
		'messages/it.json': JSON.stringify( { 'content-title': 'Titolo', 'content-body': 'Testo' } )
	}, { locales: { include: [ 'fr', 'de' ], minTranslatedPercent: 100 } } )
	// it: not listed. fr: listed, but half translated. de: listed and complete.
	assert.deepEqual( result.excludedLocales, [ 'it' ] )
	assert.deepEqual( result.skipped, [ { locale: 'fr', path: 'about.md', percent: 50 } ] )
	assert.deepEqual( result.locales, [ 'en', 'de', 'fr' ] )
} )

test( 'a run is idempotent', async () => {
	const files = {
		'src-content/about.md': '# :message[Title]{#title}\n',
		'messages/fr.json': JSON.stringify( { 'content-title': 'Titre' } )
	}
	const { root } = await generate( files )
	const first = await readFile( join( root, 'out/fr/about.md' ), 'utf-8' )
	const config = await resolveConfig( BASE_CONFIG, root )
	await run( config )
	assert.equal( await readFile( join( root, 'out/fr/about.md' ), 'utf-8' ), first )
	await rm( root, { recursive: true, force: true } )
} )

test( 'a removed translation removes its generated file', async () => {
	const { root } = await generate( {
		'src-content/about.md': '# :message[Title]{#title}\n',
		'messages/fr.json': JSON.stringify( { 'content-title': 'Titre' } )
	} )
	assert.ok( ( await readdir( join( root, 'out' ) ) ).includes( 'fr' ) )

	await rm( join( root, 'messages/fr.json' ) )
	const config = await resolveConfig( BASE_CONFIG, root )
	await run( config )
	assert.equal( ( await readdir( join( root, 'out' ) ) ).includes( 'fr' ), false )
	await rm( root, { recursive: true, force: true } )
} )

test( 'hand-authored output is never overwritten', async () => {
	const authored = '# Written by a person\n'
	const { root, result } = await generate( {
		'src-content/about.md': '# :message[Generated]{#title}\n',
		'out/en/about.md': authored
	} )
	assert.equal( result.diagnostics.hasErrors, true )
	assert.match(
		result.diagnostics.errors.map( ( entry ) => entry.message ).join( '\n' ),
		/refusing to overwrite/
	)
	assert.equal( await readFile( join( root, 'out/en/about.md' ), 'utf-8' ), authored )
	await rm( root, { recursive: true, force: true } )
} )

test( 'imported content is identified as such when it collides', async () => {
	const { root, result } = await generate( {
		'src-content/about.md': '# :message[Generated]{#title}\n',
		'out/en/about.md': '---\nremoteImport: true\n---\n\n# Imported\n'
	} )
	assert.match(
		result.diagnostics.errors.map( ( entry ) => entry.message ).join( '\n' ),
		/owned by exactly one generator/
	)
	await rm( root, { recursive: true, force: true } )
} )

test( 'a stripped marker is still owned via the manifest', async () => {
	const { root } = await generate( {
		'src-content/about.md': '# :message[Title]{#title}\n'
	} )
	// Simulate someone deleting the frontmatter marker by hand.
	await writeFile( join( root, 'out/en/about.md' ), '# Title\n', 'utf-8' )
	const config = await resolveConfig( BASE_CONFIG, root )
	const result = await run( config )
	assert.equal( result.diagnostics.hasErrors, false, 'manifest should still claim the file' )
	await rm( root, { recursive: true, force: true } )
} )

test( 'a deleted manifest still finds files via the marker', async () => {
	const { root } = await generate( {
		'src-content/about.md': '# :message[Title]{#title}\n'
	} )
	await rm( join( root, '.banana-content-manifest.json' ) )
	const config = await resolveConfig( BASE_CONFIG, root )
	const result = await run( config )
	assert.equal( result.diagnostics.hasErrors, false, 'marker should still claim the file' )
	assert.equal( result.removed, 1 )
	await rm( root, { recursive: true, force: true } )
} )

test( 'the threshold skips a locale and says so', async () => {
	const { root, result } = await generate( {
		'src-content/about.md': [
			'# :message[Title]{#title}',
			'',
			':message[Body]{#body}',
			''
		].join( '\n' ),
		'messages/fr.json': JSON.stringify( { 'content-title': 'Titre' } )
	}, { locales: { minTranslatedPercent: 80 } } )

	assert.deepEqual( result.skipped, [ { locale: 'fr', path: 'about.md', percent: 50 } ] )
	assert.equal( ( await readdir( join( root, 'out' ) ) ).includes( 'fr' ), false )
	await rm( root, { recursive: true, force: true } )
} )

test( 'a cross-file shared definition resolves and its file emits nothing', async () => {
	const { root, result } = await generate( {
		'src-content/_shared/common.md':
			':::messages\n:message[Read more on $1]{#shared-more}\n:::\n',
		'src-content/about.md':
			'::card{text=":message{#shared-more 1=\'Meta-Wiki\'}"}\n'
	} )
	assert.equal( result.diagnostics.hasErrors, false )
	assert.match(
		await readFile( join( root, 'out/en/about.md' ), 'utf-8' ),
		/text="Read more on Meta-Wiki"/
	)
	assert.equal( ( await readdir( join( root, 'out/en' ) ) ).includes( '_shared' ), false )
	await rm( root, { recursive: true, force: true } )
} )

test( 'an orphaned translation is warned about, never deleted', async () => {
	const { root, result } = await generate( {
		'src-content/about.md': '# :message[Title]{#title}\n',
		'messages/fr.json': JSON.stringify( {
			'content-title': 'Titre',
			'content-renamed-away': 'Orphelin'
		} )
	} )
	assert.match(
		result.diagnostics.warnings.map( ( entry ) => entry.message ).join( '\n' ),
		/orphaned translation/
	)
	const french = JSON.parse( await readFile( join( root, 'messages/fr.json' ), 'utf-8' ) )
	assert.equal( french[ 'content-renamed-away' ], 'Orphelin' )
	await rm( root, { recursive: true, force: true } )
} )

test( '--check writes nothing, and reports every file that would change', async () => {
	const { root, result } = await generate(
		{ 'src-content/about.md': '# :message[Title]{#title}\n' },
		{},
		{ check: true }
	)
	await assert.rejects( () => readFile( join( root, 'messages/en.json' ), 'utf-8' ) )
	await assert.rejects( () => readFile( join( root, 'out/en/about.md' ), 'utf-8' ) )
	const stale = result.stale.map( ( entry ) => entry.path ).sort()
	assert.deepEqual( stale, [ '.banana-content-manifest.json', 'messages/en.json', 'out/en/about.md' ] )
	assert.equal( result.diagnostics.hasErrors, true )
	await rm( root, { recursive: true, force: true } )
} )

test( '--check passes on an up-to-date, fully documented project', async () => {
	const { root } = await generate( { 'src-content/about.md': '# ::[title](Title)\n' } )
	await writeQqq( root, { 'content-title': 'Page heading.' } )
	const config = await resolveConfig( BASE_CONFIG, root )
	const result = await run( config, { check: true } )
	assert.deepEqual( result.diagnostics.errors, [] )
	await rm( root, { recursive: true, force: true } )
} )

test( '--check fails when the English source changed but en.json did not', async () => {
	const { root } = await generate( { 'src-content/about.md': '# ::[title](Title)\n' } )
	await writeQqq( root, { 'content-title': 'Page heading.' } )
	await writeFile( join( root, 'src-content/about.md' ), '# ::[title](A new title)\n', 'utf-8' )
	const config = await resolveConfig( BASE_CONFIG, root )
	const result = await run( config, { check: true } )
	const stale = result.stale.map( ( entry ) => entry.path ).sort()
	assert.deepEqual( stale, [ 'messages/en.json', 'out/en/about.md' ] )
	assert.match( result.diagnostics.errors[ 0 ].message, /out of date/ )
	await rm( root, { recursive: true, force: true } )
} )

test( '--check reports a generated file whose source is gone', async () => {
	const { root } = await generate( {
		'src-content/about.md': '# ::[title](Title)\n',
		'src-content/gone.md': '# ::[gone](Gone)\n'
	} )
	await writeQqq( root, { 'content-title': 'Page heading.' } )
	await rm( join( root, 'src-content/gone.md' ) )
	const config = await resolveConfig( BASE_CONFIG, root )
	const result = await run( config, { check: true } )
	assert.ok(
		result.stale.some( ( entry ) => entry.path === 'out/en/gone.md' && /is gone/.test( entry.reason ) )
	)
	await rm( root, { recursive: true, force: true } )
} )

test( 'an error anywhere means nothing is written', async () => {
	const { root, result } = await generate( {
		'src-content/about.md': ':message{#nowhere-at-all}\n'
	} )
	assert.equal( result.diagnostics.hasErrors, true )
	await assert.rejects( () => readFile( join( root, 'messages/en.json' ), 'utf-8' ) )
	await rm( root, { recursive: true, force: true } )
} )

test( 'a custom fallback chain is honoured', async () => {
	const { root } = await generate( {
		'src-content/about.md': [
			'# :message[Title]{#title}',
			'',
			':message[Body]{#body}',
			''
		].join( '\n' ),
		'messages/es.json': JSON.stringify( {
			'content-title': 'Título', 'content-body': 'Cuerpo'
		} ),
		'messages/ca.json': JSON.stringify( { 'content-title': 'Títol' } )
	}, { locales: { fallback: { ca: [ 'ca', 'es', 'en' ] } } } )

	const catalan = await readFile( join( root, 'out/ca/about.md' ), 'utf-8' )
	assert.match( catalan, /# Títol/ )
	// Missing in Catalan, so it comes from Spanish rather than English.
	assert.match( catalan, /Cuerpo/ )
	await rm( root, { recursive: true, force: true } )
} )

test( 'missing qqq keys get a placeholder, and are listed', async () => {
	const { root, result } = await generate( {
		'src-content/about.md': '# ::[title](Title)\n\n::[intro](Intro)\n'
	} )
	assert.deepEqual( result.documentation.added, [ 'content-intro', 'content-title' ] )
	const qqq = JSON.parse( await readFile( join( root, 'messages/qqq.json' ), 'utf-8' ) )
	assert.equal( qqq[ 'content-title' ], 'Content page message' )
	assert.equal( qqq[ 'content-intro' ], 'Content page message' )
	await rm( root, { recursive: true, force: true } )
} )

test( 'a hand-written qqq is never overwritten, and its metadata is kept', async () => {
	const { root } = await generate( { 'src-content/about.md': '# ::[title](Title)\n' } )
	await writeQqq( root, { 'content-title': 'Written by a person.', 'content-renamed': 'Old.' } )
	await writeFile(
		join( root, 'src-content/about.md' ), '# ::[title](Title)\n\n::[intro](Intro)\n', 'utf-8'
	)
	const config = await resolveConfig( BASE_CONFIG, root )
	const result = await run( config )
	const qqq = JSON.parse( await readFile( join( root, 'messages/qqq.json' ), 'utf-8' ) )
	assert.deepEqual( qqq[ '@metadata' ], { authors: [ 'A writer' ] } )
	assert.equal( qqq[ 'content-title' ], 'Written by a person.' )
	assert.equal( qqq[ 'content-intro' ], 'Content page message' )
	// An orphan is reported, never deleted: it may be a rename awaiting a fix.
	assert.equal( qqq[ 'content-renamed' ], 'Old.' )
	assert.match(
		result.diagnostics.warnings.map( ( entry ) => entry.message ).join( '\n' ),
		/orphaned documentation/
	)
	await rm( root, { recursive: true, force: true } )
} )

test( 'a fully documented qqq.json is left byte-for-byte alone', async () => {
	const { root } = await generate( { 'src-content/about.md': '# ::[title](Title)\n' } )
	// Deliberately unsorted: a human's ordering must survive a run.
	const handWritten = '{\n  "content-title": "H1.",\n  "@metadata": {}\n}\n'
	await writeFile( join( root, 'messages/qqq.json' ), handWritten, 'utf-8' )
	const config = await resolveConfig( BASE_CONFIG, root )
	await run( config )
	assert.equal( await readFile( join( root, 'messages/qqq.json' ), 'utf-8' ), handWritten )
	await rm( root, { recursive: true, force: true } )
} )

test( '--check fails on a placeholder or missing qqq entry', async () => {
	const { root } = await generate( { 'src-content/about.md': '# ::[title](Title)\n' } )
	// The run above added a placeholder; nobody replaced it.
	const config = await resolveConfig( BASE_CONFIG, root )
	const placeholder = await run( config, { check: true } )
	assert.match(
		placeholder.diagnostics.errors.map( ( entry ) => entry.message ).join( '\n' ),
		/"content-title" still has the placeholder documentation/
	)

	await writeQqq( root, {} )
	const missing = await run( config, { check: true } )
	assert.match(
		missing.diagnostics.errors.map( ( entry ) => entry.message ).join( '\n' ),
		/"content-title" has no documentation/
	)
	// --check never writes, so the entry is still missing afterwards.
	const qqq = JSON.parse( await readFile( join( root, 'messages/qqq.json' ), 'utf-8' ) )
	assert.equal( qqq[ 'content-title' ], undefined )
	await rm( root, { recursive: true, force: true } )
} )

test( 'inline documentation mode generates qqq.json from qqq attributes', async () => {
	const { root, result } = await generate(
		{ 'src-content/about.md': '# ::[title qqq=\'Page H1.\'](Title)\n' },
		{ messages: { dir: 'messages', documentation: 'inline' } }
	)
	assert.equal( result.diagnostics.hasErrors, false )
	const qqq = JSON.parse( await readFile( join( root, 'messages/qqq.json' ), 'utf-8' ) )
	assert.equal( qqq[ 'content-title' ], 'Page H1.' )
	await rm( root, { recursive: true, force: true } )
} )

test( 'a translation containing an MDC component is an error', async () => {
	const { result } = await generate( {
		'src-content/about.md': '# ::[title](Title)\n',
		'messages/fr.json': JSON.stringify( { 'content-title': 'Titre :icon{name="x"}' } )
	} )
	assert.match(
		result.diagnostics.errors.map( ( entry ) => entry.message ).join( '\n' ),
		/MDC inline component/
	)
} )

test( 'an error found while rendering leaves even the catalogues unwritten', async () => {
	// Before the in-memory rewrite, en.json was written before rendering began.
	const { root, result } = await generate( {
		'src-content/about.md': '# ::[title](Title)\n',
		'out/en/about.md': '# Hand-authored\n'
	} )
	assert.equal( result.diagnostics.hasErrors, true )
	await assert.rejects( () => readFile( join( root, 'messages/en.json' ), 'utf-8' ) )
	await rm( root, { recursive: true, force: true } )
} )

test( 'keys are global: a definition in one file serves a reference in another', async () => {
	const { root, result } = await generate( {
		'src-content/_shared/common.md': '::define[read-more-on](Read more on $1)\n',
		'src-content/a.md': '::[read-more-on 1=\'Wikidata\']\n',
		'src-content/b/c.md': '::[read-more-on 1=\'Meta-Wiki\']\n'
	} )
	assert.equal( result.diagnostics.hasErrors, false )
	assert.equal( result.messageCount, 1 )
	assert.match( await readFile( join( root, 'out/en/a.md' ), 'utf-8' ), /Read more on Wikidata/ )
	assert.match( await readFile( join( root, 'out/en/b/c.md' ), 'utf-8' ), /Read more on Meta-Wiki/ )
	await rm( root, { recursive: true, force: true } )
} )

test( 'an empty prefix stores keys exactly as written', async () => {
	const { root } = await generate(
		{ 'src-content/about.md': '# ::[projects-heading](Wikimedia projects)\n' },
		{ keys: { prefix: '' } }
	)
	const english = JSON.parse( await readFile( join( root, 'messages/en.json' ), 'utf-8' ) )
	assert.equal( english[ 'projects-heading' ], 'Wikimedia projects' )
	await rm( root, { recursive: true, force: true } )
} )
