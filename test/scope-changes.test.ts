import assert from 'node:assert/strict';
import { test } from 'node:test';
import { reportScopeChanges } from '../generator/scope-changes.ts';
import type { Schema } from '../generator/spec.ts';

const operations = (scopes: Readonly<Record<string, readonly string[] | undefined>>): Map<string, Schema> =>
	new Map(Object.entries(scopes).map(([key, names]) => [key, names === undefined ? {} : { 'x-forge-oauth-scopes': names }]));

test('scope changes are grouped by kind and then by change, and only for an operation in both documents', () => {
	// As the spec changed Logpush's reads on 2026-12-08.
	const before = operations({
		'GET /zones/{zone_id}/logpush/jobs': ['logs.read', 'logs.write'],
		'GET /zones/{zone_id}/logpush/jobs/{job_id}': ['logs.read', 'logs.write'],
		'GET /dns': ['dns.read', 'dns.write'],
		'GET /gone': ['x.read'],
		'GET /user': undefined,
		'GET /zones': undefined,
		'GET /queues': ['queues.write'],
		'GET /ssl': ['ssl.read'],
		'GET /swapped': ['a.read'],
	});
	const after = operations({
		'GET /zones/{zone_id}/logpush/jobs': ['logs.write'],
		'GET /zones/{zone_id}/logpush/jobs/{job_id}': ['logs.write'],
		// Another order is the same scopes.
		'GET /dns': ['dns.write', 'dns.read'],
		'GET /new': ['y.read'],
		'GET /user': ['user.read'],
		'GET /zones': ['user.read'],
		'GET /queues': ['queues.write', 'queues.read'],
		'GET /ssl': undefined,
		'GET /swapped': ['b.read'],
	});
	assert.deepEqual(reportScopeChanges(before, after), [
		'operations whose OAuth scopes change: 7',
		// What can break a login comes first, however few operations it's for.
		'  3 lose some, so a login with only those may no longer do:',
		'    -logs.read: GET /zones/{zone_id}/logpush/jobs, GET /zones/{zone_id}/logpush/jobs/{job_id}',
		'    -a.read, +b.read: GET /swapped',
		'  1 gain some:',
		'    +queues.read: GET /queues',
		'  1 no longer list any, which says nothing of what they take:',
		'    -ssl.read: GET /ssl',
		'  2 list some for the first time, which they may have taken before:',
		'    +user.read: GET /user, GET /zones',
	]);
	assert.deepEqual(reportScopeChanges(before, before), ['operations whose OAuth scopes change: 0']);
});

test('a change to many operations names the first ten', () => {
	const keys = Array.from({ length: 12 }, (_, index) => `GET /${index}`);
	const all = (names: readonly string[]): Map<string, Schema> => operations(Object.fromEntries(keys.map((key) => [key, names])));
	const [, , line] = reportScopeChanges(all(['a.read']), all(['a.write']));
	assert.equal(line, `    -a.read, +a.write: ${keys.slice(0, 10).join(', ')} and 2 more`);
});
