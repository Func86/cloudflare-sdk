/**
 * The OAuth scopes operations take. The spec's lists help say what a login may lack, but not
 * whether a call will work: some are missing, and a ruleset's has the scopes of every phase.
 */
import type { OAuthScopes, Operation } from './client.ts';

/** `Array.isArray` doesn't narrow a read-only array. */
export const isList = (scopes: OAuthScopes): scopes is readonly string[] => Array.isArray(scopes);

/** The scopes an operation lists for a call on an account or a zone, if it lists any. */
function scopesOn({ oauthScopes }: Pick<Operation, 'oauthScopes'>, on: 'account' | 'zone'): readonly string[] | undefined {
	const scopes = oauthScopes === undefined || isList(oauthScopes) ? oauthScopes : oauthScopes[on];
	// None can meet an empty list, so it says as little as none.
	return scopes?.length === 0 ? undefined : scopes;
}

/** The scopes an error names: with a 403, those the operation lists for the account or the zone its `route` calls. */
export function scopesOfFailure(operation: Pick<Operation, 'oauthScopes'>, route: string, status: number): readonly string[] | undefined {
	return status === 403 ? scopesOn(operation, route.startsWith('/zones/') ? 'zone' : 'account') : undefined;
}

type Scoped = Pick<Operation, 'oauthScopes'>;

/**
 * What an OAuth login with the `granted` scopes lacks for the operations called: lists of scopes,
 * each to be met by any one of its own. It's empty when nothing is known to be missing. One scope
 * that meets several operations is listed once: a read that takes `logs.read` or `logs.write`
 * adds nothing to a write that takes `logs.write`.
 *
 * Give each operation under what it's called on, as some take different scopes on an account and
 * on a zone, and a new version of the spec can split a list that was the same for both. One that
 * runs on neither, such as `user.get`, can go under either.
 *
 * Use this to ask for a scope, rather than to refuse a call or to promise that one will work. An
 * operation that lists no scopes, or none for that side, is left out, as the spec doesn't say
 * whether it needs one. One for rulesets lists the scopes of every phase, so `logs.write` alone
 * meets it on a zone, though it may not be enough for the phase of a WAF rule.
 */
export function missingScopes(
	called: { readonly account?: Iterable<Scoped>; readonly zone?: Iterable<Scoped> },
	granted: readonly string[] | ReadonlySet<string>,
): (readonly string[])[] {
	const held = new Set(granted);
	const lacking = (['account', 'zone'] as const)
		.flatMap((on) => Array.from(called[on] ?? [], (operation) => scopesOn(operation, on)))
		.filter((scopes) => scopes !== undefined)
		.filter((scopes) => !scopes.some((scope) => held.has(scope)));
	// A list that holds all of another is met by whatever meets that one. Of two alike, the first stays.
	const holds = (list: readonly string[], other: readonly string[]): boolean => other.every((scope) => list.includes(scope));
	return lacking.filter(
		(list, index) => !lacking.some((other, at) => at !== index && holds(list, other) && (at < index || !holds(other, list))),
	);
}
