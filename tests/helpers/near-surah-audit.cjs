'use strict';
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const sha = text => crypto.createHash('sha256').update(text).digest('hex');

function beforeNearSurah(text, file = 'index.html') {
    text = require('./supervisor-edit-audit.cjs').beforeSupervisorEdit(text, file);
    const row = require('../rules/design-expectation-audit.json').nearSurah?.changes.find(x => x.file === file);
    if (!row) return text;
    const normalized = text.replaceAll('\r\n', '\n');
    if (sha(normalized) !== row.sha256) return text;
    const lines = normalized.split('\n');
    if (!row.hunks.every(h => JSON.stringify(lines.slice(h.newLine - 1, h.newLine - 1 + h.after.length)) === JSON.stringify(h.after))) return text;
    for (const h of [...row.hunks].reverse()) {
        assert.deepEqual(lines.slice(h.newLine - 1, h.newLine - 1 + h.after.length), h.after, file + ': category 39 exact hunk');
        lines.splice(h.newLine - 1, h.after.length, ...h.before);
    }
    const reversed = lines.join('\n');
    assert.equal(sha(reversed), row.beforeSha256, file + ': category 39 reverse hash');
    return reversed;
}

module.exports = { beforeNearSurah };
