/** Loads the OpenAPI document: a local one, or the `openapi.json` of a cloudflare/api-schemas commit. */
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { OpenApiDocument } from './spec.ts';

/** Reads the document at `path`, or else the one at `commit`, which it fetches once into `.cache`. */
export async function loadDocument(commit: string, path?: string): Promise<OpenApiDocument> {
	if (path !== undefined) {
		return JSON.parse(readFileSync(path, 'utf8')) as OpenApiDocument;
	}
	// Not `openapi.<sha>.json`, which held Forge's release of the same commit, a different document.
	const cached = join('.cache', `api-schemas.${commit}.json`);
	if (existsSync(cached)) {
		return JSON.parse(readFileSync(cached, 'utf8')) as OpenApiDocument;
	}
	const url = `https://raw.githubusercontent.com/cloudflare/api-schemas/${commit}/openapi.json`;
	const response = await fetch(url);
	if (!response.ok) {
		throw new Error(`Failed to fetch ${url}: ${response.status} ${response.statusText}`);
	}
	const text = await response.text();
	// Parsed before it's kept, and written beside it first, under a name of this process's own,
	// so neither a cut write nor another generator's write is read as the document.
	const doc = JSON.parse(text) as OpenApiDocument;
	mkdirSync('.cache', { recursive: true });
	const partial = `${cached}.${process.pid}.partial`;
	try {
		writeFileSync(partial, text);
		renameSync(partial, cached);
	} catch (error) {
		rmSync(partial, { force: true });
		throw error;
	}
	return doc;
}
