// Node types only for tests; plugin code must not assume Node APIs (they're unavailable on mobile).
/// <reference types="node" />
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { formatValue, getFooterItems, parsePropertyList } from './format.ts';

describe('parsePropertyList', () => {
	it('trims names and drops empty entries', () => {
		assert.deepEqual(parsePropertyList(' up ,related,, ,next '), ['up', 'related', 'next']);
	});

	it('returns nothing for an empty setting', () => {
		assert.deepEqual(parsePropertyList(''), []);
		assert.deepEqual(parsePropertyList(' , '), []);
	});
});

describe('getFooterItems', () => {
	it('keeps the order of the requested keys, not the frontmatter', () => {
		const items = getFooterItems({ related: 'b', up: 'a' }, ['up', 'related']);
		assert.deepEqual(items, [
			{ label: 'up', value: 'a' },
			{ label: 'related', value: 'b' },
		]);
	});

	it('matches keys case-insensitively and labels with the requested casing', () => {
		assert.deepEqual(getFooterItems({ UP: '[[Home]]' }, ['Up']), [
			{ label: 'Up', value: '[[Home]]' },
		]);
	});

	it('skips missing, null, empty-string and empty-list values', () => {
		const frontmatter = { a: null, b: '', c: [], d: [null], e: [null, ''] };
		assert.deepEqual(getFooterItems(frontmatter, ['a', 'b', 'c', 'd', 'e', 'missing']), []);
	});

	it('keeps falsy values that are real data', () => {
		assert.deepEqual(getFooterItems({ count: 0, done: false }, ['count', 'done']), [
			{ label: 'count', value: '0' },
			{ label: 'done', value: 'false' },
		]);
	});

	it('returns nothing when no keys are requested', () => {
		assert.deepEqual(getFooterItems({ up: 'a' }, []), []);
	});
});

describe('formatValue', () => {
	it('joins lists with commas', () => {
		assert.equal(formatValue(['[[A]]', '[[B]]']), '[[A]], [[B]]');
	});

	it('shows nested objects as JSON instead of [object Object]', () => {
		assert.equal(formatValue({ note: 'x' }), '{"note":"x"}');
		assert.equal(formatValue([{ note: 'x' }]), '{"note":"x"}');
	});

	it('drops empty list entries instead of leaving stray commas', () => {
		assert.equal(formatValue(['a', null, '', 'b']), 'a, b');
	});
});
