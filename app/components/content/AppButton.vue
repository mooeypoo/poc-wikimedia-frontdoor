<script setup lang="ts">
import { CdxButton, CdxButtonGroup, CdxIcon, type ButtonGroupItem } from '@wikimedia/codex'
import {
	cdxIconArrowNext,
	cdxIconLinkExternal,
	type Icon
} from '@wikimedia/codex-icons'

/**
 * Navigation button used from Markdown (`::app-button`). Two modes:
 *
 * 1. **Single CTA** (`href` + `label`): renders Codex `CdxButton`
 *    (`action="progressive"` `weight="primary"`) so shell prose-link colour
 *    rules cannot wash out the label (custom `<a>` chrome lost to
 *    `.frontdoor-shell__main a`).
 * 2. **Button group** (`buttons`): renders Codex `CdxButtonGroup`. Codex groups
 *    are always neutral, normal-weight buttons, so `size` does not apply and
 *    the group cannot match the progressive primary styling of mode 1.
 *    When `buttons` is non-empty it takes precedence over `href` / `label`.
 *
 * Click navigates internally via `navigateTo` or opens external URLs. Labels
 * are BiDi-isolated.
 *
 * **Routing (both modes):** Path-based `href` values (`/…`) always use in-app
 * `navigateTo`, even when MDC passes a boolean `external` / `external=""`
 * attribute. Only non-path destinations honour `external` or an absolute
 * `http(s):` URL for new-tab behaviour. (Same path-vs-absolute split as
 * {@link LandingSectionCta}.)
 *
 * MDC single:
 *   `::app-button{href="/get-started" label="Get started" size="large" icon-end="arrowNext"}`
 *
 * MDC group (YAML props block):
 *
 *     ::app-button
 *     ---
 *     buttons:
 *       - label: Get started
 *         href: /get-started
 *         icon: arrowNext
 *       - label: Documentation
 *         href: https://example.org/docs
 *       - label: Coming soon
 *         href: /soon
 *         disabled: true
 *     ---
 *     ::
 */
interface AppButtonItem {
	href: string
	label: string
	/** Same semantics as the top-level `external` prop. */
	external?: boolean | string
	/** Allowlisted: `arrowNext`. External links get the external glyph automatically. */
	icon?: string
	disabled?: boolean
}

interface ResolvedItem extends ButtonGroupItem {
	href: string
	external: boolean | string | undefined
	endIcon: Icon | undefined
}

const props = withDefaults( defineProps<{
	/** Destination for single-CTA mode. Ignored when `buttons` is non-empty. */
	href?: string
	/** Label for single-CTA mode. Ignored when `buttons` is non-empty. */
	label?: string
	/**
	 * Prefer absolute `http(s):` URLs for off-platform destinations. When set
	 * on a non-path `href`, forces new-tab + external icon. Ignored for `/…`
	 * paths (including MDC empty-string boolean `external=""`).
	 */
	external?: boolean | string
	/** Codex Button size (`medium` default, `large` for landing hero). Single mode only. */
	size?: 'medium' | 'large' | string
	/**
	 * Optional end icon. Allowlisted: `arrowNext`. Empty = no end icon
	 * (external links still show the external glyph when treated as external).
	 * Single mode only; group items use their own `icon`.
	 */
	iconEnd?: string
	/** Two or more items switch the component into button-group mode. */
	buttons?: AppButtonItem[]
	/** Disables every button in the group. Group mode only. */
	disabled?: boolean
}>(), {
	href: '',
	label: '',
	external: false,
	size: 'medium',
	iconEnd: '',
	buttons: () => [],
	disabled: false
} )

/**
 * True when MDC/Vue marks a CTA as explicitly external.
 *
 * MDC boolean attributes arrive as `""`; treat that like `true` / `"true"`.
 *
 * @param flag Raw `external` value.
 * @returns Whether the flag is set in a truthy MDC-compatible form.
 */
function isExplicitExternalFlag( flag: boolean | string | undefined ): boolean {
	return flag === true || flag === '' || flag === 'true'
}

/**
 * True for in-app destinations. Path shape wins over `external` so
 * `::app-button{href="/get-started" external}` still routes via `navigateTo`.
 *
 * @param href Destination.
 * @returns Whether `href` is a root-relative Front Door path.
 */
function isInternalHref( href: string ): boolean {
	return href.startsWith( '/' )
}

/**
 * True when activation should open a new tab (and show the external glyph).
 * Never true for internal paths.
 *
 * @param href Destination.
 * @param external Raw `external` value.
 * @returns Whether the destination is treated as off-platform HTTP(S).
 */
function isExternalHttpHref( href: string, external: boolean | string | undefined ): boolean {
	if ( isInternalHref( href ) ) {
		return false
	}
	return isExplicitExternalFlag( external ) || /^https?:/i.test( href )
}

/**
 * Navigates to a href (internal router or external window).
 *
 * @param href Destination.
 * @param external Raw `external` value.
 * @returns Promise that resolves when internal navigation finishes.
 */
async function activate( href: string, external: boolean | string | undefined ): Promise<void> {
	if ( isInternalHref( href ) ) {
		await navigateTo( href )
		return
	}
	if ( !import.meta.client ) {
		return
	}
	if ( isExternalHttpHref( href, external ) ) {
		window.open( href, '_blank', 'noopener,noreferrer' )
		return
	}
	window.location.assign( href )
}

function resolveIcon( name: string | undefined ): Icon | undefined {
	const iconName = ( name ?? '' ).trim()
	if ( iconName === 'arrowNext' || iconName === 'cdxIconArrowNext' ) {
		return cdxIconArrowNext
	}
	return undefined
}

const isGroup = computed( (): boolean => props.buttons.length > 0 )

/* ---------- Single CTA mode ---------- */

const isExternalHttp = computed( (): boolean => {
	return isExternalHttpHref( props.href, props.external )
} )

const resolvedEndIcon = computed( (): Icon | undefined => {
	return resolveIcon( props.iconEnd )
} )

const buttonSize = computed( (): 'medium' | 'large' => {
	return props.size === 'large' ? 'large' : 'medium'
} )

async function onActivate(): Promise<void> {
	await activate( props.href, props.external )
}

/* ---------- Group mode ---------- */

/**
 * Codex needs a unique `value` per button; the index is stable for static
 * Markdown and maps a click back to its `href`.
 */
const groupItems = computed( (): ResolvedItem[] => {
	return props.buttons.map( ( item, index ) => ( {
		value: index,
		label: item.label,
		disabled: item.disabled,
		href: item.href,
		external: item.external,
		endIcon: resolveIcon( item.icon ) ??
			( isExternalHttpHref( item.href, item.external ) ? cdxIconLinkExternal : undefined )
	} ) )
} )

/**
 * Looks up the resolved item behind a slot's `ButtonGroupItem`.
 *
 * @param button Item passed to the default slot by Codex.
 * @returns The matching resolved item, if any.
 */
function itemFor( button: ButtonGroupItem ): ResolvedItem | undefined {
	return groupItems.value.find( ( candidate ) => candidate.value === button.value )
}

async function onGroupClick( value: string | number ): Promise<void> {
	const item = groupItems.value.find( ( candidate ) => candidate.value === value )
	if ( item ) {
		await activate( item.href, item.external )
	}
}
</script>

<template>
	<CdxButtonGroup
		v-if="isGroup"
		class="app-button app-button--group"
		:buttons="groupItems"
		:disabled="disabled"
		@click="onGroupClick"
	>
		<template #default="{ button }">
			<bdi>{{ button.label }}</bdi>
			<CdxIcon
				v-if="itemFor( button )?.endIcon"
				:icon="itemFor( button )!.endIcon!"
				size="medium"
				:flip-for-rtl="itemFor( button )!.endIcon === cdxIconArrowNext"
			/>
		</template>
	</CdxButtonGroup>
	<CdxButton
		v-else
		action="progressive"
		weight="primary"
		:size="buttonSize"
		class="app-button"
		@click="onActivate"
	>
		<bdi>{{ label }}</bdi>
		<CdxIcon
			v-if="resolvedEndIcon"
			:icon="resolvedEndIcon"
			size="medium"
			:flip-for-rtl="true"
		/>
		<CdxIcon
			v-else-if="isExternalHttp"
			:icon="cdxIconLinkExternal"
			size="medium"
		/>
	</CdxButton>
</template>
