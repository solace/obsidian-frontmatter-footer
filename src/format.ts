// Pure helpers with no Obsidian dependency, so they can be unit-tested directly.

export interface FooterItem {
	label: string;
	value: string;
}

/** Splits the comma-separated setting into trimmed, non-empty property names. */
export function parsePropertyList(properties: string): string[] {
	return properties
		.split(',')
		.map((key) => key.trim())
		.filter((key) => key.length > 0);
}

/**
 * Picks the requested properties from a note's frontmatter, in the order requested.
 * Keys match case-insensitively; labels keep the casing from the setting.
 * Missing and empty values are skipped.
 */
export function getFooterItems(
	frontmatter: Record<string, unknown>,
	keys: string[]
): FooterItem[] {
	const valuesByLowerKey = new Map<string, unknown>();
	for (const [key, value] of Object.entries(frontmatter)) {
		valuesByLowerKey.set(key.toLowerCase(), value);
	}

	const items: FooterItem[] = [];
	for (const key of keys) {
		// Missing, null, '' and lists with no non-empty entries all format to ''.
		const value = formatValue(valuesByLowerKey.get(key.toLowerCase()));
		if (value === '') continue;
		items.push({ label: key, value });
	}
	return items;
}

export function formatValue(value: unknown): string {
	if (value === null || value === undefined) return '';
	if (typeof value === 'string') return value;
	if (typeof value === 'number' || typeof value === 'boolean' || typeof value === 'bigint') {
		return String(value);
	}
	if (Array.isArray(value)) {
		return value
			.map(formatValue)
			.filter((entry) => entry !== '')
			.join(', ');
	}
	// Nested YAML objects: show their contents instead of "[object Object]".
	return JSON.stringify(value) ?? '';
}
