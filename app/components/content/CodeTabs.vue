<script setup lang="ts">
import { CdxTab, CdxTabs } from '@wikimedia/codex'
import type { PropType, VNode } from 'vue'

/**
 * Registration payload from a child {@link CodeTab} for one framed panel.
 */
interface CodeTabRegistration {
	name: string
	label: string
	content: () => VNode[]
}

/**
 * Markdown tabbed code module: Codex {@link CdxTabs} with `framed`, fed by
 * nested `:::code-tab` children via provide/inject (MDC cannot nest `CdxTab`
 * as direct slot children of `CdxTabs`).
 *
 * Each panel has an always-visible copy button in the top corner of its code.
 * It copies only the code in that panel (so, the active tab) and skips lines
 * marked as removed in a Shiki diff. Panels are pinned `dir="ltr"` like
 * {@link CodeBlock}, since code is inherently LTR.
 *
 * @see ARCHITECTURE.md → Markdown content pages → Code tabs
 * @see docs/TECH_DECISIONS.md → Framed code tabs
 */
const tabs = ref<CodeTabRegistration[]>( [] )

/** How long the "Copied" confirmation stays visible, in milliseconds. */
const COPIED_FEEDBACK_MS = 2000

/** Name of the tab whose code was just copied, or null when nothing was. */
const copiedTabName = ref<string | null>( null )

let copiedTimer: ReturnType<typeof setTimeout> | null = null

/**
 * Derives a stable, URL-safe tab `name` from a visible label.
 *
 * @param {string} label - Visible tab label from Markdown
 * @returns {string} Base tab name for {@link CdxTab}
 */
function deriveTabName( label: string ): string {
	const slug = label
		.trim()
		.toLowerCase()
		.replace( /[^a-z0-9]+/g, '-' )
		.replace( /^-+|-+$/g, '' )

	return slug.length > 0 ? slug : 'tab'
}

/**
 * Registers a code tab panel from a child {@link CodeTab}.
 *
 * @param {{ label: string, content: () => VNode[] }} registration - Tab label and panel render function
 */
function registerTab( registration: {
	label: string
	content: () => VNode[]
} ) {
	if ( tabs.value.some( ( existingTab ) => existingTab.label === registration.label ) ) {
		return
	}

	const baseName = deriveTabName( registration.label )
	let name = baseName
	let suffix = 2

	while ( tabs.value.some( ( existingTab ) => existingTab.name === name ) ) {
		name = `${ baseName }-${ suffix }`
		suffix += 1
	}

	tabs.value.push( {
		name,
		label: registration.label,
		content: registration.content
	} )
}

/**
 * Renders slot content captured from a {@link CodeTab} child inside a {@link CdxTab} panel.
 */
const CodeTabPanel = defineComponent( {
	name: 'CodeTabPanel',
	props: {
		render: {
			type: Function as PropType<() => VNode[]>,
			required: true
		}
	},
	setup( props ) {
		return () => props.render()
	}
} )

/**
 * Reads the plain code text out of a rendered panel.
 *
 * Prefers Shiki's per-line elements so line breaks are exact, drops lines
 * marked as removed by a diff notation, and ignores CSS-generated line
 * numbers (they are not part of the DOM text). Falls back to the `pre` text
 * for fences that were not highlighted.
 *
 * @param {HTMLElement} panel - The `.code-tabs__panel` element to read from
 * @returns {string} The code to copy, or an empty string when there is none
 */
function getCodeText( panel: HTMLElement ): string {
	const pre = panel.querySelector( 'pre' )

	if ( !pre ) {
		return ''
	}

	const lines = Array.from( pre.querySelectorAll<HTMLElement>( '.line' ) )

	if ( lines.length === 0 ) {
		return ( pre.textContent ?? '' ).replace( /\n$/, '' )
	}

	return lines
		.filter( ( line ) => !line.classList.contains( 'remove' ) )
		.map( ( line ) => ( line.textContent ?? '' ).replace( /\n$/, '' ) )
		.join( '\n' )
}

/**
 * Fallback for browsers or contexts without the async Clipboard API
 * (for example non-secure origins).
 *
 * @param {string} text - The text to copy
 * @returns {boolean} Whether the copy command succeeded
 */
function legacyCopy( text: string ): boolean {
	const textarea = document.createElement( 'textarea' )
	textarea.value = text
	textarea.setAttribute( 'readonly', '' )
	textarea.style.position = 'fixed'
	textarea.style.insetBlockStart = '0'
	textarea.style.opacity = '0'
	document.body.appendChild( textarea )
	textarea.select()

	try {
		return document.execCommand( 'copy' )
	} catch {
		return false
	} finally {
		document.body.removeChild( textarea )
	}
}

/**
 * Copies the code of one tab panel to the clipboard and shows a short
 * confirmation on that tab's button.
 *
 * @param {Event} event - Click event from the panel's copy button
 * @param {string} tabName - Name of the tab being copied
 */
async function copyCode( event: Event, tabName: string ) {
	const button = event.currentTarget as HTMLElement | null
	const panel = button?.closest<HTMLElement>( '.code-tabs__panel' )

	if ( !panel ) {
		return
	}

	const text = getCodeText( panel )

	if ( !text ) {
		return
	}

	let didCopy = false

	try {
		await navigator.clipboard.writeText( text )
		didCopy = true
	} catch {
		didCopy = legacyCopy( text )
	}

	if ( !didCopy ) {
		return
	}

	copiedTabName.value = tabName

	if ( copiedTimer !== null ) {
		clearTimeout( copiedTimer )
	}

	copiedTimer = setTimeout( () => {
		copiedTabName.value = null
		copiedTimer = null
	}, COPIED_FEEDBACK_MS )
}

onBeforeUnmount( () => {
	if ( copiedTimer !== null ) {
		clearTimeout( copiedTimer )
		copiedTimer = null
	}
} )

provide( 'code-tabs:register', registerTab )
</script>

<template>
	<div class="code-tabs">
		<!-- Mount CodeTab children so they register during setup (SSR-safe). -->
		<div
			class="code-tabs__registry"
			hidden
		>
			<slot />
		</div>
		<CdxTabs
			v-if="tabs.length > 0"
			framed
			class="code-tabs__tabs"
		>
			<CdxTab
				v-for="tab in tabs"
				:key="tab.name"
				:name="tab.name"
				:label="tab.label"
			>
				<!--
					Code samples are inherently LTR. Pin direction so RTL interface
					languages do not reverse operators or URL punctuation. The panel
					is also the positioning context for the copy button.
				-->
				<div
					class="code-tabs__panel"
					dir="ltr"
				>
					<!--
						Body wrapper keeps the first/last-child margin resets working
						now that the copy button is a sibling of the code.
					-->
					<div class="code-tabs__panel-body">
						<CodeTabPanel :render="tab.content" />
					</div>
					<button
						type="button"
						class="code-tabs__copy"
						:class="{ 'code-tabs__copy--copied': copiedTabName === tab.name }"
						:aria-label="copiedTabName === tab.name ? 'Copied' : 'Copy code'"
						:title="copiedTabName === tab.name ? 'Copied' : 'Copy code'"
						@click="copyCode( $event, tab.name )"
					>
						<svg
							v-if="copiedTabName !== tab.name"
							class="code-tabs__copy-icon"
							viewBox="0 0 20 20"
							width="16"
							height="16"
							fill="none"
							stroke="currentColor"
							stroke-width="1.5"
							stroke-linejoin="round"
							aria-hidden="true"
						>
							<rect x="7" y="7" width="10" height="10" rx="1.5" />
							<path d="M13 7V4.5A1.5 1.5 0 0 0 11.5 3h-7A1.5 1.5 0 0 0 3 4.5v7A1.5 1.5 0 0 0 4.5 13H7" />
						</svg>
						<svg
							v-else
							class="code-tabs__copy-icon"
							viewBox="0 0 20 20"
							width="16"
							height="16"
							fill="none"
							stroke="currentColor"
							stroke-width="2"
							stroke-linecap="round"
							stroke-linejoin="round"
							aria-hidden="true"
						>
							<path d="m4.5 10.5 3.5 3.5 7.5-8" />
						</svg>
					</button>
				</div>
			</CdxTab>
		</CdxTabs>
		<!-- Announces the result to screen readers without moving focus. -->
		<span
			class="code-tabs__sr-status"
			role="status"
			aria-live="polite"
		>{{ copiedTabName !== null ? 'Copied to clipboard' : '' }}</span>
	</div>
</template>

<style scoped>
/*
 * Block spacing around the module matches other content components (e.g. Callout).
 * Internal spacing follows Codex framed tabs — header metrics are owned by CdxTabs.
 */
.code-tabs {
	margin-block: var( --spacing-100 );
}

/*
 * Framed tabs are meant to sit inside a bordered module (Codex Tabs docs).
 * Panel chrome tokens match {@link CodeBlock} (keep in sync when polishing).
 * Do not override .cdx-tabs__list__item padding/margins — those come from Codex.
 */
.code-tabs :deep( .cdx-tabs--framed ) {
	border: 1px solid var( --border-color-muted );
	/* Exploratory 4px — same token as CodeBlock / NavigationCard / explorer surfaces. */
	border-radius: var( --fd-explorer-controls-surface-border-radius );
	overflow: hidden;
	background-color: var( --background-color-base );
}

.code-tabs :deep( .cdx-tabs--framed .cdx-tabs__content ) {
	background-color: var( --background-color-base );
}

/* Positioning context for the copy button, which floats over the code. */
.code-tabs__panel {
	position: relative;
}

/*
 * Tab panels hold code blocks only — drop default prose block margins so the
 * white content area connects cleanly to the selected framed tab label.
 */
.code-tabs__panel-body :deep( > *:first-child ) {
	margin-block-start: 0;
}

.code-tabs__panel-body :deep( > *:last-child ) {
	margin-block-end: 0;
}

.code-tabs :deep( .cdx-tab pre ) {
	margin-block: 0;
	margin-inline: 0;
	border-radius: var( --border-radius-sharp );
	padding-block: var( --spacing-75 );
	/*
	 * Reserve room at the end of the code for the copy button so soft-wrapped
	 * text never runs underneath it. Button is 2rem wide plus a spacing gap.
	 */
	padding-inline-start: var( --spacing-75 );
	padding-inline-end: calc( var( --spacing-75 ) + 2rem + var( --spacing-50 ) );
	/*
	 * Soft-wrap long lines (e.g. curl URLs) inside the panel — matches
	 * CodeBlock. Authors still use `\` + indent for intentional breaks.
	 */
	white-space: pre-wrap;
	overflow-wrap: anywhere;
}

.code-tabs :deep( .cdx-tab pre code ) {
	white-space: inherit;
	overflow-wrap: inherit;
}

/*
 * Each Shiki `.line` is one source line; allow soft-wrap inside long lines
 * (URLs) without collapsing intentional newlines between lines.
 */
.code-tabs :deep( .cdx-tab .shiki .line ) {
	display: block;
	white-space: pre-wrap;
	overflow-wrap: anywhere;
}

/*
 * Copy button: floats in the top end corner of the panel's code and is always
 * visible. The panel is dir=ltr, so the logical end edge is the right edge
 * even in RTL interfaces. Chrome matches the CodeBlock copy button.
 */
.code-tabs__copy {
	position: absolute;
	inset-block-start: var( --spacing-50 );
	inset-inline-end: var( --spacing-50 );
	display: inline-flex;
	align-items: center;
	justify-content: center;
	inline-size: 2rem;
	block-size: 2rem;
	padding: 0;
	border: 1px solid var( --border-color-muted );
	border-radius: var( --fd-explorer-controls-surface-border-radius );
	background-color: var( --background-color-base );
	color: var( --color-subtle );
	cursor: pointer;
	transition: color 120ms ease, background-color 120ms ease;
}

.code-tabs__copy:hover {
	background-color: var( --background-color-interactive );
	color: var( --color-base );
}

.code-tabs__copy:focus-visible {
	outline: 2px solid var( --border-color-progressive--focus );
	outline-offset: 1px;
}

/* Confirmation state: the check icon takes on the success color. */
.code-tabs__copy--copied {
	color: var( --color-success, var( --color-progressive ) );
}

@media ( prefers-reduced-motion: reduce ) {
	.code-tabs__copy {
		transition: none;
	}
}

/* Visually hidden live region for the copy confirmation. */
.code-tabs__sr-status {
	position: absolute;
	inline-size: 1px;
	block-size: 1px;
	margin: -1px;
	padding: 0;
	overflow: hidden;
	clip-path: inset( 50% );
	white-space: nowrap;
	border: 0;
}
</style>
