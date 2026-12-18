<script setup lang="ts">
/**
 * Single bordered code module for Markdown — same panel chrome as {@link CodeTabs}
 * without the framed tab header.
 *
 * Use for standalone fenced samples (landing API curl, docs examples). Slot a
 * normal Markdown fence (Shiki highlighting, line numbers, diffs still apply).
 * Code is intentionally `dir="ltr"` even when the interface is RTL.
 *
 * Long lines soft-wrap by default. Pass `no-soft-wrap` for horizontal scroll
 * instead (`:::code-block{no-soft-wrap}`).
 *
 * Pass `label` to show a short caption above the code describing the sample
 * (`:::code-block{label="Fetch a page summary"}`).
 *
 * Pass `collapse-after-line` to show only that many lines initially, with a
 * "Show more" toggle underneath (`:::code-block{collapse-after-line="8"}`). The
 * limit is measured in rendered lines, so a soft-wrapped line counts once per
 * visual row. The toggle only appears when the code is actually taller than
 * the limit.
 *
 * A copy button is always visible in the top corner of the code. It copies the
 * full code, including any lines hidden by `collapse-after-line`, and skips
 * lines marked as removed in a Shiki diff. Pass `no-copy` to omit it
 * (`:::code-block{no-copy}`).
 *
 * MDC: `:::code-block` … fenced code … `:::`.
 *
 * @see ARCHITECTURE.md → Markdown content pages → Code block
 * @see CodeTabs.vue — shared border / radius / `pre` padding tokens
 */
const props = withDefaults( defineProps<{
	/**
	 * When true, long lines scroll horizontally instead of soft-wrapping.
	 * MDC boolean attributes arrive as `""`; treat that like `true` / `"true"`.
	 */
	noSoftWrap?: boolean | string
	/**
	 * Optional caption describing the code sample. Rendered in a header strip
	 * above the code. Omit for the original headerless panel.
	 */
	label?: string
	/**
	 * Number of lines to show before the rest is collapsed behind a toggle.
	 * MDC attributes arrive as strings (`"8"`), so numeric strings are accepted.
	 * Omit (or pass a non-positive / non-numeric value) to always show everything.
	 */
	collapseAfterLine?: number | string
	/**
	 * When true, the copy button is not rendered. Same MDC boolean handling as
	 * `noSoftWrap`.
	 */
	noCopy?: boolean | string
}>(), {
	noSoftWrap: false,
	label: '',
	collapseAfterLine: undefined,
	noCopy: false
} )

/** How long the "Copied" confirmation stays visible, in milliseconds. */
const COPIED_FEEDBACK_MS = 2000

/**
 * Normalizes an MDC boolean attribute, which arrives as `true`, `""` or `"true"`
 * when set.
 *
 * @param flag - The raw prop value.
 * @returns True when the attribute is set.
 */
function isFlagSet( flag: boolean | string | undefined ): boolean {
	return flag === true || flag === '' || flag === 'true'
}

/**
 * Whether the panel should use horizontal overflow instead of soft-wrap.
 *
 * @returns True when authors opted out of soft-wrap via MDC.
 */
const isNoSoftWrap = computed( () => isFlagSet( props.noSoftWrap ) )

/**
 * Whether the copy button should be rendered.
 *
 * @returns False when authors opted out via `no-copy`.
 */
const hasCopyButton = computed( () => !isFlagSet( props.noCopy ) )

/**
 * Trimmed label text, or an empty string when no usable label was provided.
 *
 * @returns The label to display, if any.
 */
const labelText = computed( () => props.label.trim() )

/**
 * Parsed collapse limit, or null when collapsing is not requested.
 *
 * @returns A positive integer line count, or null.
 */
const collapsedLineCount = computed<number | null>( () => {
	const raw = props.collapseAfterLine

	if ( raw === undefined || raw === null || raw === '' ) {
		return null
	}

	const parsed = typeof raw === 'number' ? Math.floor( raw ) : Number.parseInt( raw, 10 )

	return Number.isFinite( parsed ) && parsed > 0 ? parsed : null
} )

/** Whether the user has expanded the collapsed code. */
const isExpanded = ref( false )

/**
 * Whether the code is taller than the collapse limit. Measured on the client
 * after mount; stays true after expanding so the "Show less" toggle remains.
 */
const isOverflowing = ref( false )

/** Whether the code was just copied; drives the button's confirmation state. */
const isCopied = ref( false )

/**
 * True while the height limit should be applied. This depends only on props
 * and the toggle state (not on measurement) so SSR and first paint already
 * render the collapsed height, with no flash of full-height code.
 */
const isCollapsed = computed( () => collapsedLineCount.value !== null && !isExpanded.value )

/** Inline CSS variable consumed by the collapsed `pre` height rule. */
const collapsedStyle = computed( () => (
	collapsedLineCount.value === null ?
		undefined :
		{ '--code-block-collapsed-lines': String( collapsedLineCount.value ) }
) )

const bodyRef = ref<HTMLElement | null>( null )
let resizeObserver: ResizeObserver | null = null
let copiedTimer: ReturnType<typeof setTimeout> | null = null

/**
 * Checks whether the collapsed `pre` is clipping content. Skipped while
 * expanded, since the full height would never report overflow.
 */
function measureOverflow() {
	if ( collapsedLineCount.value === null || isExpanded.value ) {
		return
	}

	const pre = bodyRef.value?.querySelector( 'pre' )

	if ( !pre ) {
		return
	}

	isOverflowing.value = pre.scrollHeight > pre.clientHeight + 1
}

/** Flips between the collapsed and fully expanded states. */
function toggleExpanded() {
	isExpanded.value = !isExpanded.value
}

/**
 * Reads the plain code text out of the rendered fence.
 *
 * Prefers Shiki's per-line elements so line breaks are exact, drops lines
 * marked as removed by a diff notation, and ignores CSS-generated line
 * numbers (they are not part of the DOM text). Falls back to the `pre` text
 * for fences that were not highlighted.
 *
 * @returns The code to copy, or an empty string when there is none.
 */
function getCodeText(): string {
	const pre = bodyRef.value?.querySelector( 'pre' )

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
 * @param text - The text to copy.
 * @returns Whether the copy command succeeded.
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

/** Copies the code to the clipboard and shows a short confirmation. */
async function copyCode() {
	const text = getCodeText()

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

	isCopied.value = true

	if ( copiedTimer !== null ) {
		clearTimeout( copiedTimer )
	}

	copiedTimer = setTimeout( () => {
		isCopied.value = false
		copiedTimer = null
	}, COPIED_FEEDBACK_MS )
}

onMounted( () => {
	measureOverflow()

	// Re-measure when the panel width changes, since soft-wrapping alters height.
	if ( typeof ResizeObserver !== 'undefined' && bodyRef.value ) {
		resizeObserver = new ResizeObserver( measureOverflow )
		resizeObserver.observe( bodyRef.value )
	}
} )

onBeforeUnmount( () => {
	resizeObserver?.disconnect()
	resizeObserver = null

	if ( copiedTimer !== null ) {
		clearTimeout( copiedTimer )
		copiedTimer = null
	}
} )

// Changing the limit (or soft-wrap mode) at runtime can change whether the code overflows.
watch( [ collapsedLineCount, isNoSoftWrap ], () => {
	nextTick( measureOverflow )
} )
</script>

<template>
	<!--
		Code / shell / curl samples are inherently LTR. Pin direction so RTL
		interface languages do not reverse operators or URL punctuation.
	-->
	<div
		class="code-block"
		:class="{
			'code-block--no-soft-wrap': isNoSoftWrap,
			'code-block--collapsed': isCollapsed,
			'code-block--has-copy': hasCopyButton,
			'code-block--copied': isCopied
		}"
		:style="collapsedStyle"
		dir="ltr"
	>
		<div
			v-if="labelText"
			class="code-block__label"
		>
			{{ labelText }}
		</div>
		<!--
			Wrapper keeps the `:deep( > *:first-child )` margin resets working
			now that the label can be the panel's first child. It is also the
			positioning context for the copy button.
		-->
		<div
			ref="bodyRef"
			class="code-block__body"
		>
			<slot />
			<button
				v-if="hasCopyButton"
				type="button"
				class="code-block__copy"
				:aria-label="isCopied ? 'Copied' : 'Copy code'"
				:title="isCopied ? 'Copied' : 'Copy code'"
				@click="copyCode"
			>
				<svg
					v-if="!isCopied"
					class="code-block__copy-icon"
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
					class="code-block__copy-icon"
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
			<!-- Announces the result to screen readers without moving focus. -->
			<span
				class="code-block__sr-status"
				role="status"
				aria-live="polite"
			>{{ isCopied ? 'Copied to clipboard' : '' }}</span>
		</div>
		<button
			v-if="collapsedLineCount !== null && isOverflowing"
			type="button"
			class="code-block__toggle"
			:aria-expanded="isExpanded"
			@click="toggleExpanded"
		>
			{{ isExpanded ? 'Show less' : 'Show more' }}
		</button>
	</div>
</template>

<style scoped>
/*
 * Panel chrome mirrors `.code-tabs` framed module (border-muted, 4px radius,
 * base surface) without CdxTabs. Keep these tokens in sync when polishing
 * either component.
 */
.code-block {
	margin-block: var( --spacing-100 );
	border: 1px solid var( --border-color-muted );
	/* Exploratory 4px — same token as NavigationCard / explorer surfaces. */
	border-radius: var( --fd-explorer-controls-surface-border-radius );
	overflow: hidden;
	background-color: var( --background-color-base );
}

/* Caption strip: subtle surface + divider so it reads as part of the panel. */
.code-block__label {
	padding-block: var( --spacing-50 );
	padding-inline: var( --spacing-75 );
	border-block-end: 1px solid var( --border-color-muted );
	background-color: var( --background-color-interactive-subtle );
	color: var( --color-subtle );
	font-size: var( --font-size-small );
	font-weight: var( --font-weight-semi-bold );
	line-height: var( --line-height-small );
}

/* Positioning context for the copy button, which floats over the code. */
.code-block__body {
	position: relative;
}

.code-block__body :deep( > *:first-child ) {
	margin-block-start: 0;
}

.code-block__body :deep( > *:last-child ) {
	margin-block-end: 0;
}

.code-block :deep( pre ) {
	margin-block: 0;
	margin-inline: 0;
	border-radius: var( --border-radius-sharp );
	padding-block: var( --spacing-75 );
	padding-inline: var( --spacing-75 );
	/*
	 * Soft-wrap long lines (e.g. curl URLs) inside the panel — default for all
	 * code blocks. Authors still use `\` + indent for intentional breaks.
	 * Opt out with `:::code-block{no-soft-wrap}` for horizontal scroll.
	 */
	white-space: pre-wrap;
	overflow-wrap: anywhere;
}

.code-block :deep( pre code ) {
	white-space: inherit;
	overflow-wrap: inherit;
}

/*
 * Reserve room at the end of the code for the copy button so soft-wrapped
 * text never runs underneath it. Button is 2rem wide plus a spacing gap.
 */
.code-block--has-copy :deep( pre ) {
	padding-inline-end: calc( var( --spacing-75 ) + 2rem + var( --spacing-50 ) );
}

/*
 * Each Shiki `.line` is one source line; allow soft-wrap inside long lines
 * (URLs) without collapsing intentional newlines between lines.
 */
.code-block :deep( .shiki .line ) {
	display: block;
	white-space: pre-wrap;
	overflow-wrap: anywhere;
}

.code-block--no-soft-wrap :deep( pre ) {
	white-space: pre;
	overflow-wrap: normal;
	/* Logical overflow — panel is dir=ltr; scroll long lines inline. */
	overflow-inline: auto;
}

.code-block--no-soft-wrap :deep( pre code ) {
	white-space: inherit;
	overflow-wrap: inherit;
}

.code-block--no-soft-wrap :deep( .shiki .line ) {
	white-space: pre;
	overflow-wrap: normal;
}

/*
 * Collapsed state: clip the `pre` to exactly N rendered lines. `content-box`
 * keeps the padding outside the limit, and `1lh` is the `pre`'s own line
 * height. Needs a browser with the `lh` unit (Chrome 109+, Safari 16.4+,
 * Firefox 120+); older browsers ignore the rule and simply show the full code.
 *
 * `overflow` clips at the padding edge, so a bottom *padding* would reveal the
 * top of the next line. Swap it for a transparent bottom *border* (outside the
 * clip, still painted over by the `pre` background) to keep the same spacing
 * without showing a partial line.
 */
.code-block--collapsed :deep( pre ) {
	box-sizing: content-box;
	max-block-size: calc( var( --code-block-collapsed-lines ) * 1lh );
	overflow-y: hidden;
	padding-block-end: 0;
	border-block-end: var( --spacing-75 ) solid transparent;
}

/*
 * Copy button: floats in the top end corner of the code and is always visible.
 * The panel is dir=ltr, so the logical end edge is the right edge even in RTL
 * interfaces.
 */
.code-block__copy {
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

.code-block__copy:hover {
	background-color: var( --background-color-interactive );
	color: var( --color-base );
}

.code-block__copy:focus-visible {
	outline: 2px solid var( --border-color-progressive--focus );
	outline-offset: 1px;
}

/* Confirmation state: the check icon takes on the success color. */
.code-block--copied .code-block__copy {
	color: var( --color-success, var( --color-progressive ) );
}

@media ( prefers-reduced-motion: reduce ) {
	.code-block__copy {
		transition: none;
	}
}

/* Visually hidden live region for the copy confirmation. */
.code-block__sr-status {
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

/* Full-width toggle strip under the code, divided like the label strip. */
.code-block__toggle {
	display: block;
	inline-size: 100%;
	padding-block: var( --spacing-50 );
	padding-inline: var( --spacing-75 );
	border: 0;
	border-block-start: 1px solid var( --border-color-muted );
	background-color: var( --background-color-interactive-subtle );
	color: var( --color-progressive );
	font-family: inherit;
	font-size: var( --font-size-small );
	font-weight: var( --font-weight-semi-bold );
	line-height: var( --line-height-small );
	text-align: center;
	cursor: pointer;
}

.code-block__toggle:hover {
	background-color: var( --background-color-interactive );
}

.code-block__toggle:focus-visible {
	outline: 2px solid var( --border-color-progressive--focus );
	outline-offset: -2px;
}
</style>
