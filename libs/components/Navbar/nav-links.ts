export function filterNavLinks<T extends { href: string; feature?: 'vibegame' }>(
	links: readonly T[],
	vibegameEnabled: boolean,
): T[] {
	return links.filter((link) => link.feature !== 'vibegame' || vibegameEnabled);
}
