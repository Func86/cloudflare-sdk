/** Compares the OAuth scopes two documents list, as one bump can make the same change to hundreds of operations. */
import type { Schema } from './spec.ts';

/** How many operations a change names before it only counts them. */
const NAMED = 10;
/** The kinds of change, in the order to read them: only the first can break a login that worked. */
const KINDS = {
	lose: 'lose some, so a login with only those may no longer do',
	gain: 'gain some',
	unlisted: 'no longer list any, which says nothing of what they take',
	listed: 'list some for the first time, which they may have taken before',
} as const;

const scopesOf = (operation: Schema): string[] => (operation['x-forge-oauth-scopes'] ?? []) as string[];

/**
 * The lines that report the operations, by `METHOD /route`, that are in both documents and whose
 * OAuth scopes change, by the kind of change and then by the change. One that takes the account or
 * the zone mostly lists none of its own, so its copies on one account and one zone stand for it.
 */
export function reportScopeChanges(before: ReadonlyMap<string, Schema>, after: ReadonlyMap<string, Schema>): string[] {
	const changes = { lose: new Map<string, string[]>(), gain: new Map<string, string[]>(), unlisted: new Map<string, string[]>(), listed: new Map<string, string[]>() };
	for (const [key, operation] of after) {
		const was = before.get(key);
		if (was === undefined) {
			continue;
		}
		const [old, now] = [scopesOf(was), scopesOf(operation)];
		const lost = old.filter((name) => !now.includes(name)).sort();
		const gained = now.filter((name) => !old.includes(name)).sort();
		if (lost.length + gained.length > 0) {
			const kind = old.length === 0 ? 'listed' : now.length === 0 ? 'unlisted' : lost.length > 0 ? 'lose' : 'gain';
			const change = [...lost.map((name) => `-${name}`), ...gained.map((name) => `+${name}`)].join(', ');
			changes[kind].set(change, [...(changes[kind].get(change) ?? []), key]);
		}
	}
	const count = (kind: keyof typeof KINDS): number => [...changes[kind].values()].flat().length;
	const kinds = (Object.keys(KINDS) as (keyof typeof KINDS)[]).filter((kind) => changes[kind].size > 0);
	return [
		`operations whose OAuth scopes change: ${kinds.reduce((total, kind) => total + count(kind), 0)}`,
		...kinds.flatMap((kind) => [
			`  ${count(kind)} ${KINDS[kind]}:`,
			...[...changes[kind]]
				.sort(([, a], [, b]) => b.length - a.length)
				.map(([change, keys]) => `    ${change}: ${keys.slice(0, NAMED).join(', ')}${keys.length > NAMED ? ` and ${keys.length - NAMED} more` : ''}`),
		]),
	];
}
