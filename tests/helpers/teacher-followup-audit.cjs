'use strict';
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const sha = text => crypto.createHash('sha256').update(text).digest('hex');

// الفئة 41 «متابعة إدخال المعلمين»: تعكس القطع المسجّلة إلى f55f5cd ببصمتها، فترى التدقيقات الأقدم نسختها كما كانت.
function beforeTeacherFollowup(text, file = 'index.html') {
    const row = require('../rules/design-expectation-audit.json').teacherFollowup?.changes.find(x => x.file === file);
    if (!row) return text;
    const normalized = text.replaceAll('\r\n', '\n');
    if (sha(normalized) !== row.sha256) return text;
    const lines = normalized.split('\n');
    for (const h of [...row.hunks].reverse()) {
        assert.deepEqual(lines.slice(h.newLine - 1, h.newLine - 1 + h.after.length), h.after, file + ': category 41 exact hunk');
        lines.splice(h.newLine - 1, h.after.length, ...h.before);
    }
    const reversed = lines.join('\n');
    assert.equal(sha(reversed), row.beforeSha256, file + ': category 41 reverse hash');
    return reversed;
}
module.exports = { beforeTeacherFollowup };
