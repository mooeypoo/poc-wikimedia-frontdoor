<script setup lang="ts">
import { CdxIcon, CdxInfoChip } from '@wikimedia/codex'
import { cdxIconLinkExternal, type Icon } from '@wikimedia/codex-icons'
import { resolveNavigationCardIcon } from '../../../config/navigationCardIcons'
import { resolveNavigationCardTitleLogo } from '../../../config/navigationCardTitleLogos'
import {
	parseNavigationCardChips,
	type NavigationCardChip
} from '../../utils/parseNavigationCardChips'

export type { NavigationCardChip }

/**
 * Front Door navigation / content card — vertical Codex-inspired card chrome.
 *
 * Based on Codex {@link CdxCard} and Figma variant A “Content card”
 * ([79:4339](https://www.figma.com/design/WT1U0UugpM7CXgc2v8LmK3/Unified-Developer-Front-Door?node-id=79-4339)).
 *
 * Differences from stock `CdxCard`:
 * - Vertical stack; optional top **media** screenshot (`media` public path) —
 *   Portrait-card layout (Codex design, not shipped yet — see T310632);
 *   **`--spacing-75` (12px)** inset around the image per Figma Portrait card
 * - Outlined style: transparent background with a visible
 *   `--border-color-base` border; the border darkens to
 *   `--border-color-interactive` on hover when the whole card is a link
 * - Exploratory **4px** radius (`--fd-explorer-controls-surface-border-radius`)
 * - Optional **top** / **leading** title icons (Codex allowlist)
 * - Optional **title-logo** — allowlisted monochrome brand SVG
 *   (`gerrit` / `github` / `gitlab` / `wikimediaEnterprise`) in the title
 *   position at `--size-icon-medium`, `currentColor` / `--color-base`
 * - Optional **supporting-text**: when `url` is set, rendered as a Codex Link
 *   (mixin tokens: `--color-link*`) to the same destination (external icon
 *   appended for off-platform URLs; icon inherits link colour);
 *   title trailing external icon is omitted in that case. Without supporting-text,
 *   off-platform cards still show the title trailing icon unless
 *   `hide-external-icon` is set. The trailing icon sits directly after the
 *   title text (the title does not grow to fill the row) and is deliberately
 *   quiet: `small` (16px), `--color-placeholder` at rest, brightening to
 *   `--color-subtle` on card hover / keyboard focus. In equal-height grids,
 *   supporting-text is bottom-aligned (`margin-block-start: auto`) with a
 *   Codex **minimum** `--spacing-50` (8px) from the description via
 *   `padding-block-start`.
 *   When converting from prose, **keep the technical writer’s supporting-text
 *   / link labels** — do not rewrite them
 * - **Link-only variant:** when the card has a `url` and `supporting-text`
 *   and nothing else (no title, title-logo, description, chips, media, or
 *   icons — props or slots), it collapses to a compact "link pill": the card
 *   is only as wide as its text (`fit-content`, capped at the container
 *   width) and the `--spacing-75` (12px) padding is applied evenly on all
 *   four sides. The bottom-alignment / minimum-gap spacing for
 *   supporting-text is dropped in this mode because there is no description
 *   above it.
 * - Optional `CdxInfoChip` row (label-only in cards — status icons hidden; Codex
 *   forces icons on warning/error/success and ignores a null `icon` for those;
 *   landing Coolest Tool chips use `chips="award:…"` with star + purple)

 * - Markdown description via the **`description` prop**, the `#description`
 *   named slot, or the **default slot** (prefer default slot inside grids —
 *   MDC named slots do not nest under `:::navigation-card-grid`)
 *
 * **Click target:**
 * - When `url` is set and **no supporting-text link is rendered**, a stretched
 *   link covers the card so the whole surface navigates. Description links
 *   may still be interactive via higher `z-index` + `pointer-events` — valid
 *   HTML, no nested `<a>`. ProseA external icons are shown inside descriptions
 *   for external links (icon inherits the link colour, like supporting-text
 *   links).
 * - When `url` **and** `supporting-text` are set (the supporting-text renders
 *   as a link), the stretched link is **not** rendered: only the
 *   supporting-text link is clickable. The card itself is non-interactive
 *   (no pointer cursor, no hover border, no card-level focus ring). A custom
 *   `#supporting-text` slot is left as authored, so in that case the card
 *   keeps the whole-card click target.
 *
 * Title, description, chip labels, and supporting-text are content strings
 * (`<bdi>`), not banana-i18n — see ARCHITECTURE.md → Navigation card.
 *
 * @see DESIGN_REQUIREMENTS.md → Navigation card
 * @see https://doc.wikimedia.org/codex/latest/components/demos/card.html
 */
const props = withDefaults( defineProps<{
	/** Destination URL. Empty / omitted → non-interactive card. */
	url?: string
	/**
	 * Title text when the `#title` slot is unused. Content string — BiDi-isolated.
	 * Omit when `titleLogo` supplies the title visual instead.
	 */
	title?: string
	/**
	 * Description when the `#description` slot is unused. Content string — BiDi-isolated.
	 */
	description?: string
	/**
	 * Optional Codex Card supporting-text. When `url` is set, rendered as a
	 * Codex Link (Link mixin tokens) to the same destination (with external
	 * icon when off-platform) — and in that case it is the ONLY clickable
	 * part of the card. Content string — BiDi-isolated. Preserve
	 * technical-writer labels when converting from prose.
	 */
	supportingText?: string
	/**
	 * Optional monochrome brand logo in the title position (MDC:
	 * `title-logo="gerrit"`). Allowlisted in `config/navigationCardTitleLogos.ts`.
	 * Sized to `--size-icon-medium`; colour via `currentColor` / `--color-base`.
	 */
	titleLogo?: string
	/**
	 * Optional icon above the title row. Pass a Codex {@link Icon} from Vue, or
	 * an allowlisted name from Markdown (`top-icon="userGroup"`).
	 */
	topIcon?: Icon | string
	/**
	 * Optional icon before the title (inline). Codex {@link Icon} or allowlisted name.
	 */
	leadingIcon?: Icon | string
	/**
	 * Optional InfoChips under the description. Vue: chip objects. MDC: pipe-separated
	 * labels (`chips="A|B"`), `status:label` (`chips="subtle:A|success:B"`), or
	 * `award:label` for landing Coolest Tool chips (star + purple100/600).
	 * Ignored when the `#chips` slot is provided.
	 */
	chips?: NavigationCardChip[] | string
	/**
	 * Optional top-of-card screenshot / media (public path, e.g.
	 * `/images/landing/app-lexica.png`). Decorative — empty `alt`.
	 * Portrait-card inset: **`--spacing-75` (12px)** around the image
	 * (Codex Portrait card not shipped — T310632).
	 */
	media?: string
	/**
	 * Force external link behaviour (`target="_blank"`, trailing external icon)
	 * even for path-like URLs. Absolute `http(s):` URLs are treated as external
	 * automatically.
	 */
	external?: boolean | string
	/**
	 * When true, omit the trailing / supporting-text external-link icon
	 * (community app cards on the landing page).
	 */
	hideExternalIcon?: boolean | string
}>(), {
	url: '',
	title: '',
	description: '',
	supportingText: '',
	titleLogo: '',
	chips: () => [],
	media: '',
	external: false,
	hideExternalIcon: false
} )

const slots = useSlots()

/** Nuxt auto-registered link component — same target as AppButton.vue. */
const NuxtLink = resolveComponent( 'NuxtLink' )

const isExternalFlag = computed( () => {
	const flag = props.external
	return flag === true || flag === '' || flag === 'true'
} )

const shouldHideExternalIcon = computed( () => {
	const flag = props.hideExternalIcon
	return flag === true || flag === '' || flag === 'true'
} )

const isLink = computed( () => props.url.trim().length > 0 )

const mediaSrc = computed( () => props.media.trim() )

const hasMedia = computed( () => mediaSrc.value.length > 0 )

/**
 * True when the primary `url` is off-platform (drives trailing icon + link attrs).
 */
const isExternalDestination = computed( () => {
	if ( !isLink.value ) {
		return false
	}
	if ( isExternalFlag.value ) {
		return true
	}
	const destination = props.url.trim()
	return /^https?:\/\//i.test( destination ) || destination.startsWith( '//' )
} )

const isInternalLink = computed( () => {
	if ( !isLink.value || isExternalDestination.value ) {
		return false
	}
	return props.url.startsWith( '/' )
} )

/** Link tag: NuxtLink for internal paths, `<a>` for absolute URLs. */
const stretchedLinkTag = computed( () => {
	if ( isInternalLink.value ) {
		return NuxtLink
	}
	return 'a'
} )

const stretchedLinkBind = computed( () => {
	if ( isInternalLink.value ) {
		return { to: props.url }
	}
	return {
		href: props.url,
		...( isExternalDestination.value ?
				{ target: '_blank', rel: 'noopener noreferrer' } :
				{} )
	}
} )

const resolvedTopIcon = computed( () => resolveNavigationCardIcon( props.topIcon ) )

const resolvedLeadingIcon = computed( () => resolveNavigationCardIcon( props.leadingIcon ) )

/**
 * Allowlisted brand mark for the title row (replaces text title when set alone).
 */
const resolvedTitleLogo = computed( () =>
	resolveNavigationCardTitleLogo( props.titleLogo )
)

/**
 * Render prop supporting-text as a progressive link to the same `url`.
 * Custom `#supporting-text` slots are left as authored.
 */
const showSupportingTextAsLink = computed( () =>
	isLink.value &&
	props.supportingText.trim().length > 0 &&
	!slots[ 'supporting-text' ]
)

/**
 * Whether the whole card surface is a click target (stretched link rendered).
 * When the supporting-text is rendered as a link, ONLY that link is clickable,
 * so the stretched link is skipped.
 */
const isWholeCardClickable = computed( () =>
	isLink.value && !showSupportingTextAsLink.value
)

/**
 * Trailing title icon for off-platform destinations — omitted when
 * supporting-text is present (the external affordance moves onto that link).
 */
const resolvedTrailingIcon = computed( (): Icon | undefined => {
	if ( shouldHideExternalIcon.value ) {
		return undefined
	}
	const hasSupportingTextContent =
		Boolean( slots[ 'supporting-text' ] ) ||
		props.supportingText.trim().length > 0
	if ( !isExternalDestination.value || hasSupportingTextContent ) {
		return undefined
	}
	return cdxIconLinkExternal
} )

const parsedChips = computed( () => parseNavigationCardChips( props.chips ) )

const hasTopIcon = computed( () =>
	Boolean( slots[ 'top-icon' ] ) || Boolean( resolvedTopIcon.value )
)

const hasTitle = computed( () =>
	Boolean( slots.title ) ||
	props.title.trim().length > 0 ||
	Boolean( resolvedTitleLogo.value )
)

const hasDescription = computed( () =>
	Boolean( slots.description ) ||
	Boolean( slots.default ) ||
	props.description.trim().length > 0
)

const hasSupportingText = computed( () =>
	Boolean( slots[ 'supporting-text' ] ) || props.supportingText.trim().length > 0
)

const hasLeadingIcon = computed( () =>
	Boolean( slots[ 'leading-icon' ] ) || Boolean( resolvedLeadingIcon.value )
)

const hasTrailingIcon = computed( () => Boolean( resolvedTrailingIcon.value ) )

const hasChips = computed( () =>
	Boolean( slots.chips ) || parsedChips.value.length > 0
)

const hasBody = computed( () =>
	hasTopIcon.value ||
	hasTitle.value ||
	hasDescription.value ||
	hasSupportingText.value ||
	hasChips.value
)

/**
 * Link-only variant: a `url` plus supporting-text and nothing else. The card
 * shrinks to the width of its text and gets even padding on all sides.
 */
const isLinkOnly = computed( () =>
	isLink.value &&
	hasSupportingText.value &&
	!hasMedia.value &&
	!hasTopIcon.value &&
	!hasLeadingIcon.value &&
	!hasTitle.value &&
	!hasDescription.value &&
	!hasChips.value
)

/**
 * Resolves an optional chip icon from the allowlisted NavigationCard icons.
 *
 * @param chip - Parsed chip descriptor.
 * @returns Codex icon, or `undefined` when the chip has no icon.
 */
function resolveChipIcon( chip: NavigationCardChip ): Icon | undefined {
	return resolveNavigationCardIcon( chip.icon )
}
</script>

<template>
	<div
		class="navigation-card"
		:class="{
			'navigation-card--is-link': isWholeCardClickable,
			'navigation-card--has-media': hasMedia,
			'navigation-card--link-only': isLinkOnly
		}"
	>
		<!--
			Stretched link: whole-card click without wrapping body in <a>, so
			description may contain inline links (Wikidata) without nested anchors.
			Not rendered when supporting-text is a link — then only that link
			is clickable.
		-->
		<component
			:is="stretchedLinkTag"
			v-if="isWholeCardClickable"
			v-bind="stretchedLinkBind"
			class="navigation-card__stretched-link"
		>
			<span class="navigation-card__stretched-link-label">
				{{ title || supportingText || url }}
			</span>
		</component>
		<div
			v-if="hasMedia"
			class="navigation-card__media"
			aria-hidden="true"
		>
			<img
				class="navigation-card__media-image"
				:src="mediaSrc"
				alt=""
				decoding="async"
			>
		</div>
		<div
			v-if="hasBody"
			class="navigation-card__body"
		>
			<div
				v-if="hasTopIcon || hasTitle || hasDescription || hasSupportingText"
				class="navigation-card__copy"
			>
				<div
					v-if="hasTopIcon || hasTitle"
					class="navigation-card__intro"
				>
					<span
						v-if="hasTopIcon"
						class="navigation-card__top-icon"
						aria-hidden="true"
					>
						<slot name="top-icon">
							<CdxIcon
								v-if="resolvedTopIcon"
								:icon="resolvedTopIcon"
								size="medium"
							/>
						</slot>
					</span>
					<div
						v-if="hasTitle"
						class="navigation-card__title-row"
					>
						<span
							v-if="hasLeadingIcon"
							class="navigation-card__title-icon navigation-card__title-icon--leading"
							aria-hidden="true"
						>
							<slot name="leading-icon">
								<CdxIcon
									v-if="resolvedLeadingIcon"
									:icon="resolvedLeadingIcon"
									size="medium"
								/>
							</slot>
						</span>
						<div class="navigation-card__title">
							<slot name="title">
								<svg
									v-if="resolvedTitleLogo"
									class="navigation-card__title-logo"
									:viewBox="resolvedTitleLogo.viewBox"
									aria-hidden="true"
									focusable="false"
								>
									<g
										v-if="resolvedTitleLogo.groupTransform"
										:transform="resolvedTitleLogo.groupTransform"
									>
										<path
											v-for="( logoPath, logoPathIndex ) in resolvedTitleLogo.paths"
											:key="logoPathIndex"
											fill="currentColor"
											:fill-rule="resolvedTitleLogo.fillRule"
											:clip-rule="resolvedTitleLogo.fillRule"
											:d="logoPath"
										/>
									</g>
									<template v-else>
										<path
											v-for="( logoPath, logoPathIndex ) in resolvedTitleLogo.paths"
											:key="logoPathIndex"
											fill="currentColor"
											:fill-rule="resolvedTitleLogo.fillRule"
											:clip-rule="resolvedTitleLogo.fillRule"
											:d="logoPath"
										/>
									</template>
								</svg>
								<bdi v-if="title.trim().length > 0">{{ title }}</bdi>
							</slot>
						</div>
						<span
							v-if="hasTrailingIcon"
							class="navigation-card__title-icon navigation-card__title-icon--trailing"
							aria-hidden="true"
						>
							<CdxIcon
								:icon="resolvedTrailingIcon!"
								size="small"
							/>
						</span>
					</div>
				</div>
				<div
					v-if="hasDescription"
					class="navigation-card__description"
				>
					<slot name="description">
						<!--
							Default slot: Markdown body inside ::navigation-card … ::
							(required for rich text inside :::navigation-card-grid —
							MDC cannot nest #description named slots in grids).
						-->
						<slot>
							<bdi>{{ description }}</bdi>
						</slot>
					</slot>
				</div>
				<div
					v-if="hasSupportingText"
					class="navigation-card__supporting-text"
					:class="{
						'navigation-card__supporting-text--is-link': showSupportingTextAsLink
					}"
				>
					<slot name="supporting-text">
						<component
							:is="stretchedLinkTag"
							v-if="showSupportingTextAsLink"
							v-bind="stretchedLinkBind"
							class="navigation-card__supporting-text-link"
						>
							<bdi>{{ supportingText }}</bdi>
							<CdxIcon
								v-if="isExternalDestination && !shouldHideExternalIcon"
								:icon="cdxIconLinkExternal"
								size="x-small"
								aria-hidden="true"
								class="navigation-card__supporting-text-external-icon"
							/>
						</component>
						<bdi v-else>{{ supportingText }}</bdi>
					</slot>
				</div>
			</div>
			<div
				v-if="hasChips"
				class="navigation-card__chips"
			>
				<slot name="chips">
					<CdxInfoChip
						v-for="( chip, chipIndex ) in parsedChips"
						:key="`${ chip.label }-${ chipIndex }`"
						:status="chip.status ?? 'subtle'"
						:icon="resolveChipIcon( chip )"
						:class="{
							'navigation-card__chip--award': chip.variant === 'award'
						}"
					>
						<bdi>{{ chip.label }}</bdi>
					</CdxInfoChip>
				</slot>
			</div>
		</div>
	</div>
</template>

<style scoped>
.navigation-card {
	position: relative;
	display: flex;
	flex-direction: column;
	inline-size: 100%;
	/* Fill equal-height grid cells so supporting-text can pin to the bottom. */
	min-block-size: 100%;
	margin-block-end: var( --spacing-100 );
	padding: var( --spacing-75 );
	/* Outlined style: visible base border, no filled background. */
	border: var( --border-width-base ) var( --border-style-base ) var( --border-color-base );
	border-radius: var( --fd-explorer-controls-surface-border-radius );
	background-color: transparent;
	text-decoration: none;
	color: inherit;
	box-sizing: border-box;
	overflow: clip;
}

/*
 * Link-only variant (url + supporting-text, nothing else): shrink the card to
 * the width of its text. `fit-content` sizes to the content but never exceeds
 * the container, so long labels still wrap instead of overflowing. The card
 * keeps the base `--spacing-75` padding on all four sides; the extra spacing
 * rules that exist for title / description / chips are neutralised below so
 * nothing adds uneven space around the text.
 *
 * Since only the supporting-text link is clickable (no stretched link), the
 * link keeps its standard Codex Link hover / active styling so it still
 * reads as interactive.
 */
.navigation-card--link-only {
	inline-size: fit-content;
	max-inline-size: 100%;
	/* Don't stretch to fill equal-height grid cells. */
	min-block-size: 0;
	/*
	 * Optical balance: the text line box is taller than the glyphs by the
	 * "half-leading" above and below ((line-height − font-size) / 2). Subtract
	 * it from the block padding so the space around the text looks equal to
	 * the inline padding. Relies on both tokens being lengths (rem), as in Codex.
	 */
	padding-block: calc(
		var( --spacing-75 ) -
		( ( var( --line-height-medium ) - var( --font-size-medium ) ) / 2 )
	);
}

.navigation-card--link-only .navigation-card__body,
.navigation-card--link-only .navigation-card__copy {
	/* Size to content rather than a percentage of a shrink-wrapped parent. */
	inline-size: auto;
	flex: 0 1 auto;
	gap: 0;
}

.navigation-card--link-only .navigation-card__supporting-text {
	/* No description above: drop bottom-pinning and the minimum gap. */
	margin-block-start: 0;
	padding-block-start: 0;
}

/*
 * Portrait card (Codex Figma, not implemented in Codex yet — T310632):
 * 12px (`--spacing-75`) around the media image on all sides toward the card
 * edge / body. Used by landing “Discover community-built apps” cards.
 * @see https://www.figma.com/design/KoDuJMadWBXtsOtzGS4134/Codex?node-id=13072-136634
 */
.navigation-card--has-media {
	padding: var( --spacing-75 );
	gap: var( --spacing-75 );
}

.navigation-card--has-media .navigation-card__body {
	padding-block: 0;
	padding-inline: 0;
}

.navigation-card__media {
	position: relative;
	z-index: 1;
	inline-size: 100%;
	overflow: hidden;
	border-radius: var( --border-radius-base );
	pointer-events: none;
}

.navigation-card__media-image {
	display: block;
	inline-size: 100%;
	block-size: auto;
	aspect-ratio: 16 / 9;
	object-fit: cover;
	object-position: top center;
}

.navigation-card__stretched-link {
	position: absolute;
	inset: 0;
	z-index: 0;
	border-radius: inherit;
}

/* Visually hidden accessible name for the stretched link. */
.navigation-card__stretched-link-label {
	position: absolute;
	inline-size: 1px;
	block-size: 1px;
	padding: 0;
	margin: -1px;
	overflow: hidden;
	clip: rect( 0, 0, 0, 0 );
	white-space: nowrap;
	border: 0;
}

.navigation-card__body {
	position: relative;
	z-index: 1;
	display: flex;
	flex: 1 1 auto;
	flex-direction: column;
	/* Figma Content card: 24px between copy block and chips. */
	gap: var( --spacing-150 );
	inline-size: 100%;
	min-inline-size: 0;
	min-block-size: 0;
	/* Let clicks fall through to the stretched link except on nested anchors. */
	pointer-events: none;
}

.navigation-card--has-media .navigation-card__body {
	padding-block: var( --spacing-75 );
	padding-inline: var( --spacing-75 );
}

.navigation-card__description :deep( a ),
.navigation-card__supporting-text-link {
	pointer-events: auto;
	position: relative;
	z-index: 1;
}

.navigation-card__copy {
	display: flex;
	flex: 1 1 auto;
	flex-direction: column;
	/* No flex gap — description↔supporting-text min spacing is owned below. */
	gap: 0;
	inline-size: 100%;
	min-inline-size: 0;
	min-block-size: 0;
}

.navigation-card__intro {
	display: flex;
	flex-direction: column;
	gap: var( --spacing-50 );
	inline-size: 100%;
	min-inline-size: 0;
}

/* Codex spacing-25 between title block and description when both are present. */
.navigation-card__intro + .navigation-card__description {
	margin-block-start: var( --spacing-25 );
}

.navigation-card__top-icon {
	display: inline-flex;
	flex: 0 0 auto;
	align-items: center;
	color: var( --color-progressive );
}

.navigation-card__title-row {
	display: flex;
	/* Top-align leading icons with the first line of the title (wrap-safe). */
	align-items: flex-start;
	gap: var( --spacing-50 );
	inline-size: 100%;
	min-inline-size: 0;
}

/*
 * Optical nudge: Codex medium icons sit slightly high vs bold title
 * cap-height when top-aligned; 2px matches Figma landing persona cards.
 */
.navigation-card__title-icon--leading {
	padding-block-start: 2px;
}

/*
 * Trailing external-link icon: `small` (16px) icon, placeholder colour at
 * rest, brightening to subtle on card hover or keyboard focus. It sits
 * directly after the title text because the title does not grow (see
 * `.navigation-card__title`). Centred on the first title line:
 * (24px line-height − 16px icon) / 2 = 4px; keeps it aligned when the title
 * wraps. `flex-shrink: 0` stops long titles from squashing the icon.
 */
.navigation-card__title-icon--trailing {
	flex-shrink: 0;
	padding-block-start: 4px;
	color: var( --color-placeholder );
	transition: color var( --transition-duration-base ) var( --transition-timing-function-system );
}

.navigation-card--is-link:hover .navigation-card__title-icon--trailing,
.navigation-card--is-link:has( .navigation-card__stretched-link:focus-visible )
	.navigation-card__title-icon--trailing {
	color: var( --color-subtle );
}

@media ( prefers-reduced-motion: reduce ) {
	.navigation-card__title-icon--trailing {
		transition: none;
	}
}

.navigation-card__title {
	display: flex;
	/*
	 * Shrink-only (no grow): the title is as wide as its content, so the
	 * trailing external icon sits right next to the title text. Long titles
	 * still shrink and wrap (`min-inline-size: 0`, `overflow-wrap: anywhere`).
	 */
	flex: 0 1 auto;
	align-items: flex-start;
	gap: var( --spacing-25 );
	min-inline-size: 0;
	/* Codex base (medium) size for all card copy. */
	font-size: var( --font-size-medium );
	font-weight: var( --font-weight-bold );
	line-height: var( --line-height-medium );
	color: var( --color-base );
	overflow-wrap: anywhere;
}

/*
 * Brand title logos: Codex medium icon size; inherit title `--color-base`
 * (and dark-mode token overrides) via currentColor — not progressive link colour.
 */
.navigation-card__title-logo {
	display: block;
	inline-size: var( --size-icon-medium );
	block-size: var( --size-icon-medium );
	flex-shrink: 0;
	color: inherit;
}

.navigation-card__title-icon {
	display: inline-flex;
	flex: 0 0 auto;
	align-items: center;
	color: var( --color-subtle );
}

.navigation-card__description {
	font-size: var( --font-size-medium );
	font-weight: var( --font-weight-normal );
	line-height: var( --line-height-medium );
	color: var( --color-subtle );
	overflow-wrap: anywhere;
}

.navigation-card__description :deep( p ) {
	margin-block: 0;
}

/*
 * External icons on links inside descriptions (rendered by ProseA, e.g.
 * Wikidata links) are shown, matching the supporting-text link. The icon
 * inherits the link colour (including hover / visited / active states) and
 * never shrinks away from the link text.
 */
.navigation-card__description :deep( .prose-link__external-icon ) {
	flex: 0 0 auto;
	color: inherit;
}

.navigation-card__supporting-text {
	/*
	 * Bottom-align in equal-height grids (`auto` absorbs free space). Codex
	 * **minimum** `--spacing-50` (8px) from the description via padding so the
	 * gap never collapses below 8px when free space is zero. Padding sits inside
	 * the supporting-text box so it remains immediately above the link when
	 * pinned to the card bottom.
	 */
	margin-block-start: auto;
	padding-block-start: var( --spacing-50 );
	font-size: var( --font-size-medium );
	font-weight: var( --font-weight-normal );
	line-height: var( --line-height-medium );
	color: var( --color-subtle );
	overflow-wrap: anywhere;
}

.navigation-card__supporting-text :deep( p ) {
	margin-block: 0;
}

/*
 * Codex Link mixin (`.cdx-mixin-link-base()`) expressed with design tokens —
 * https://doc.wikimedia.org/codex/latest/components/mixins/link.html
 * Project CSS is plain CSS (no Less), so tokens mirror the mixin rather than
 * importing `link.less`. External icon inherits link colour (Codex pattern).
 */
.navigation-card__supporting-text-link {
	display: inline-flex;
	align-items: center;
	gap: var( --spacing-25 );
	color: var( --color-link );
	border-radius: var( --border-radius-base );
	text-decoration: var( --text-decoration-none );
	cursor: pointer;
}

.navigation-card__supporting-text-link:visited {
	color: var( --color-link--visited );
}

.navigation-card__supporting-text-link:visited:hover {
	color: var( --color-link--visited--hover );
}

.navigation-card__supporting-text-link:visited:active {
	color: var( --color-link--visited--active );
}

.navigation-card__supporting-text-link:hover {
	color: var( --color-link--hover );
	text-decoration: var( --text-decoration-underline );
}

.navigation-card__supporting-text-link:active {
	color: var( --color-link--active );
	text-decoration: var( --text-decoration-underline );
}

.navigation-card__supporting-text-link:focus-visible {
	outline: var( --border-style-base ) var( --border-width-thick ) var( --outline-color-progressive--focus );
}

@supports not selector( :focus-visible ) {
	.navigation-card__supporting-text-link:focus {
		outline: var( --border-style-base ) var( --border-width-thick ) var( --outline-color-progressive--focus );
	}
}

.navigation-card__supporting-text-external-icon {
	flex: 0 0 auto;
	color: inherit;
}

.navigation-card__chips {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: var( --spacing-50 );
	inline-size: 100%;
	/* Pin chips under copy in equal-height grids (with or without supporting-text). */
	margin-block-start: auto;
}

/*
 * Landing Coolest Tool award chip — Codex purple100 background / purple600
 * text+icon in light (`--fd-landing-award-chip-*-light` on `.fd-landing-page`).
 * Dark invert is applied in `landing-page.css` via `*-dark` (same pattern as
 * the hero globe). Codex sets `.cdx-info-chip__text` to `--color-base`;
 * override that too.
 */
.navigation-card__chip--award.cdx-info-chip {
	background-color: var( --fd-landing-award-chip-background-color-light, #e6e0f0 );
	color: var( --fd-landing-award-chip-color-light, #7a6db7 );
	border-color: transparent;
}

.navigation-card__chip--award.cdx-info-chip :deep( .cdx-info-chip__text ),
.navigation-card__chip--award.cdx-info-chip :deep( .cdx-icon ) {
	color: var( --fd-landing-award-chip-color-light, #7a6db7 );
}

/*
 * Codex forces status icons on warning / error / success InfoChips and ignores
 * a null `icon` prop for those statuses. Catalog chips are label-only (Figma).
 */
.navigation-card__chips :deep( .cdx-info-chip__icon--vue ) {
	display: none;
}

/*
 * `--is-link` is only applied when the whole card is clickable (stretched
 * link rendered). Cards whose supporting-text is the link stay
 * non-interactive at the card level: no pointer cursor, no hover border.
 */
.navigation-card--is-link {
	cursor: pointer;
}

/* Outlined style: border darkens to the Codex interactive colour on hover / focus. */
.navigation-card--is-link:hover,
.navigation-card--is-link:has( .navigation-card__stretched-link:focus-visible ) {
	border-color: var( --border-color-interactive );
}

.navigation-card--is-link:has( .navigation-card__stretched-link:focus-visible ) {
	box-shadow: inset 0 0 0 2px var( --box-shadow-color-progressive--focus, var( --color-progressive ) );
}

/*
 * Suppress Codex Link focus outline on the invisible stretched hit target —
 * the card surface shows focus via inset box-shadow above.
 */
.navigation-card__stretched-link:focus,
.navigation-card__stretched-link:focus-visible {
	outline: 1px solid transparent;
}
</style>
