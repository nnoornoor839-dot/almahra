// «القريب» — الفرسان وقائمة «يبقى» (بطاقة D:/المهره/notes/features/near-review/build-card.md؛ مسودة كودكس القسمان 3 و5). اختبار أحمر قبل البناء — 2026-12-11.
// ما وُسم «(يبقى)» أخضر قبل البناء وبعده؛ الباقي أحمر حتى يُبنى القريب.
// كل رقم من الدوال الحقيقية: QuranMeasure (الأسطر)، generalEntryPoints (النقاط)، ودوال الفرسان من index.html كما هي (tests/helpers/knights-r2-harness.cjs).
// لا يُنشأ ولا يُعدَّل أي مفتاح إجابة في tests/rules/؛ الأمثلة هنا حالات اختبار تُشتق أرقامها بالحساب، والأمثلة المرجعية تمر لاحقاً ببوابة الفحوص الثلاثة.
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { createHash } = require('node:crypto');
const N = require('./helpers/near-harness.cjs');
const K = require('./helpers/knights-r2-harness.cjs');
const B = require('./helpers/batch-12-harness.cjs');
const { harness: quickHarness, student: quickStudent, root, copy } = require('./helpers/quick-entry-harness.cjs');
const input = require('./rules/knights-answer-key.json');
const r2 = require('./rules/knights-r2-answer-key.json');

const DAYS = input.days;                       // 2026-11-22 … 2026-11-25 (أسبوع المفتاح، أربعة أيام دراسية)
const MULK_NEAR = [[67, 1], [67, 15]], MULK_NEW = [[67, 16], [67, 30]], NABA = [[78, 1], [78, 20]];
const weightOf = (from, to, mult = 1) => Math.round(Math.round(N.lines(from, to) * 10) * mult);   // صيغة البطاقة: round(round(lines×10)×mult)

function ctx() {
    const h = K.harness();
    const settings = { ...copy(h.settings), kindMult: { newMemorization: 3, review: 3, near: 1 } };
    return { h, settings, call: (name, ...args) => h.call(name, ...args) };
}
function newEntry(from, to, grade = 'excellent') {
    const m = N.QuranMeasure.measure({ spec: { from, to } });
    const s = N.generalEntryPoints({ lines: m.lines, kind: 'new', gradeId: grade, settings: N.pointsSettings() });
    return { kind: 'new', spec: { from, to }, iv: m.intervals, rep: 1, grade, mult: s.mult, points: s.points, at: 1, by: 'fake', heardBy: 't-a' };
}
function nearEntry(from, to, grade = 'excellent', mult = 1) {
    const m = N.QuranMeasure.measure({ spec: { from, to } });
    return { kind: 'near', spec: { from, to }, iv: m.intervals, rep: 1, grade, mult, points: N.nearPoints(from, to, grade, mult), at: 2, by: 'fake', heardBy: 't-a' };
}
const pupil = (id, history) => ({ id, name: 'طالب وهمي ' + id, halaqaId: 'a', joinedOn: '2026-11-01', history });
const present = (entries = {}, extra = {}) => ({ attended: true, entries, ...extra });

// ===================== وزن القريب =====================
test('وزن القريب في dayAcceptedWeightTenths = round(round(الأسطر×10)×المعامل) لكل تقدير مقبول، و«يُعاد» صفر؛ الجديد والمراجعة كما هما', () => {
    const { call, settings } = ctx();
    const w = weightOf(...MULK_NEAR);
    assert.equal(w, 160, 'الملك 1–15 = 160 عُشر وزن');
    for (const grade of ['excellent', 'very-good', 'good']) {
        const got = call('dayAcceptedWeightTenths', present({ near: nearEntry(...MULK_NEAR, grade) }), settings.kindMult);
        assert.deepEqual(got, { new: 0, review: 0, near: w, total: w }, grade);
    }
    assert.deepEqual(call('dayAcceptedWeightTenths', present({ near: nearEntry(...MULK_NEAR, 'repeat') }), settings.kindMult), { new: 0, review: 0, near: 0, total: 0 }, '«يُعاد» وزنه صفر');
    // المعامل المحفوظ في التسجيل يحكم (كالجديد والمراجعة).
    assert.equal(call('dayAcceptedWeightTenths', present({ near: nearEntry(...MULK_NEAR, 'excellent', 2) }), settings.kindMult).near, weightOf(...MULK_NEAR, 2));
    const both = call('dayAcceptedWeightTenths', present({ n: newEntry(...MULK_NEW), near: nearEntry(...MULK_NEAR) }), settings.kindMult);
    assert.deepEqual(both, { new: weightOf(...MULK_NEW, 3), review: 0, near: w, total: weightOf(...MULK_NEW, 3) + w });
});

test('ي6 (يبقى) قريب النبأ 1–20 ممتاز وحده = 8.4 نقطة، بلا ترشيح يومي', () => {
    const { call, settings } = ctx();
    const e = nearEntry(...NABA);
    assert.equal(N.round1(N.lines(...NABA)), 8.4); assert.equal(e.points, N.round1(N.lines(...NABA) * 1));
    assert.equal(e.points, 8.4, 'مثال البطاقة');
    const list = [pupil(901, { [DAYS[0]]: present({ near: e }) })];
    assert.deepEqual(call('getDayHalaqaKnights', DAYS[0], 'a', list, [], settings).names, [], 'القريب وحده لا يصنع فارس اليوم');
    assert.equal(call('knightsDayPointsTenths', list[0].history[DAYS[0]]), Math.round(e.points * 10), 'نقاطه محسوبة في اليوم');
});

test('شرط الترشيح new + review > 0: قريب وحده له وزن (near > 0) ومع ذلك لا يُرشَّح', () => {
    const { call, settings } = ctx();
    const day = present({ near: nearEntry(...MULK_NEAR) });
    const weight = call('dayAcceptedWeightTenths', day, settings.kindMult);
    assert.equal(weight.near, weightOf(...MULK_NEAR), 'وزن القريب يدخل dayAcceptedWeightTenths');
    assert.equal(weight.new + weight.review, 0);
    assert.deepEqual(call('getDayHalaqaKnights', DAYS[0], 'a', [pupil(901, { [DAYS[0]]: day })], [], settings).names, [], 'لا ترشيح بقريب منفرد');
});

test('فارس اليوم يتغير بقريب مع جديد: نقاط متساوية (51+سلوك 16 مقابل 51+قريب 16) ويحسم وزن القريب لصاحبه', () => {
    const { call, settings } = ctx();
    const near = nearEntry(...MULK_NEAR);
    const A = pupil(901, { [DAYS[0]]: present({ n: newEntry(...MULK_NEW) }, { criteria: { early: near.points }, criteriaPoints: near.points }) });
    const Bp = pupil(902, { [DAYS[0]]: present({ n: newEntry(...MULK_NEW), near }) });
    const pts = s => call('knightsDayPointsTenths', s.history[DAYS[0]]);
    assert.equal(pts(A), pts(Bp), 'شرط المثال: نقاط اليوم متساوية');
    const wA = call('dayAcceptedWeightTenths', A.history[DAYS[0]], settings.kindMult).total, wB = call('dayAcceptedWeightTenths', Bp.history[DAYS[0]], settings.kindMult).total;
    assert.equal(wB, wA + weightOf(...MULK_NEAR), 'وزن صاحب القريب = وزن الجديد + وزن القريب');
    assert.deepEqual(call('getDayHalaqaKnights', DAYS[0], 'a', [A, Bp], [], settings).names, [Bp.name], 'فارس اليوم صاحب القريب وحده (لا تعادل)');
});

test('تعادل أسبوع (ترشيح واحد لكلٍّ ووزن جديد متساوٍ) يُحسم بوزن قريب قبل نقاط الأسبوع', () => {
    const { call, settings } = ctx();
    const near = nearEntry(...MULK_NEAR, 'good');
    const empty = { [DAYS[2]]: present(), [DAYS[3]]: present() };
    const A = pupil(901, { [DAYS[0]]: present({ n: newEntry(...MULK_NEW) }, { criteria: { early: 5, manners: 5 }, criteriaPoints: 10 }), [DAYS[1]]: present({ n: newEntry(...MULK_NEW, 'good') }), ...empty });
    const Bp = pupil(902, { [DAYS[0]]: present({ n: newEntry(...MULK_NEW, 'good') }), [DAYS[1]]: present({ n: newEntry(...MULK_NEW), near }), ...empty });
    const range = { startStr: DAYS[0], endStr: DAYS[3] }, list = [A, Bp];
    const ranked = call('rankHalaqaWeekKnights', range, 'a', 1, list, [], settings);
    const a = ranked.nominees.find(s => s.id === 901), b = ranked.nominees.find(s => s.id === 902);
    assert.deepEqual([a.nominations, b.nominations], [[DAYS[0]], [DAYS[1]]], 'شرط المثال: ترشيح واحد لكلٍّ');
    assert.equal(a.weightTenths.new, b.weightTenths.new, 'شرط المثال: وزن الجديد متساوٍ');
    assert.ok(a.weekPointsTenths > b.weekPointsTenths, 'شرط المثال: نقاط الأسبوع لـA أعلى');
    assert.equal(b.weightTenths.near, weightOf(...MULK_NEAR), 'وزن القريب في الأسبوع');
    assert.equal(b.weightTenths.total, b.weightTenths.new + b.weightTenths.review + weightOf(...MULK_NEAR));
    assert.deepEqual(ranked.knights.map(s => s.id), [902], 'الفارس صاحب وزن القريب (الوزن قبل النقاط)');
    const row = call('buildWeekKnightsRow', range, settings.halaqas.find(h => h.id === 'a'), list, [], settings);
    assert.deepEqual(row.knights.map(s => s.id), [902]);
    assert.equal(row.kindMult.near, 1, 'لقطة السطر تحفظ معامل القريب حين يوجد تسجيل قريب');
});

test('إصلاح 2: سطر تجميد فيه قريب وإعدادات قديمة بلا kindMult.near يكتب المعامل الافتراضي 1', () => {
    const { call, settings } = ctx();
    delete settings.kindMult.near;
    const range = { startStr: DAYS[0], endStr: DAYS[3] };
    const list = [pupil(901, { [DAYS[0]]: present({ n: newEntry(...MULK_NEW), near: nearEntry(...MULK_NEAR) }) })];
    const row = call('buildWeekKnightsRow', range, settings.halaqas.find(h => h.id === 'a'), list, [], settings);
    assert.equal(row.kindMult.near, 1);
    assert.doesNotMatch(JSON.stringify(row.kindMult), /undefined/);
});

test('أسبوع مجمّد (يبقى) لا يتغير بقريب أُضيف بعده: ensureWeekKnightsFrozen لا يكتب، والسطر المحفوظ كما هو', async () => {
    const frozen = {};
    for (let d = new Date('2026-08-30T12:00:00Z'); d <= new Date('2026-11-29T12:00:00Z'); d.setUTCDate(d.getUTCDate() + 7)) frozen[d.toISOString().slice(0, 10)] = { seconds: 1 };
    const h = B.admin({ today: '2026-12-06', frozen });
    const before = JSON.stringify(h.state.season.weekKnightsLog);
    let saves = 0, reads = 0;
    Object.assign(h.ctx.window.almahraPrograms, { getSeasonFromServer: async () => h.state.season, getStudentsFromServer: async () => { reads++; return []; },
        getSettingsFromServer: async () => h.state.settings, saveWeekKnightsRows: async () => { saves++; return { success: true, season: h.state.season }; } });
    h.ctx.fixtures.push({ id: 20, name: B.name(20), halaqaId: 'h-asr-A', history: { [B.WEEK]: present({ near: nearEntry(...MULK_NEAR) }) } });
    h.run('measureReady = () => true');
    h.install('knightsEndedWeeks', 'knightsClockWarning');   // داخل try الدالة: ReferenceError يُبتلع فلا يحمّله autoCall
    const result = await h.call.async('ensureWeekKnightsFrozen()');
    assert.equal(result.ok, true, JSON.stringify(result));
    assert.equal(saves, 0, 'لا إعادة تجميد'); assert.equal(reads, 0, 'لا قراءة طلاب لأسبوع مجمّد');
    assert.equal(JSON.stringify(h.state.season.weekKnightsLog), before, 'السطر المحفوظ بلا تغيير');
});

// ===================== قائمة «يبقى» ي1–ي7 =====================
const TODAY_Q = '2026-11-01';
function quick(entries) {
    return quickHarness(quickStudent(entries, { direction: 'up', lastSurah: 67, lastAyah: 15 }));
}

test('ي1 (يبقى) الجديد وحده يقدّم آخر محفوظ؛ القريب لا يقدّمه («يُعاد» لا يقدّم أيضاً)', () => {
    const h1 = quick({ near: nearEntry(...MULK_NEAR) });
    assert.deepEqual(copy(h1.run('computeGeneralFrontier(students[0])')), { surah: 67, ayah: 15 }, 'قريب وحده: آخر محفوظ الملك 15');
    const h2 = quick({ near: nearEntry(...MULK_NEAR), n: newEntry(...MULK_NEW) });
    assert.deepEqual(copy(h2.run('computeGeneralFrontier(students[0])')), { surah: 67, ayah: 30 }, 'قريب + جديد ممتاز: الملك 30');
    const h3 = quick({ near: nearEntry([67, 1], [67, 30]) });
    assert.deepEqual(copy(h3.run('computeGeneralFrontier(students[0])')), { surah: 67, ayah: 15 }, 'قريب يتجاوز الحد (بيانات شاذة) لا يقدّم أيضاً');
});

test('ي2 (يبقى) المراجعة باسمها واقتراحها: اقتراح المراجعة لا يتأثر بتسجيل قريب', () => {
    const plain = quick({}), withNear = quick({ near: nearEntry(...MULK_NEAR) });
    assert.deepEqual(copy(withNear.run('generalQuickSuggestions(students[0])')), copy(plain.run('generalQuickSuggestions(students[0])')));
});

test('ي4 (يبقى) التحضير المنزلي لا يعدّ القريب: قريب الملك 1–15 (16 سطراً) وحده لا يستوفي الجديد ولا المراجعة', () => {
    const h = quick({});
    h.state.settings.stages = [{ id: 'stage1', name: 'ابتدائي' }];
    h.ctx.__e = [nearEntry(...MULK_NEAR)];
    assert.deepEqual(copy(h.run('homePrepMissing(students[0], __e)')), ['الجديد 8 أسطر', 'المراجعة وجه']);
});

test('قرار 16: القريب يزيد المراجعة في الوحدات الخمس ولا يزيد الجديد، مع بقاء نقاطه', () => {
    const near = nearEntry(...MULK_NEAR);
    const withNear = quick({ n: newEntry(...MULK_NEW), near }), plain = quick({ n: newEntry(...MULK_NEW) });
    for (const h of [withNear, plain]) h.install('generalRecitationTotals');
    const totals = h => copy(h.run('generalRecitationTotals(students[0])'));
    assert.deepEqual(totals(withNear).new, totals(plain).new);
    const measured = N.QuranMeasure.measure({ spec: { from: MULK_NEAR[0], to: MULK_NEAR[1] } });
    for (const unit of ['ayahs', 'pages', 'quarters', 'hizb', 'juz'])
        assert.equal(totals(withNear).review[unit] - totals(plain).review[unit], measured[unit], unit);
    const pts = h => h.run(`dayStats(students[0].history['${TODAY_Q}']).points`);
    assert.equal(N.round1(pts(withNear) - pts(plain)), near.points); assert.equal(near.points, 16);
});

test('قرار 16: عمود «الحفظ المقبول» يضم القريب في جزء المراجعة ويطابق المجموع', () => {
    const vm = require('node:vm');
    const html = fs.readFileSync(root + '/index.html', 'utf8');
    const body = html.match(/const memorized = s => \{[\s\S]*?\n            \};/)[0];
    const memorized = vm.runInNewContext(`(() => { ${body}; return memorized; })()`);
    const s = { weightTenths: { new: 450, review: 450, near: 150, total: 1050 },
        weightMultipliers: { new: 3, review: 3, near: 1 } };
    assert.equal(memorized(s), 'جديد 1.0 وجه · مراجعة 2.0');
});

test('ي7 (يبقى) بصمات مفاتيح الإجابة القديمة حرفياً، وfixture بلا near يعطي الفرسان والخطوات نفسها وشكل الوزن {new, review, total}', () => {
    assert.equal(createHash('sha256').update(require('./helpers/batch-12-audit.cjs').beforeBatch12(fs.readFileSync(root + '/tests/rules/knights-r2-answer-key.json', 'utf8'), 'tests/rules/knights-r2-answer-key.json')).digest('hex'),
        '3752066efcecd2ed440809b43166f88f97329f5589a0dbd983cb48b9f52ba804');
    assert.equal(createHash('sha256').update(fs.readFileSync(root + '/tests/rules/knights-answer-key.json')).digest('hex'),
        '44b02f9751c555db0ea23c74aa0061a5a77367ae45df9c1ec35d186a868cd0f6');
    const h = K.harness();
    assert.ok(!JSON.stringify(h.list).includes('"near"'), 'شرط المثال: fixture بلا near');
    for (const id of ['a', 'b', 'c', 'd', 'e', 'f', 'g']) {
        const row = h.row(id);
        assert.deepEqual(row.knights.map(s => s.name), r2.knights[id], id);
        for (const s of row.nominees) assert.deepEqual(Object.keys(s.weightTenths), ['new', 'review', 'total'], id + ' ' + s.name);
        assert.doesNotMatch(JSON.stringify(row.steps), /قريب/, id + ': لا ذكر للقريب في أسبوع بلا قريب');
        assert.equal(JSON.stringify(h.call('buildRevealSteps', row)), JSON.stringify(row.steps));
    }
});
