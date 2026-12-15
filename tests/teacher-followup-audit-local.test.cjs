'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const cp = require('node:child_process');
const crypto = require('node:crypto');
const { beforeTeacherFollowup } = require('./helpers/teacher-followup-audit.cjs');
const root = path.resolve(__dirname, '..'), base = 'f55f5cd';
const sha = text => crypto.createHash('sha256').update(text).digest('hex');
const current = file => fs.readFileSync(path.join(root, file), 'utf8').replaceAll('\r\n', '\n');
const git = (...args) => cp.execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 1 << 26 }).trim();
const existsAtBase = file => cp.spawnSync('git', ['cat-file', '-e', `${base}:${file}`], { cwd: root }).status === 0;
const filesSince = () => [...new Set([...git('diff', '--name-only', base).split(/\r?\n/),
    ...git('ls-files', '--others', '--exclude-standard').split(/\r?\n/)])].filter(Boolean).sort();

test('الفئة 41: بصمات كل تغيير وملف جديد وعكس القطع إلى f55f5cd', () => {
    const audit = require('./rules/design-expectation-audit.json'), row = audit.teacherFollowup;
    assert.equal(row.category, 41); assert.equal(row.baseline, base);
    assert.equal(row.reason, audit.categories['41']);
    assert.deepEqual(row.reverseChain.slice(0, 2), ['teacherFollowup', 'supervisorEdit']);
    const all = filesSince();
    const changed = all.filter(file => file !== 'tests/rules/design-expectation-audit.json' && existsAtBase(file));
    assert.deepEqual(row.changes.map(r => r.file).sort(), changed);
    for (const r of row.changes) {
        const original = cp.execFileSync('git', ['show', `${base}:${r.file}`], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 26 }).replaceAll('\r\n', '\n');
        assert.equal(r.beforeSha256, sha(original), r.file + ' base');
        assert.equal(r.sha256, sha(current(r.file)), r.file + ' current');
        assert.equal(beforeTeacherFollowup(current(r.file), r.file), original, r.file + ' reverse');
    }
    const added = all.filter(file => !existsAtBase(file));
    assert.deepEqual(row.addedFiles.map(r => r.file).sort(), added);
    for (const r of row.addedFiles) assert.equal(r.sha256, sha(current(r.file)), r.file);
    for (const file of ['firestore.rules', 'general-points.js', 'programs-store.js', 'tv.js', 'data-store.js', 'auth.js'])
        assert.equal(git('diff', '--name-only', base, '--', file), '', file);
});
