'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const cp = require('node:child_process');
const crypto = require('node:crypto');
const { beforeBatch12 } = require('./helpers/batch-12-audit.cjs');
const { beforeNear } = require('./helpers/near-audit.cjs');
const root = path.resolve(__dirname, '..');
const base = '8da66c1';
const sha = text => crypto.createHash('sha256').update(text).digest('hex');
const current = file => fs.readFileSync(path.join(root, file), 'utf8').replaceAll('\r\n', '\n');
const git = (...args) => cp.execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 1 << 26 }).trim();
const existsAtBase = file => cp.spawnSync('git', ['cat-file', '-e', `${base}:${file}`], { cwd: root }).status === 0;
const filesSince = () => [...new Set([...git('diff', '--name-only', base).split(/\r?\n/),
    ...git('ls-files', '--others', '--exclude-standard').split(/\r?\n/)])].filter(Boolean).sort();

test('الفئة 37: كل قطعة معدّلة تُعكس إلى 8da66c1 وبصمتها مطابقة', () => {
    const audit = require('./rules/design-expectation-audit.json'), row = audit.batch12;
    assert.equal(row.category, 37);
    assert.equal(row.baseline, base);
    assert.equal(row.reason, audit.categories['37']);
    assert.deepEqual(row.reverseChain.slice(0, 2), ['batch12', 'tvKnightsReveal']);
    const changed = filesSince().filter(file => file !== 'tests/rules/design-expectation-audit.json' && existsAtBase(file)
        && (!audit.near.changes.some(r => r.file === file) || row.changes.some(r => r.file === file))
        && (!audit.nearSurah.changes.some(r => r.file === file) || row.changes.some(r => r.file === file)) && (!audit.supervisorEdit.changes.some(r => r.file === file) || row.changes.some(r => r.file === file)) && (!audit.teacherFollowup.changes.some(r => r.file === file) || row.changes.some(r => r.file === file)));
    assert.deepEqual(row.changes.map(r => r.file).sort(), changed);
    for (const file of ['index.html', 'tv.js']) assert.ok(row.changes.some(r => r.file === file), file);
    for (const r of row.changes) {
        const original = cp.execFileSync('git', ['show', `${base}:${r.file}`], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 26 }).replaceAll('\r\n', '\n');
        assert.equal(r.beforeSha256, sha(original), r.file + ' base');
        assert.equal(r.sha256, sha(beforeNear(current(r.file), r.file)), r.file + ' current');
        assert.equal(beforeBatch12(current(r.file), r.file), original, r.file + ' reverse');
    }
});

test('الفئة 37: الملفات المضافة فقط مسجّلة، والمحظورات لم تُمس', () => {
    const row = require('./rules/design-expectation-audit.json').batch12;
    const added = filesSince().filter(file => !existsAtBase(file) && !require('./rules/design-expectation-audit.json').near.addedFiles.some(r => r.file === file)
        && !require('./rules/design-expectation-audit.json').nearSurah.addedFiles.some(r => r.file === file) && !require('./rules/design-expectation-audit.json').supervisorEdit.addedFiles.some(r => r.file === file) && !require('./rules/design-expectation-audit.json').teacherFollowup.addedFiles.some(r => r.file === file));
    assert.deepEqual(row.addedFiles.map(r => r.file).sort(), added);
    for (const r of row.addedFiles) assert.equal(r.sha256, sha(beforeNear(current(r.file), r.file)), r.file);
    for (const file of ['firestore.rules', 'auth.js', 'data-store.js', 'tv-reveal.js', 'tv-reveal.css'])
        assert.equal(git('diff', '--name-only', base, '--', file), '', file);
    for (const file of ['general-points.js', 'programs-store.js']) {
        const original = cp.execFileSync('git', ['show', `${base}:${file}`], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 26 }).replaceAll('\r\n', '\n');
        assert.equal(beforeNear(current(file), file), original, file + ' remains untouched before near');
    }
});
