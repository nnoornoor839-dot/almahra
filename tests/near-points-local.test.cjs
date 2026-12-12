// «القريب» — النقاط والإعدادات والحارس (بطاقة D:/المهره/notes/features/near-review/build-card.md؛ القراران 2 و10؛ المرحلة 0). اختبار أحمر قبل البناء — 2026-12-11.
// ما وُسم «(يبقى)» أخضر قبل البناء وبعده؛ الباقي أحمر حتى يُبنى القريب. الأمثلة السلبية تبدأ بضابط من الميزة نفسها (قبول قريب صالح)، فلا تخضرّ بلا معنى.
// الأرقام كلها من QuranMeasure الحقيقي وgeneralEntryPoints الحقيقية؛ الأرقام الحرفية (16/12/8/0، 48) هي أمثلة القبول في البطاقة ومسودة كودكس القسم 4، وتُطابَق بالحساب.
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const N = require('./helpers/near-harness.cjs');
const { harness, student, source, root, copy } = require('./helpers/quick-entry-harness.cjs');

const MULK = [[67, 1], [67, 15]];
const L_MULK = N.lines(...MULK);   // 16 سطراً (15.999999999999998 من الميزان)
const store = fs.readFileSync(path.join(root, 'programs-store.js'), 'utf8');
function migrate(settings) {
    const defs = store.slice(store.indexOf('export const PROGRAM_DEFS'), store.indexOf('// الحالة الداخلية')).replace('export ', '');
    const ctx = vm.createContext({ input: copy(settings) });
    vm.runInContext(defs + '\n' + source('migrateSettings', store), ctx);
    return copy(vm.runInContext("migrateSettings('general', input)", ctx));
}
// الحساب المستقل بنص القرار 2: الأسطر × المعامل × نسبة التقدير، مقرّباً إلى عُشر كما في general-points.js.
const byDecision = (l, mult, percent) => Math.max(0, Math.round(Math.round(l * mult * percent / 100 * 1e6) / 1e6 * 10) / 10);
const nearScore = (gradeId, kindMult = N.KIND_MULT) => N.generalEntryPoints({ lines: L_MULK, kind: 'near', gradeId, settings: N.pointsSettings(kindMult) });

// ===================== المرحلة 0: الإعدادات =====================
test('م0-1 الإعدادات الافتراضية للبرنامج العام: kindMult.near = 1 وfeatures.near = false (والبقية كما هي)', () => {
    const d = N.H.PROGRAM_DEFS.general.defaultSettings;
    assert.equal(d.kindMult.near, 1, 'kindMult.near');
    assert.equal(d.features.near, false, 'features.near مطفأ افتراضياً');
    assert.equal(d.kindMult.newMemorization, 3); assert.equal(d.kindMult.review, 1);
});

test('م0-2 migrateSettings يضيف kindMult.near = 1 وfeatures.near = false لإعدادات بلا مفتاح، ولا يمسّ قيمة مقصودة', () => {
    const old = { kindMult: { newMemorization: 3, review: 3 }, features: { knights: true } };
    const { settings, changed } = migrate(old);
    assert.equal(changed, true);
    assert.equal(settings.kindMult.near, 1, 'kindMult.near أُضيف');
    assert.equal(settings.features.near, false, 'features.near أُضيف مطفأً');
    assert.equal(settings.kindMult.review, 3, 'معامل المراجعة المقصود باقٍ (القرار 10: لا تعديل تلقائي)');
    const kept = migrate({ kindMult: { newMemorization: 3, review: 3, near: 2 }, features: { near: true } }).settings;
    assert.equal(kept.kindMult.near, 2, 'معامل قريب مقصود لا يُستبدل'); assert.equal(kept.features.near, true, 'مفتاح مشغَّل لا يُطفأ');
});

test('م0-3 (يبقى) isFeatureEnabled يعدّ المفتاح الغائب مفعّلاً — لذلك شرط القريب features.near === true من الإعداد الخام لا isFeatureEnabled', () => {
    assert.match(store, /isFeatureEnabled: \(featureName\) => \{[\s\S]*?return p\.settings\.features\[featureName\] !== false;/);
});

// ===================== القرار 2 والقرار 10: generalEntryPoints =====================
test('ق2 generalEntryPoints يقبل near: الملك 1–15 (16 سطراً) ممتاز 16، جيد جداً 12، جيد 8، يُعاد 0؛ المعامل 1 بلا سقف', () => {
    assert.equal(N.round1(L_MULK), 16, 'الميزان: الملك 1–15 = 16 سطراً');
    const expected = { excellent: 16, 'very-good': 12, good: 8, repeat: 0 };
    for (const g of N.GRADES) {
        let got;
        try { got = nearScore(g.id); } catch (e) { assert.fail(`generalEntryPoints({kind:'near'}) رُفض: ${e.message}`); }
        assert.equal(got.points, byDecision(L_MULK, 1, g.percent), g.name + ': الأسطر × 1 × النسبة');
        assert.equal(got.points, expected[g.id], g.name + ': مثال البطاقة');
        assert.equal(got.mult, 1, g.name + ': معامل القريب');
    }
    // بلا سقف: البقرة 1–200 (القرار 2 «بلا سقف وبلا شرائح»).
    const long = N.lines([2, 1], [2, 200]);
    const p = N.generalEntryPoints({ lines: long, kind: 'near', gradeId: 'excellent', settings: N.pointsSettings() }).points;
    assert.equal(p, byDecision(long, 1, 100));
});

test('ق2 generalEntryPoints للقريب يقرأ kindMult.near من الإعدادات (لا يعدّ القريب مراجعة ولا جديداً)', () => {
    let a, b;
    try { a = nearScore('excellent', { newMemorization: 3, review: 3, near: 1 }); b = nearScore('excellent', { newMemorization: 3, review: 3, near: 2 }); }
    catch (e) { assert.fail(`generalEntryPoints({kind:'near'}) رُفض: ${e.message}`); }
    assert.equal(a.points, byDecision(L_MULK, 1, 100)); assert.equal(b.points, byDecision(L_MULK, 2, 100)); assert.equal(b.mult, 2);
    assert.throws(() => nearScore('excellent', { newMemorization: 3, review: 3 }), /معامل/, 'بلا kindMult.near: رفض صريح لا افتراض صامت');
});

test('ق10 مع إعداد المراجعة 3: الملك 1–15 مراجعة ممتاز = 48 والقريب نفسه = 16 (لا تعديل تلقائي لمعامل القريب)', () => {
    const review = N.generalEntryPoints({ lines: L_MULK, kind: 'review', gradeId: 'excellent', settings: N.pointsSettings() });
    assert.equal(review.points, byDecision(L_MULK, 3, 100)); assert.equal(review.points, 48);
    let near;
    try { near = nearScore('excellent'); } catch (e) { assert.fail(`generalEntryPoints({kind:'near'}) رُفض: ${e.message}`); }
    assert.equal(near.points, 16); assert.equal(near.mult, 1);
});

test('(يبقى) generalEntryPoints للجديد والمراجعة كما هو: الملك 16–30 جديد ممتاز = 51، ونوع غير معروف يُرفض', () => {
    assert.equal(N.entryPoints('new', [67, 16], [67, 30]), byDecision(N.lines([67, 16], [67, 30]), 3, 100));
    assert.equal(N.entryPoints('new', [67, 16], [67, 30]), 51);
    assert.throws(() => N.generalEntryPoints({ lines: 5, kind: 'golden', gradeId: 'excellent', settings: N.pointsSettings() }), /نوع التسميع غير معروف/);
});

// ===================== canWriteHistory =====================
const D = '2026-11-01';
function guard(options = {}) {
    const near = Object.hasOwn(options, 'near') ? options.near : true;
    const h = harness(student({}, { direction: 'up', lastSurah: 67, lastAyah: 15 }));
    Object.assign(h.state.settings, { grades: copy(N.GRADES), kindMult: { ...N.KIND_MULT } });
    h.state.settings.features = { ...h.state.settings.features };
    if (near !== undefined) h.state.settings.features.near = near;
    const check = (value, key = 'near') => { h.ctx.__f = { [`history.${D}.entries.${key}`]: value }; return h.run('canWriteHistory(__f)'); };
    return { h, check };
}
const validNear = (extra = {}) => {
    const m = N.QuranMeasure.measure({ spec: { from: MULK[0], to: MULK[1] } });
    return { kind: 'near', spec: { from: MULK[0], to: MULK[1] }, iv: m.intervals.flat(), rep: 1, grade: 'excellent', mult: 1, points: 16, heardBy: 't1', at: 1, by: 'fake-admin', ...extra };
};

test('canWriteHistory يقبل entries.near صالحاً (الملك 1–15 ممتاز، 16 نقطة، معامل 1) والمفتاح مشغَّل', () => {
    const { h, check } = guard();
    assert.equal(check(validNear()), true, 'رُفض القريب الصالح: ' + JSON.stringify(h.state.messages.slice(-1)));
    for (const [g, p] of [['very-good', 12], ['good', 8], ['repeat', 0]]) assert.equal(check(validNear({ grade: g, points: p })), true, g);
});

test('canWriteHistory يرفض قريباً غير صالح: مفتاح مطفأ/غائب، بلا spec، سورتان، من > إلى، rep ≠ 1، iv لا يطابق المدى، تقدير مجهول، نقاط أو معامل خطأ', () => {
    const { check } = guard();
    assert.equal(check(validNear()), true, 'ضابط: القريب الصالح مقبول');
    const bad = {
        'بلا spec': (() => { const v = validNear(); delete v.spec; return v; })(),
        'سورتان': validNear({ spec: { from: [67, 20], to: [68, 3] }, iv: N.QuranMeasure.measure({ spec: { from: [67, 20], to: [68, 3] } }).intervals.flat() }),
        'من > إلى': validNear({ spec: { from: [67, 15], to: [67, 1] } }),
        'rep = 2': validNear({ rep: 2, points: 32 }),
        'iv لا يطابق spec': validNear({ iv: N.QuranMeasure.measure({ spec: { from: [67, 1], to: [67, 30] } }).intervals.flat() }),
        'تقدير مجهول': validNear({ grade: 'great' }),
        'نقاط خطأ': validNear({ points: 48 }),
        'معامل خطأ': validNear({ mult: 3, points: 48 }),
        'بلا heardBy صالح': validNear({ heardBy: 'nobody' })
    };
    for (const [label, value] of Object.entries(bad)) assert.equal(check(value), false, label);
    for (const near of [false, undefined]) assert.equal(guard({ near }).check(validNear()), false, `features.near = ${near}: لا كتابة قريب`);
});

test('canWriteHistory (يبقى) يرفض نوعاً ثالثاً غير القريب كما كان، ويقبل الجديد الصالح', () => {
    const { check } = guard();
    assert.equal(check({ ...validNear(), kind: 'golden' }), false, 'golden');
    assert.equal(check({ ...validNear(), kind: 'nearby' }), false, 'nearby');
    const m = N.QuranMeasure.measure({ spec: { from: [67, 16], to: [67, 30] } });
    assert.equal(check({ kind: 'new', spec: { from: [67, 16], to: [67, 30] }, iv: m.intervals.flat(), rep: 1, grade: 'excellent', mult: 3, points: 51, heardBy: 't1', at: 1, by: 'fake-admin' }, 'e1'), true);
});
