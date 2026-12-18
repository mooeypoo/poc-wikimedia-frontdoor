/**
 * The runner: source files in, catalogues and per-locale output files out.
 *
 * Ordering is deliberate. Everything — catalogues, documentation additions,
 * every locale's output — is parsed, validated, and rendered into memory before
 * a single file is touched, so that an error means nothing was written rather
 * than a half-applied run. The same in-memory result is what `--check` compares
 * against the files on disk to detect drift.
 */

import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, join, relative } from 'node:path'
import { Diagnostics } from '../core/diagnostics.js'
import { parseSource } from '../core/source.js'
import { buildCatalog, translatedPercent } from '../core/catalog.js'
import { messageTextProblems } from '../core/messageText.js'
import { createResolver, mergeChain, renderSource, warnOnDiscouragedMagicWords } from '../core/render.js'
import { findSources, applyPathTemplate, matchesAny } from './files.js'
import {
	readTranslations, readDocumentationCatalog, readIfExists, serializeCatalog
} from './catalogFiles.js'
import { findOwned, findCollisions, wipe, writeManifest, serializeManifest } from './ownership.js'

/** Note stamped into the generated manifest. */
const MANIFEST_NOTE = 'GENERATED FILE - DO NOT EDIT BY HAND. Every file listed here is owned by ' +
	'@wikimedia/banana-content and is deleted and rewritten on each run.'

/** Note stamped into a documentation catalogue the generator creates in catalog mode. */
const DOCUMENTATION_CATALOGUE_NOTE = 'Translator documentation (qqq) for the content messages. ' +
	'Edited by hand: @wikimedia/banana-content only adds missing keys, with a placeholder ' +
	'that must be replaced with real documentation before merging.'

/** What `--check` reports for each file that no longer matches its inputs. */
const STALE_MESSAGE = 'out of date — re-run the generator and commit the result'

/**
 * Note stamped into generated catalogues.
 *
 * Takes the config-relative source directory, never the absolute one: an
 * absolute path here would differ per machine and break reproducibility.
 *
 * @param {string} sourceDir - Source directory as the config named it.
 * @returns {string}
 */
function catalogNote( sourceDir ) {
	return 'GENERATED FILE - DO NOT EDIT BY HAND. Extracted from ' +
		`${ sourceDir }/ by @wikimedia/banana-content; edit the source text there and ` +
		're-run the generator.'
}

/**
 * Provenance path recorded in a generated file, relative to the project.
 *
 * @param {string} sourceDir - Config-relative source directory.
 * @param {string} relativePath - Path relative to that directory.
 * @returns {string}
 */
function provenancePath( sourceDir, relativePath ) {
	return sourceDir ? `${ sourceDir }/${ relativePath }` : relativePath
}

/**
 * Plans the catalogue writes, and in catalog documentation mode works out which
 * keys need a qqq placeholder.
 *
 * In catalog mode `qqq.json` is hand-edited, so it is only rewritten when keys
 * are added to it. Existing values and its `@metadata` are kept as they are, and
 * keys no source defines any more are left in place and reported as orphans.
 *
 * @param {object} config - Resolved config.
 * @param {object} catalog - Result of `buildCatalog`.
 * @param {Diagnostics} diagnostics - Problem sink.
 * @param {boolean} check - Whether this is a `--check` run.
 * @returns {Promise<{ writes: { path: string, content: string, compare: boolean }[],
 *   documentation: { added: string[], placeholders: string[] },
 *   documentationErrors: { location: string, message: string }[] }>} Planned
 *   writes; `compare` is false for documentation additions, which `--check`
 *   reports as `documentationErrors` rather than as drift. Those errors are
 *   returned, not recorded, so that `--check` can report them together with
 *   every stale file instead of stopping at the first class of problem.
 */
async function planCatalogs( config, catalog, diagnostics, check ) {
	const { dir, sourceLocale, documentationLocale, indent, documentation: mode } = config.messages
	const note = catalogNote( config.source.relativeDir )
	const sourcePath = join( dir, `${ sourceLocale }.json` )
	const documentationPath = join( dir, `${ documentationLocale }.json` )
	const writes = [ {
		path: sourcePath,
		content: serializeCatalog( catalog.messages, { note }, indent ),
		compare: true
	} ]
	const documentation = { added: [], placeholders: [] }
	const documentationErrors = []

	if ( mode === 'inline' ) {
		writes.push( {
			path: documentationPath,
			content: serializeCatalog( catalog.documentation, { note }, indent ),
			compare: true
		} )
		return { writes, documentation, documentationErrors }
	}

	const placeholder = config.messages.documentationPlaceholder
	const existing = await readDocumentationCatalog( documentationPath )
	const entries = new Map( existing?.entries ?? [] )
	const location = relative( config.configDir, documentationPath )

	for ( const key of [ ...catalog.messages.keys() ].sort() ) {
		if ( !entries.has( key ) ) {
			documentation.added.push( key )
			entries.set( key, placeholder )
		} else if ( entries.get( key ) === placeholder ) {
			documentation.placeholders.push( key )
		}
	}
	for ( const key of entries.keys() ) {
		if ( !catalog.messages.has( key ) ) {
			diagnostics.warn(
				location,
				`"${ key }" is documented but no source file defines it (orphaned documentation, ` +
				'likely a renamed key) — left untouched'
			)
		}
	}

	if ( check ) {
		// CI must not let an undocumented message through: a missing entry means
		// the generator was not re-run, a placeholder means nobody wrote the docs.
		for ( const key of documentation.added ) {
			documentationErrors.push( {
				location,
				message: `"${ key }" has no documentation — re-run the generator to add a ` +
					'placeholder, then replace it with real documentation'
			} )
		}
		for ( const key of documentation.placeholders ) {
			documentationErrors.push( {
				location,
				message: `"${ key }" still has the placeholder documentation "${ placeholder }" — ` +
					'replace it with real documentation before merging'
			} )
		}
	} else {
		for ( const key of documentation.placeholders ) {
			diagnostics.warn(
				location,
				`"${ key }" still has the placeholder documentation "${ placeholder }"`
			)
		}
	}

	if ( documentation.added.length > 0 ) {
		writes.push( {
			path: documentationPath,
			content: serializeCatalog(
				entries, existing?.metadata ?? { note: DOCUMENTATION_CATALOGUE_NOTE }, indent
			),
			compare: false
		} )
	}
	return { writes, documentation, documentationErrors }
}

/**
 * Checks translator-owned catalogues: orphaned keys and discouraged magic words
 * are warnings; markup that is not allowed in a message is an error, because a
 * translated string reaches the page exactly as an author's does.
 *
 * @param {object} config - Resolved config.
 * @param {Record<string, Record<string, string>>} translations - Messages by locale.
 * @param {object} catalog - Result of `buildCatalog`.
 * @param {Diagnostics} diagnostics - Problem sink.
 * @returns {void}
 */
function checkTranslations( config, translations, catalog, diagnostics ) {
	const textOptions = { markerName: config.marker.name, shorthand: config.marker.shorthand }
	for ( const [ locale, messages ] of Object.entries( translations ) ) {
		warnOnDiscouragedMagicWords( locale, messages, diagnostics )
		for ( const [ key, value ] of Object.entries( messages ) ) {
			if ( !catalog.definitions.has( key ) ) {
				diagnostics.warn(
					`${ locale }.json`,
					`"${ key }" is not defined by any source file (orphaned translation, likely a ` +
					'renamed key) — left untouched'
				)
			}
			for ( const problem of messageTextProblems( value, textOptions ) ) {
				diagnostics.error( `${ locale }.json`, `"${ key }" ${ problem }` )
			}
		}
	}
}

/**
 * Compares planned output against the files on disk, for `--check`.
 *
 * @param {object} config - Resolved config.
 * @param {object} plan - What a real run would write.
 * @param {{ path: string, content: string, compare: boolean }[]} plan.catalogWrites - Catalogues.
 * @param {{ outputPath: string, content: string }[]|null} plan.outputs - Generated files,
 *   or null when outputs are not part of this run.
 * @param {Set<string>|null} plan.owned - Files currently owned by the generator.
 * @returns {Promise<{ path: string, reason: string }[]>} Stale files.
 */
async function findStale( config, { catalogWrites, outputs, owned } ) {
	const stale = []
	const fromRoot = ( path ) => relative( config.configDir, path )

	for ( const { path, content, compare } of catalogWrites ) {
		if ( compare && await readIfExists( path ) !== content ) {
			stale.push( { path: fromRoot( path ), reason: STALE_MESSAGE } )
		}
	}
	if ( !outputs ) {
		return stale
	}

	const planned = new Set()
	for ( const { outputPath, content } of outputs ) {
		planned.add( outputPath )
		const absolute = join( config.output.dir, outputPath )
		if ( await readIfExists( absolute ) !== content ) {
			stale.push( { path: fromRoot( absolute ), reason: STALE_MESSAGE } )
		}
	}
	for ( const outputPath of owned ) {
		const absolute = join( config.output.dir, outputPath )
		if ( !planned.has( outputPath ) && await readIfExists( absolute ) !== null ) {
			stale.push( {
				path: fromRoot( absolute ),
				reason: 'generated file whose source or locale is gone — re-run the generator to remove it'
			} )
		}
	}
	if ( config.ownership.manifest ) {
		const manifest = serializeManifest( [ ...planned ], MANIFEST_NOTE )
		if ( await readIfExists( config.ownership.manifest ) !== manifest ) {
			stale.push( { path: fromRoot( config.ownership.manifest ), reason: STALE_MESSAGE } )
		}
	}
	return stale
}

/**
 * Runs the generator.
 *
 * @param {object} config - Resolved config.
 * @param {object} [options] - Run options.
 * @param {boolean} [options.extractOnly] - Write catalogues only.
 * @param {boolean} [options.generateOnly] - Write output files only.
 * @param {boolean} [options.check] - Validate, and fail if anything on disk is
 *   out of date with its inputs; write nothing.
 * @returns {Promise<object>} Result summary and diagnostics. `documentation.added`
 *   lists keys given a qqq placeholder; `excludedLocales` lists catalogues found
 *   but not generated because of `locales.include`.
 */
export async function run( config, options = {} ) {
	const { extractOnly = false, generateOnly = false, check = false } = options
	const diagnostics = new Diagnostics()
	const result = {
		diagnostics,
		written: [],
		removed: 0,
		skipped: [],
		excludedLocales: [],
		locales: [],
		documentation: { added: [], placeholders: [] },
		stale: []
	}

	// ---- parse every source file -----------------------------------------
	const relativePaths = await findSources( config.source )
	if ( relativePaths.length === 0 ) {
		diagnostics.error( config.source.dir, 'no source files matched' )
		return result
	}

	const sources = []
	for ( const relativePath of relativePaths ) {
		const text = await readIfExists( join( config.source.dir, relativePath ) )
		sources.push( parseSource( text, {
			path: relativePath,
			format: config.format,
			marker: config.marker,
			keys: config.keys,
			definitionsOnly: matchesAny( relativePath, config.source.definitionsOnly )
		} ) )
	}

	const catalog = buildCatalog( sources, {
		documentation: config.messages.documentation,
		markerName: config.marker.name,
		shorthand: config.marker.shorthand
	} )
	diagnostics.absorb( catalog.diagnostics )
	if ( diagnostics.hasErrors ) {
		return result
	}
	result.messageCount = catalog.messages.size

	// ---- plan catalogues --------------------------------------------------
	const { writes: catalogWrites, documentation, documentationErrors } = await planCatalogs(
		config, catalog, diagnostics, check
	)
	result.documentation = documentation

	// ---- read translations, then render everything into memory -----------
	let outputs = null
	let owned = null
	if ( !extractOnly ) {
		// Every catalogue on disk is read — even locales `locales.include` will
		// not generate — because they may sit in another locale's fallback chain.
		const translations = await readTranslations( {
			dir: config.messages.dir,
			sourceLocale: config.messages.sourceLocale,
			documentationLocale: config.messages.documentationLocale
		} )
		checkTranslations( config, translations, catalog, diagnostics )

		const byLocale = {
			[ config.messages.sourceLocale ]: Object.fromEntries( catalog.messages ),
			...translations
		}
		const include = config.locales.include
		const generated = []
		for ( const locale of Object.keys( translations ) ) {
			if ( include && !include.has( locale ) ) {
				result.excludedLocales.push( locale )
			} else {
				generated.push( locale )
			}
		}
		result.locales = [ config.messages.sourceLocale, ...generated ]

		outputs = []
		for ( const source of sources ) {
			if ( source.definitionsOnly ) {
				continue
			}
			for ( const locale of result.locales ) {
				if ( locale !== config.messages.sourceLocale ) {
					const percent = translatedPercent( source, byLocale[ locale ] )
					if ( percent < config.locales.minTranslatedPercent ) {
						result.skipped.push( {
							locale, path: source.path, percent: Math.round( percent )
						} )
						diagnostics.warn(
							`${ locale }/${ source.path }`,
							`${ Math.round( percent ) }% translated, below the ` +
							`${ config.locales.minTranslatedPercent }% threshold — not generated`
						)
						continue
					}
				}

				const chain = config.locales.fallback( locale )
				const resolve = createResolver( locale, mergeChain( chain, byLocale ) )
				const rendered = renderSource( source, {
					resolve,
					format: config.format,
					markerName: config.marker.name,
					shorthand: config.marker.shorthand,
					locale
				} )
				diagnostics.absorb( rendered.diagnostics )

				const template = config.output.overrides?.[ source.path ] ?? config.output.path
				const outputPath = applyPathTemplate( template, source.path, locale )
				const metadata = config.format.envelope && config.ownership.marker ?
						{
							...source.metadata,
							[ config.ownership.marker ]: true,
							sourceFile: provenancePath( config.source.relativeDir, source.path )
						} :
					source.metadata
				const content = config.format.envelope ?
						config.format.envelope.serialize( metadata, rendered.body ) :
					rendered.body

				outputs.push( { outputPath, content } )
			}
		}
		if ( diagnostics.hasErrors ) {
			return result
		}

		// ---- refuse to clobber anything we cannot prove we own -----------
		owned = await findOwned( {
			dir: config.output.dir,
			manifestPath: config.ownership.manifest,
			envelope: config.format.envelope,
			markerField: config.ownership.marker
		} )
		const collisions = await findCollisions( {
			dir: config.output.dir,
			planned: outputs.map( ( entry ) => entry.outputPath ),
			owned,
			envelope: config.format.envelope
		} )
		for ( const collision of collisions ) {
			diagnostics.error( collision.path, collision.reason )
		}
	}
	if ( diagnostics.hasErrors ) {
		return result
	}

	// ---- check: compare with disk, write nothing --------------------------
	if ( check ) {
		result.stale = await findStale( config, {
			catalogWrites: generateOnly ? [] : catalogWrites,
			outputs,
			owned
		} )
		for ( const entry of result.stale ) {
			diagnostics.error( entry.path, entry.reason )
		}
		for ( const entry of documentationErrors ) {
			diagnostics.error( entry.location, entry.message )
		}
		return result
	}

	// ---- write --------------------------------------------------------------
	if ( !generateOnly ) {
		for ( const { path, content } of catalogWrites ) {
			if ( await readIfExists( path ) !== content ) {
				await mkdir( dirname( path ), { recursive: true } )
				await writeFile( path, content, 'utf-8' )
				result.written.push( path )
			}
		}
	}
	if ( outputs ) {
		result.removed = await wipe( config.output.dir, owned )
		for ( const { outputPath, content } of outputs ) {
			const absolute = join( config.output.dir, outputPath )
			await mkdir( dirname( absolute ), { recursive: true } )
			await writeFile( absolute, content, 'utf-8' )
			result.written.push( absolute )
		}
		await writeManifest(
			config.ownership.manifest,
			outputs.map( ( entry ) => entry.outputPath ),
			MANIFEST_NOTE
		)
	}

	return result
}
