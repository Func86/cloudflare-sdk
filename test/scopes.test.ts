import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createClient, type Operation } from '../src/client.ts';
import { missingScopes } from '../src/scopes.ts';

const operation = (oauthScopes?: Operation['oauthScopes']): Operation => ({ method: 'GET', route: '/a', ...(oauthScopes ? { oauthScopes } : {}) });
const read = operation(['dns.read', 'dns.write']);
const write = operation(['dns.write']);
const jobs: Operation = {
	method: 'GET',
	route: '/{account_or_zone}/{account_or_zone_id}/logpush/jobs',
	accountOrZone: true,
	oauthScopes: { account: ['account-logs.write'], zone: ['logs.write'] },
};

test('any one of the scopes an operation lists is enough', () => {
	assert.deepEqual(missingScopes({ zone: [read] }, ['dns.read']), []);
	assert.deepEqual(missingScopes({ zone: [read] }, new Set(['dns.write', 'zone.read'])), []);
	assert.deepEqual(missingScopes({ zone: [read, write] }, ['dns.read']), [['dns.write']]);
	assert.deepEqual(missingScopes({}, []), []);
});

test('a list that another one meets is left out, and one of two alike stays', () => {
	assert.deepEqual(missingScopes({ zone: [read, write, operation(['zone.read'])] }, []), [['dns.write'], ['zone.read']]);
	assert.deepEqual(missingScopes({ zone: [read, operation(['dns.write', 'dns.read'])] }, []), [['dns.read', 'dns.write']]);
	// Across an account's and a zone's too.
	assert.deepEqual(missingScopes({ account: [read], zone: [write] }, []), [['dns.write']]);
});

test('an operation takes the scopes of what it is called on, an account, a zone or both', () => {
	assert.deepEqual(missingScopes({ zone: [jobs] }, ['logs.write']), []);
	assert.deepEqual(missingScopes({ account: [jobs] }, ['logs.write']), [['account-logs.write']]);
	assert.deepEqual(missingScopes({ account: [jobs], zone: [jobs] }, []), [['account-logs.write'], ['logs.write']]);
	// One that lists the same for both takes them on either.
	assert.deepEqual(missingScopes({ account: [write] }, []), missingScopes({ zone: [write] }, []));
});

test('an operation that lists no scopes, or none for that side, is not called missing', () => {
	assert.deepEqual(missingScopes({ account: [operation()] }, []), []);
	assert.deepEqual(missingScopes({ zone: [operation({ account: ['x.read'] })] }, []), []);
	// Nor one that lists an empty one, which nothing could meet, and which would hide the others.
	assert.deepEqual(missingScopes({ zone: [operation([]), operation(['b.read'])] }, []), [['b.read']]);
	assert.deepEqual(missingScopes({ account: [operation({ account: [], zone: ['b.read'] })] }, []), []);
});

test('a 403 has the scopes of the account or the zone called, and no other failure has any', async () => {
	const failure = async (status: number, from: Operation, fields: object): Promise<unknown> => {
		const cf = createClient({ token: 't', fetch: () => Promise.resolve(Response.json({ success: false, errors: [{ code: 10000, message: 'Authentication error' }] }, { status })) });
		const error: unknown = await cf.send(from, fields).catch((thrown: unknown) => thrown);
		return (error as { oauthScopes?: unknown }).oauthScopes;
	};
	assert.deepEqual(await failure(403, jobs, { zone_id: 'z' }), ['logs.write']);
	assert.deepEqual(await failure(403, jobs, { account_id: 'a' }), ['account-logs.write']);
	assert.deepEqual(await failure(403, read, {}), ['dns.read', 'dns.write']);
	assert.equal(await failure(403, operation(), {}), undefined);
	assert.equal(await failure(401, read, {}), undefined);
	assert.equal(await failure(404, read, {}), undefined);
});
