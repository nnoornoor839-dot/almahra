'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const cp = require('node:child_process');
const { beforeNearSurah } = require('./helpers/near-surah-audit.cjs');

const root = path.resolve(__dirname, '..');
const html = () => fs.readFileSync(path.join(root, 'index.html'), 'utf8').replaceAll('\r\n', '\n');

test('الفئة 39: عكس المنتج إلى 086a349 بالقطع المسجّلة', () => {
    const original = cp.execFileSync('git', ['show', '086a349:index.html'], { cwd:root, encoding:'utf8', maxBuffer:1 << 26 }).replaceAll('\r\n', '\n');
    assert.equal(beforeNearSurah(html()), original);
});

test('الفئة 39: حد القريب في الواجهة والحساب يسمّي السورة المقترحة وآيتها', () => {
    const matches = html().match(/teacherNearPointLabel\(\{ surah:basis\.surah, ayah:basis\.to \}\)/g) || [];
    assert.equal(matches.length, 2);
});
