// «القريب عند انتقال السور + تحصين الإعدادات» (دفعة 13) — اختبار أحمر قبل البناء، 2026-12-13.
// البطاقة: D:/المهره/notes/features/near-review/surah-transition-card.md (أمثلة القبول 1–25)، والأمثلة 1–17 بتفاصيلها من
// D:/المهره/notes/fast-track-prompts/near-surah-boundary-consult-codex-out.md §4، والمثال 9 معدَّل بقرار المالك 20 (الموضع اليدوي يمتلئ كغيره).
// الطريقة: index.html الحقيقية في Chrome بلا واجهة فوق tests/helpers/teacher-ui-harness.cjs (فايربيس وهمي) عبر tests/helpers/near-harness.cjs، بعرض 390.
// كل رقم نقاط يُحسب هنا بـQuranMeasure وgeneralEntryPoints الحقيقيين ثم يُطابَق بالأعشار المكتوبة في البطاقة (CARD_TENTHS).
// ف18: إعدادات النسختين الحيتين تُقرأ وقت التشغيل من النسخة الاحتياطية (لا تُنسخ إلى ملف)؛ تُستبدل منها halaqas وteachers فقط بحلقات الأداة،
// لأن المعلم الوهمي t1 وطلابه في الحلقة a1 لا وجود لهم في الحلقات الحية.
// الاتجاه: direction 'down' (من البقرة نحو الناس) أو 'up' (من الناس نحو البقرة)، كما في generalNextPoint (index.html ~10531).
'use strict';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const cp = require('node:child_process');
const crypto = require('node:crypto');
const vm = require('node:vm');
const N = require('./helpers/near-harness.cjs');

let browser;
before(async () => { browser = await N.launch(); });
after(async () => { await browser?.close(); });

// أعشار نقاط القريب كما كُتبت في البطاقة/§4 (لا تُستعمل بديلاً عن الحساب، بل تُطابَق به).
const CARD_TENTHS = { 1: 330, 2: 330, 3: 30, 4: 21, 5: 330, 6: 330, 7: 7110, 8: 1690, 9: 1690, 10: 0, 11: 160, 12: 120, 13: 330, 14: 0, 15: 0, 16: 160, 17: 30, 18: 160, 23: 330 };   // 23: البطاقة تقول «الملك كاملة» بلا رقم؛ 330 = مدى ف1 نفسه
const PAST = '2026-11-18';     // يوم دراسي قبل TODAY (2026-11-22)
const PAST2 = '2026-11-17';
const UID = N.H.TEACHER_USER.uid;
const tenths = p => Math.round(Number(p) * 10);
const OFF_FIRST = 'لا قريب اليوم: الجديد من أول السورة';
const CALC_ERROR = 'تعذّر حساب النقاط — أبلغ المشرف';

// تسجيل جديد محفوظ (دليل إكمال، أو جديد اليوم المحفوظ).
function newEntry(from, to, extra = {}) {
    const m = N.QuranMeasure.measure({ spec: { from, to } });
    return { kind: 'new', spec: { from, to }, iv: m.intervals.flat(), rep: 1, grade: 'excellent', mult: 3, points: N.entryPoints('new', from, to),
        heardBy: 't1', halaqaId: 'a1', stageId: 'primary', at: 5, by: UID, ...extra };
}
const day = entries => ({ attended: true, hijri: 'وهمي', entries });
// الطالب 1 (أحمد، حلقة a1) بالمعطى المطلوب؛ history يُستبدل كاملاً.
const student1 = mods => ({ mods: { 1: { history: {}, ...mods } } });

async function nearRange(page, from, to) {
    if (from !== undefined) await N.setField(page, 'quick_near_fromAyah', from);
    if (to !== undefined) await N.setField(page, 'quick_near_toAyah', to);
}
// القريب مملوء غير معطّل بالمدى المتوقع.
async function expectNearFilled(page, surahName, from, to, label) {
    const st = await N.nearState(page);
    assert.ok(st, label + ': قسم القريب غير موجود');
    assert.equal(st.disabled, false, `${label}: القريب معطّل («${st.offLine}») والمتوقع ${surahName} ${from}–${to}`);
    assert.equal(st.offLine, '', label + ': سطر تعطيل ظاهر');
    assert.match(st.surah, new RegExp(surahName), `${label}: سطر السورة «${st.surah}»`);
    assert.deepEqual([st.from, st.to], [String(from), String(to)], label + ': المدى المملوء');
    return st;
}
// «ممتاز» ثم «تأكيد»؛ pages = عدد الصفحات المتوقع في سؤال الطول، أو null إن لم يُتوقع سؤال.
async function confirmNear(page, pages, gradeLabel = 'ممتاز') {
    const st = await N.nearState(page);
    if (!st.gradePressed.includes(gradeLabel)) await N.grade(page, 'near', gradeLabel);
    await N.pressConfirm(page, 'near');
    const sh = await N.sheets(page);
    if (pages == null) assert.deepEqual(sh, [], 'لا سؤال طول متوقع: ' + JSON.stringify(sh));
    else {
        assert.equal(sh.length, 1, 'ورقة سؤال الطول');
        assert.ok(N.norm(sh[0].text).startsWith(N.norm(`القريب أكثر من ${pages < 3 ? 'صفحتين' : pages + ' ' + (pages <= 10 ? 'صفحات' : 'صفحة')}. هل سمّعته كله؟`)), 'نص سؤال الطول: ' + sh[0].text);
        await N.H.sheetButton(page, 'نعم');
    }
    assert.equal(await N.confirmed(page, 'near'), true, 'تأكيد القريب');
}
// يحفظ ويعيد تسجيل القريب بعد مطابقة مداه ونقاطه بالحساب وبالبطاقة.
async function saveAndCheckNear(h, id, ex, spec, gradeId = 'excellent', options = {}) {
    const d = await N.save(h, id, options);
    const e = d?.entries?.near;
    assert.ok(e, `ف${ex}: لا entries.near بعد الحفظ: ` + JSON.stringify(d?.entries));
    assert.deepEqual(e.spec, spec, `ف${ex}: مدى القريب المحفوظ`);
    const computed = N.nearPoints(spec.from, spec.to, gradeId);
    assert.equal(e.points, computed, `ف${ex}: النقاط = الحساب الحقيقي`);
    assert.equal(e.mult, 1, `ف${ex}: معامل القريب`);
    assert.equal(tenths(computed), CARD_TENTHS[ex], `ف${ex}: الحساب ${tenths(computed)} عُشراً لا يطابق البطاقة ${CARD_TENTHS[ex]}`);
    return d;
}
// انتقال سورة بعد التأكيد والحفظ: المثال القياسي (المعطى، الجديد، السورة المتوقعة).
async function transitionCase({ ex, mods, newTo, surahName, surah, last, pages }) {
    const h = await N.teacherPage(browser, student1(mods));
    try {
        await N.openQuick(h, 1); await N.requireNear(h.page);
        await N.newTo(h.page, ...newTo);
        await expectNearFilled(h.page, surahName, 1, last, `ف${ex} بعد تأكيد الجديد`);
        await confirmNear(h.page, pages);
        await saveAndCheckNear(h, 1, ex, { from: [surah, 1], to: [surah, last] });
        assert.deepEqual(h.errors, [], 'أخطاء الصفحة');
    } finally { await h.close(); }
}

// ===================== الجزء أ: قاعدة انتقال السورة =====================
test('ns ف1 الملك 30، down، جديد القلم 1–5 ⇒ القريب الملك 1–30 مملوء جاهز؛ سؤال «أكثر من 2 صفحات»؛ ممتاز = 330 عُشراً', () =>
    transitionCase({ ex: 1, mods: { direction: 'down', lastSurah: 67, lastAyah: 30 }, newTo: [68, 5], surahName: 'الملك', surah: 67, last: 30, pages: 2 }));

test('ns ف2 الملك 25، down، جديد واحد الملك 26 ← القلم 5 في الجلسة ⇒ الملك 1–30 كاملة مع تداخل 26–30 (القرار 19)؛ 330', () =>
    transitionCase({ ex: 2, mods: { direction: 'down', lastSurah: 67, lastAyah: 25 }, newTo: [68, 5], surahName: 'الملك', surah: 67, last: 30, pages: 2 }));

test('ns ف3 الضحى والشرح أُكملتا أمس (آخر محفوظ الشرح 8)، down، جديد التين 1–4 ⇒ الشرح 1–8 بلا سؤال طول؛ 30', () =>
    transitionCase({ ex: 3, mods: { direction: 'down', lastSurah: 92, lastAyah: 21,
        history: { [PAST]: day({ e_d: newEntry([93, 1], [93, 11], { at: 1 }), e_s: newEntry([94, 1], [94, 8], { at: 2 }) }) } },
    newTo: [95, 4], surahName: 'الشرح', surah: 94, last: 8, pages: null }));

test('ns ف4 (سلوك قائم) بدأ القلم أمس (القلم 1–5)، down، جديد القلم 6–10 ⇒ لا انتقال اليوم: القلم 1–5؛ 21', async () => {
    const h = await N.teacherPage(browser, student1({ direction: 'down', lastSurah: 67, lastAyah: 30, history: { [PAST]: day({ e_q: newEntry([68, 1], [68, 5]) }) } }));
    try {
        await N.openQuick(h, 1); await N.requireNear(h.page);
        await N.newTo(h.page, 68, 10);
        await expectNearFilled(h.page, 'القلم', 1, 5, 'ف4');
        await confirmNear(h.page, null);
        await saveAndCheckNear(h, 1, 4, { from: [68, 1], to: [68, 5] });
    } finally { await h.close(); }
});

test('ns ف5 الملك 30، up، جديد التحريم 1–5 ⇒ الملك 1–30؛ سؤال «أكثر من 2 صفحات»؛ 330', () =>
    transitionCase({ ex: 5, mods: { direction: 'up', lastSurah: 67, lastAyah: 30 }, newTo: [66, 5], surahName: 'الملك', surah: 67, last: 30, pages: 2 }));

test('ns ف6 الملك 25، up، جديد اليوم المحفوظ الملك 26–30 ثم الورقة التحريم 1–5 ⇒ الملك 1–30 (المحفوظ في تاريخ الإدخال + المؤكَّد)؛ 330', () =>
    transitionCase({ ex: 6, mods: { direction: 'up', lastSurah: 67, lastAyah: 25, history: { [N.TODAY]: day({ e_t: newEntry([67, 26], [67, 30]) }) } },
        newTo: [66, 5], surahName: 'الملك', surah: 67, last: 30, pages: 2 }));

test('ns ف7 البقرة 286، down، جديد آل عمران 1–5 ⇒ البقرة 1–286؛ «أكثر من 47 صفحات»؛ 7110', () =>
    transitionCase({ ex: 7, mods: { direction: 'down', lastSurah: 2, lastAyah: 286 }, newTo: [3, 5], surahName: 'البقرة', surah: 2, last: 286, pages: 47 }));

test('ns ف8 الكهف 110 (أُكمل بجديد مقبول أمس)، up، جديد الإسراء 1–5 ⇒ الكهف 1–110؛ «أكثر من 11 صفحات»؛ 1690', () =>
    transitionCase({ ex: 8, mods: { direction: 'up', lastSurah: 18, lastAyah: 99, history: { [PAST]: day({ e_k: newEntry([18, 100], [18, 110]) }) } },
        newTo: [17, 5], surahName: 'الكهف', surah: 18, last: 110, pages: 11 }));

test('ns ف9 (معدَّل بالقرار 20) الكهف 110 بموضع يدوي فقط (آخر محفوظ مكتوب، ثم تصحيح موضع)، up، الإسراء 1–5 ⇒ الكهف 1–110 مملوء؛ سؤال الطول؛ 1690', async () => {
    const variants = {
        'آخر محفوظ مكتوب بلا تسجيلات': { direction: 'up', lastSurah: 18, lastAyah: 110 },
        'تصحيح موضع frontierFix': { direction: 'up', lastSurah: 19, lastAyah: 1, frontierFix: { surah: 18, ayah: 110, at: 1 } }
    };
    for (const [name, mods] of Object.entries(variants)) {
        const h = await N.teacherPage(browser, student1(mods));
        try {
            await N.openQuick(h, 1); await N.requireNear(h.page);
            await N.newTo(h.page, 17, 5);
            await expectNearFilled(h.page, 'الكهف', 1, 110, `ف9 (${name})`);
            await confirmNear(h.page, 11);
            await saveAndCheckNear(h, 1, 9, { from: [18, 1], to: [18, 110] });
        } finally { await h.close(); }
    }
});

test('ns ف10 (سلوك قائم) لا آخر محفوظ، up، أول إنجاز الناس 1–6 ⇒ القسم معطّل «لا قريب اليوم: الجديد من أول السورة»؛ لا تسجيل قريب', async () => {
    const h = await N.teacherPage(browser, { mods: { 4: { direction: 'up' } } });
    try {
        await N.openQuick(h, 4); await N.requireNear(h.page);
        await h.page.locator('#generalQuickSection .tch-position-none').click(); await h.page.waitForTimeout(80);
        await N.newTo(h.page, 114, 6);
        const st = await N.nearState(h.page);
        assert.equal(st.disabled, true, 'القريب معطّل');
        assert.equal(st.offLine, OFF_FIRST);
        const d = await N.save(h, 4);
        assert.deepEqual(N.nearEntries(d), [], 'لا تسجيل قريب');
        assert.equal(CARD_TENTHS[10], 0);
    } finally { await h.close(); }
});

test('ns ف11 (سلوك قائم) الملك 15، down، جديد الملك 16–20 ⇒ الملك 1–15؛ ممتاز = 160', async () => {
    const h = await N.teacherPage(browser, student1({ direction: 'down', lastSurah: 67, lastAyah: 15 }));
    try {
        await N.openQuick(h, 1); await N.requireNear(h.page);
        await N.newTo(h.page, 67, 20);
        await expectNearFilled(h.page, 'الملك', 1, 15, 'ف11');
        await confirmNear(h.page, null);
        await saveAndCheckNear(h, 1, 11, { from: [67, 1], to: [67, 15] });
    } finally { await h.close(); }
});

test('ns ف12 (سلوك قائم) الملك 15، down، بلا جديد؛ القريب وحده «جيد جداً» ⇒ يُحفظ وحده بلا ورقة؛ 120', async () => {
    const h = await N.teacherPage(browser, student1({ direction: 'down', lastSurah: 67, lastAyah: 15 }));
    try {
        await N.openQuick(h, 1); await N.requireNear(h.page);
        await N.openSec(h.page, 'near');
        await expectNearFilled(h.page, 'الملك', 1, 15, 'ف12');
        await confirmNear(h.page, null, 'جيد جداً');
        const d = await saveAndCheckNear(h, 1, 12, { from: [67, 1], to: [67, 15] }, 'very-good', { onlySheet: 'forbid' });
        assert.deepEqual(Object.keys(d.entries), ['near']);
    } finally { await h.close(); }
});

test('ns ف13 الملك 30 (أُكمل بجديد مقبول)، down؛ يوم غياب، ثم القلم 1–5 في يوم الحضور ⇒ الملك 1–30 في يوم الحضور؛ 330', () =>
    transitionCase({ ex: 13, mods: { direction: 'down', lastSurah: 67, lastAyah: 19,
        history: { [PAST2]: day({ e_m: newEntry([67, 20], [67, 30]) }), [PAST]: { attended: false, absence: 'unexcused' } } },
    newTo: [68, 5], surahName: 'الملك', surah: 67, last: 30, pages: 2 }));

test('ns ف14 (سلوك قائم) الملك 15، down، جديد 16–20؛ سُئل القريب ونسي ⇒ «يُعاد» مؤكَّد ومسجَّل بصفر', async () => {
    const h = await N.teacherPage(browser, student1({ direction: 'down', lastSurah: 67, lastAyah: 15 }));
    try {
        await N.openQuick(h, 1); await N.requireNear(h.page);
        await N.newTo(h.page, 67, 20);
        await expectNearFilled(h.page, 'الملك', 1, 15, 'ف14');
        await confirmNear(h.page, null, 'يُعاد');
        const d = await N.save(h, 1);
        assert.deepEqual({ grade: d.entries.near?.grade, points: d.entries.near?.points, spec: d.entries.near?.spec },
            { grade: 'repeat', points: 0, spec: { from: [67, 1], to: [67, 15] } });
        assert.equal(tenths(d.entries.near.points), CARD_TENTHS[14]);
    } finally { await h.close(); }
});

test('ns ف15 (سلوك قائم) الملك 15، down، جديد 16–20؛ لم يُسأل القريب ⇒ مقترح 1–15 بلا تقدير ولا تأكيد ولا تسجيل', async () => {
    const h = await N.teacherPage(browser, student1({ direction: 'down', lastSurah: 67, lastAyah: 15 }));
    try {
        await N.openQuick(h, 1); await N.requireNear(h.page);
        await N.newTo(h.page, 67, 20);
        const st = await expectNearFilled(h.page, 'الملك', 1, 15, 'ف15');
        assert.deepEqual([st.confirmed, st.gradePressed], [false, []]);
        const d = await N.save(h, 1);
        assert.deepEqual(N.nearEntries(d), []);
        assert.equal(CARD_TENTHS[15], 0);
    } finally { await h.close(); }
});

test('ns ف16 (القرار 11) الملك 15، down؛ عُدّل الجديد بعد تأكيد القريب من النهاية 20 إلى 25 ⇒ يُلغى تأكيد القريب ويُعاد ملؤه 1–15؛ بعد إعادة التأكيد 160', async () => {
    const h = await N.teacherPage(browser, student1({ direction: 'down', lastSurah: 67, lastAyah: 15 }));
    try {
        await N.openQuick(h, 1); await N.requireNear(h.page);
        await N.newTo(h.page, 67, 20);
        await nearRange(h.page, 3);   // تعديل يدوي قبل التأكيد: إعادة الملء يجب أن تعيده إلى 1
        await confirmNear(h.page, null);
        await N.openSec(h.page, 'new');
        await N.pressConfirm(h.page, 'new');   // «مؤكَّد» يلغي تأكيد الجديد ويفتحه
        assert.equal(await N.confirmed(h.page, 'new'), false, 'شرط المثال: الجديد مفتوح للتعديل');
        await N.setField(h.page, 'quick_new_toAyah', 25);
        await N.pressConfirm(h.page, 'new');
        assert.equal(await N.confirmed(h.page, 'new'), true, 'شرط المثال: الجديد 16–25 مؤكَّد');
        const st = await N.nearState(h.page);
        assert.equal(st.confirmed, false, 'تغيير الجديد يلغي تأكيد القريب غير المحفوظ');
        assert.deepEqual([st.from, st.to], ['1', '15'], 'أُعيد الملء');
        await N.openSec(h.page, 'near');
        await confirmNear(h.page, null);
        await saveAndCheckNear(h, 1, 16, { from: [67, 1], to: [67, 15] });
    } finally { await h.close(); }
});

test('ns ف17 الناس 6، up، تسجيل جديد واحد من الفلق 1 إلى الإخلاص 4 ⇒ الفلق 1–5 (آخر سورة مكتملة قبل التي بلغها)؛ 30', () =>
    transitionCase({ ex: 17, mods: { direction: 'up', lastSurah: 114, lastAyah: 6 }, newTo: [112, 4], surahName: 'الفلق', surah: 113, last: 5, pages: null }));

// ===================== الجزء ب: تحصين الإعدادات =====================
const BACKUP = kind => `D:/المهره/backups/2026-12-13d-pre-kindmult-${kind}/firestore-full.json`;
function liveSettings(kind) {
    const file = BACKUP(kind);
    assert.ok(fs.existsSync(file), `النسخة الحية غائبة: ${file} — الاختبار يحتاجها كما هي`);
    const s = JSON.parse(fs.readFileSync(file, 'utf8'))?.collections?.programs?.general?.data?.settings;
    assert.ok(s && typeof s === 'object', `${file}: لا /collections/programs/general/data/settings`);
    // شرط المثال: الإعدادات الحية كما هي يوم العطل.
    assert.deepEqual(s.kindMult, { newMemorization: 3, review: 3 }, kind + ': kindMult الحي بلا near');
    assert.equal(s.features?.near, true, kind + ': features.near الحي');
    const { halaqas, teachers, ...rest } = s;   // حلقات الأداة ومعلّمها الوهمي t1 تبقى (انظر رأس الملف)
    return rest;
}
for (const [kind, label] of [['boys', 'بنين'], ['girls', 'بنات']]) test(`ns ف18 (${label}) إعدادات النسخة الحية كما هي (kindMult بلا near): الملك 15 down، جديد 16–20، قريب ممتاز، مراجعة، سلوك ⇒ الأقسام الأربعة تُؤكَّد بلا خطأ؛ near.mult 1 والنقاط 160؛ الجديد والمراجعة 3`, async () => {
    const live = liveSettings(kind);
    const h = await N.H.openPage(browser, { user: N.H.TEACHER_USER, width: 390, height: 844,
        seed: { teacherUser: true, list: N.list({ 1: { direction: 'down', lastSurah: 67, lastAyah: 15, history: {} } }), settingsExtra: live } });
    try {
        await h.page.locator('#teacherHome').waitFor({ state: 'attached', timeout: 8000 });
        await h.page.waitForTimeout(200);
        await N.openQuick(h, 1); await N.requireNear(h.page);
        await N.newTo(h.page, 67, 20);
        await expectNearFilled(h.page, 'الملك', 1, 15, 'ف18');
        await confirmNear(h.page, null);
        assert.deepEqual(h.errors, [], 'لا خطأ صفحة بعد تأكيد القريب (عطل 2026-12-13: معامل القريب غائب في الحي)');
        await N.openSec(h.page, 'review');
        for (const [id, v] of [['quick_review_fromSurah', 66], ['quick_review_fromAyah', 1], ['quick_review_toSurah', 66], ['quick_review_toAyah', 12]]) await N.setField(h.page, id, v);
        await N.grade(h.page, 'review', 'ممتاز'); await N.pressConfirm(h.page, 'review');
        await N.pressConfirm(h.page, 'behavior');
        const all = {};
        for (const k of ['new', 'near', 'review', 'behavior']) all[k] = await N.confirmed(h.page, k);
        assert.deepEqual(all, { new: true, near: true, review: true, behavior: true }, 'الأقسام الأربعة مؤكَّدة');
        assert.deepEqual(h.errors, [], 'لا خطأ صفحة');
        const d = await N.save(h, 1);
        assert.equal(d.entries.near?.mult, 1, 'entries.near.mult');
        assert.equal(d.entries.near?.points, N.nearPoints([67, 1], [67, 15]));
        assert.equal(tenths(d.entries.near.points), CARD_TENTHS[18]);
        const others = Object.values(d.entries).filter(e => e.kind !== 'near');
        assert.deepEqual(others.map(e => [e.kind, e.mult]).sort(), [['new', 3], ['review', 3]], 'معاملا الجديد والمراجعة من الحي');
        assert.equal(others.find(e => e.kind === 'new').points, N.entryPoints('new', [67, 16], [67, 20]));
        assert.deepEqual(h.errors, []);
    } finally { await h.close(); }
});

test('ns ف19 (سلوك قائم متوقع) kindMult.near = 2 مكتوبة في الإعدادات ⇒ تُحترم ولا تُستبدل: القريب الملك 1–15 ممتاز بمعامل 2', async () => {
    const extra = { ...N.settingsExtra(true), kindMult: { newMemorization: 3, review: 3, near: 2 } };
    const h = await N.H.openPage(browser, { user: N.H.TEACHER_USER, width: 390, height: 844,
        seed: { teacherUser: true, list: N.list({ 1: { direction: 'down', lastSurah: 67, lastAyah: 15, history: {} } }), settingsExtra: extra } });
    try {
        await h.page.locator('#teacherHome').waitFor({ state: 'attached', timeout: 8000 });
        await h.page.waitForTimeout(200);
        await N.openQuick(h, 1); await N.requireNear(h.page);
        await N.newTo(h.page, 67, 20);
        await confirmNear(h.page, null);
        const d = await N.save(h, 1);
        assert.equal(d.entries.near?.mult, 2, 'المعامل المكتوب 2');
        assert.equal(d.entries.near?.points, N.nearPoints([67, 1], [67, 15], 'excellent', 2));
        assert.equal(Object.values(d.entries).find(e => e.kind === 'new')?.mult, 3);
    } finally { await h.close(); }
});

test('ns ف20 صفحة الإعدادات: خانة «معامل القريب» #psMultNear بالقيمة الحية/الافتراضية وبتصميم أختيها؛ الحفظ يكتب الثلاثة؛ حفظ بلا تغيير لا يمحو near', async () => {
    const open = async kindMult => {
        const h = await N.H.openPage(browser, { user: N.H.ADMIN_USER, seed: { settingsExtra: { ...N.settingsExtra(true), kindMult } }, width: 1280 });
        await h.page.waitForFunction(() => window.almahraPrograms?.getCurrentProgram()?.type === 'general');
        await h.page.evaluate(() => { goHome('page-settings'); openSettingsSection('setPanelProgram'); });
        await h.page.waitForTimeout(100);
        return h;
    };
    const field = h => h.page.evaluate(() => {
        const near = document.getElementById('psMultNear'), mult = document.getElementById('psMultNew');
        return near ? { value: near.value, type: near.type, sameClass: near.className === mult?.className,
            label: (near.closest('div')?.querySelector('label')?.textContent || '').trim() } : null;
    });
    // أ: الإعدادات كالحي (بلا near) ⇒ الخانة بالافتراضي 1؛ تعديلها إلى 2 والحفظ يكتب الثلاثة.
    let h = await open({ newMemorization: 3, review: 3 });
    try {
        const f = await field(h);
        assert.ok(f, 'خانة «معامل القريب» #psMultNear غير موجودة في صفحة الإعدادات');
        assert.deepEqual(f, { value: '1', type: 'number', sameClass: true, label: 'معامل القريب' });
        await N.setField(h.page, 'psMultNear', 2);
        await h.page.evaluate(async () => { await saveProgramSettings(); });
        const saved = await h.doc('programs/general');
        assert.deepEqual(saved.settings.kindMult, { newMemorization: 3, review: 3, near: 2 }, 'الحفظ يكتب المعاملات الثلاثة');
        assert.deepEqual(h.errors, []);
    } finally { await h.close(); }
    // ب: near = 2 محفوظة ⇒ الخانة 2؛ حفظ بلا تغيير يبقيها.
    h = await open({ newMemorization: 3, review: 3, near: 2 });
    try {
        assert.equal((await field(h))?.value, '2', 'الخانة بالقيمة الحية');
        await h.page.evaluate(async () => { await saveProgramSettings(); });
        const saved = await h.doc('programs/general');
        assert.deepEqual(saved.settings.kindMult, { newMemorization: 3, review: 3, near: 2 }, 'حفظ بلا تغيير لا يمحو near');
        assert.deepEqual(h.errors, []);
    } finally { await h.close(); }
});

test('ns ف21 معامل غير صالح مفروض (near: \'x\') ⇒ لا استثناء غير ملتقط؛ سطر «تعذّر حساب النقاط — أبلغ المشرف»؛ الحفظ معطَّل؛ تأكيد قسم آخر يعمل؛ console.error مرة واحدة', async () => {
    const extra = { ...N.settingsExtra(true), kindMult: { newMemorization: 3, review: 3, near: 'x' } };
    const h = await N.H.openPage(browser, { user: N.H.TEACHER_USER, width: 390, height: 844,
        seed: { teacherUser: true, list: N.list({ 1: { direction: 'down', lastSurah: 67, lastAyah: 15, history: {} } }), settingsExtra: extra } });
    try {
        await h.page.locator('#teacherHome').waitFor({ state: 'attached', timeout: 8000 });
        await h.page.waitForTimeout(200);
        await N.openQuick(h, 1); await N.requireNear(h.page);
        await N.newTo(h.page, 67, 20);
        const consoleErrors = [];
        h.page.on('console', m => { if (m.type() === 'error') consoleErrors.push(m.text()); });
        await N.grade(h.page, 'near', 'ممتاز'); await N.pressConfirm(h.page, 'near');
        assert.deepEqual(h.errors, [], 'لا استثناء غير ملتقط بعد تأكيد القريب');
        const footerText = () => h.page.evaluate(() => (document.getElementById('generalQuickFooter')?.innerText || '').replace(/\s+/g, ' ').trim());
        assert.ok(N.norm(await footerText()).includes(N.norm(CALC_ERROR)), 'سطر الخطأ في التذييل: ' + await footerText());
        assert.equal((await N.footer(h.page)).disabled, true, 'زر الحفظ معطَّل ما دام الخطأ');
        // قسم آخر ما زال يعمل: المراجعة التحريم 1–12.
        await N.openSec(h.page, 'review');
        for (const [id, v] of [['quick_review_fromSurah', 66], ['quick_review_fromAyah', 1], ['quick_review_toSurah', 66], ['quick_review_toAyah', 12]]) await N.setField(h.page, id, v);
        await N.grade(h.page, 'review', 'ممتاز'); await N.pressConfirm(h.page, 'review');
        assert.equal(await N.confirmed(h.page, 'review'), true, 'تأكيد المراجعة يعمل');
        await N.openSec(h.page, 'new');
        assert.equal((await h.page.locator(N.sec('new') + ' .tch-acc-toggle').getAttribute('aria-expanded')), 'true', 'الأقسام قابلة للفتح');
        assert.equal((await N.footer(h.page)).disabled, true, 'الحفظ ما زال معطَّلاً');
        assert.deepEqual(h.errors, [], 'لا استثناء غير ملتقط');
        assert.equal(consoleErrors.length, 1, 'console.error مرة واحدة: ' + JSON.stringify(consoleErrors));
    } finally { await h.close(); }
});

// ===================== تراجع، اتجاه، لا انتقال، رفض =====================
test('ns ف22 يوم الانتقال ثم تراجع عن الجديد المحفوظ الذي عبر الحد ⇒ القريب يعود إلى الملك 1–25؛ وقريب محفوظ قبله يبقى كما سُجّل', async () => {
    const undo = async (h, id, gone) => {
        await N.openQuick(h, id);
        await h.page.locator('#quickTodayBox button').filter({ hasText: 'تراجع' }).first().click();
        let d;
        for (let i = 0; i < 20; i++) { await N.sleep(150); d = await N.dayOf(h, id); if (gone(d)) break; }
        return d;
    };
    // أ: حفظ الجديد العابر من الورقة، ثم إعادة الفتح، ثم التراجع.
    let h = await N.teacherPage(browser, student1({ direction: 'down', lastSurah: 67, lastAyah: 25 }));
    try {
        await N.openQuick(h, 1); await N.requireNear(h.page);
        await N.newTo(h.page, 68, 5);
        const saved = await N.save(h, 1);
        assert.equal(Object.values(saved.entries).filter(e => e.kind === 'new').length, 1, 'شرط المثال: الجديد العابر محفوظ');
        await N.openQuick(h, 1); await N.requireNear(h.page);
        await N.openSec(h.page, 'near');
        await expectNearFilled(h.page, 'الملك', 1, 30, 'ف22 بعد حفظ الجديد العابر (يوم الانتقال)');
        const d = await undo(h, 1, d => !Object.values(d?.entries || {}).some(e => e.kind === 'new'));
        assert.equal(Object.values(d?.entries || {}).some(e => e.kind === 'new'), false, 'التراجع حذف الجديد');
        await N.openQuick(h, 1); await N.requireNear(h.page);
        await N.openSec(h.page, 'near');
        await expectNearFilled(h.page, 'الملك', 1, 25, 'ف22 بعد التراجع');
    } finally { await h.close(); }
    // ب: قريب محفوظ (الملك 1–25) ثم جديد عابر محفوظ بعده؛ التراجع يحذف الجديد ويبقى القريب كما سُجّل.
    const near = N.nearEntry([67, 1], [67, 25], 'excellent', { at: 5, by: UID });
    h = await N.teacherPage(browser, student1({ direction: 'down', lastSurah: 67, lastAyah: 25,
        history: { [N.TODAY]: day({ near, e_x: newEntry([67, 26], [68, 5], { at: 10 }) }) } }));
    try {
        const d = await undo(h, 1, d => !d?.entries?.e_x);
        assert.equal(d?.entries?.e_x, undefined, 'حُذف الجديد');
        assert.deepEqual(d?.entries?.near, JSON.parse(JSON.stringify(near)), 'القريب المحفوظ قبله كما سُجّل');
        await N.openQuick(h, 1); await N.requireNear(h.page);
        await N.openSec(h.page, 'near');
        await expectNearFilled(h.page, 'الملك', 1, 25, 'ف22ب بعد التراجع');
    } finally { await h.close(); }
});

test('ns ف23 الاتجاه down (الملك ← القلم) بجديد اليوم المحفوظ الملك 26–30 ثم الورقة القلم 1–5 ⇒ الملك كاملة (لا القلم ولا الحاقة)', () =>
    transitionCase({ ex: 23, mods: { direction: 'down', lastSurah: 67, lastAyah: 25, history: { [N.TODAY]: day({ e_t: newEntry([67, 26], [67, 30]) }) } },
        newTo: [68, 5], surahName: 'الملك', surah: 67, last: 30, pages: 2 }));

test('ns ف24 (سلوك قائم) جديد اليوم يكمل السورة ولا يدخل التالية (الملك 26–30 فقط) ⇒ لا انتقال: القريب الملك 1–25', async () => {
    const h = await N.teacherPage(browser, student1({ direction: 'down', lastSurah: 67, lastAyah: 25 }));
    try {
        await N.openQuick(h, 1); await N.requireNear(h.page);
        await N.newTo(h.page, 67, 30);
        await expectNearFilled(h.page, 'الملك', 1, 25, 'ف24');
        const l = N.lines([67, 1], [67, 25]);
        await confirmNear(h.page, l > 30 ? Math.floor(l / 15) : null);
        const d = await N.save(h, 1);
        assert.deepEqual(d.entries.near?.spec, { from: [67, 1], to: [67, 25] });
        assert.equal(d.entries.near?.points, N.nearPoints([67, 1], [67, 25]));
    } finally { await h.close(); }
});

test('ns ف25 الرفض في يوم الانتقال: نهاية القريب 31 في الملك ⇒ «سورة الملك فيها 30 آية — اكتب رقماً من 1 إلى 30»؛ ولا سورة غير المقترحة', async () => {
    const h = await N.teacherPage(browser, student1({ direction: 'down', lastSurah: 67, lastAyah: 30 }));
    try {
        await N.openQuick(h, 1); await N.requireNear(h.page);
        await N.newTo(h.page, 68, 5);
        await expectNearFilled(h.page, 'الملك', 1, 30, 'ف25');
        assert.equal(await h.page.evaluate(s => document.querySelector(s).querySelectorAll('select, .sp-search').length, N.sec('near')), 0,
            'لا اختيار سورة في القريب: السورة هي المقترحة وحدها');
        await nearRange(h.page, undefined, 31); await N.grade(h.page, 'near', 'ممتاز'); await N.pressConfirm(h.page, 'near');
        const st = await N.nearState(h.page);
        assert.equal(st.confirmed, false, 'لا تأكيد');
        assert.ok(st.errors.includes(N.norm('سورة الملك فيها 30 آية — اكتب رقماً من 1 إلى 30')), 'نص الرفض كما اليوم: ' + JSON.stringify(st.errors));
        assert.equal(st.to, '31', 'لا تصحيح صامت');
        await nearRange(h.page, undefined, 30);
        await confirmNear(h.page, 2);
        const d = await N.save(h, 1);
        assert.deepEqual(d.entries.near?.spec, { from: [67, 1], to: [67, 30] }, 'القريب المحفوظ في السورة المقترحة');
    } finally { await h.close(); }
});

test('ns ف26 غياب PROGRAM_DEFS يكمل kindMult من 3/1/1 ويحفظ قيمة المخزن بلا استثناء', () => {
    const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
    const source = name => {
        const start = html.search(new RegExp(`function ${name}\\(`));
        assert.ok(start >= 0, name);
        for (let end = html.indexOf('}', start); end >= 0; end = html.indexOf('}', end + 1)) {
            const candidate = html.slice(start, end + 1);
            try { new vm.Script(`(${candidate})`); return candidate; } catch { /* تابع حتى نهاية الدالة */ }
        }
        throw Error(`دالة غير مكتملة: ${name}`);
    };
    const stored = { grades: [], absence: [], kindMult: { review: 7 } };
    const ctx = vm.createContext({ window: { almahraPrograms: {
        getCurrentProgramId: () => 'general', getSettings: () => stored
    } } });
    assert.equal(ctx.window.almahraPrograms.PROGRAM_DEFS, undefined);
    vm.runInContext(source('isGeneralProgram') + '\n' + source('getProgramSettings'), ctx);
    const read = () => JSON.parse(JSON.stringify(vm.runInContext('getProgramSettings().kindMult', ctx)));
    assert.deepEqual(read(), { newMemorization: 3, review: 7, near: 1 }, 'المخزن يغلّب الافتراضي');
    delete stored.kindMult;
    assert.deepEqual(read(), { newMemorization: 3, review: 1, near: 1 }, 'غياب المخزن يعود إلى 3/1/1');
});

test('ns ف27 موضع أول إنجاز مكتوب الملك 30، up، جديد التحريم 1–5 ⇒ القريب الملك 1–30 كاملة؛ ممتاز 330', async () => {
    const h = await N.teacherPage(browser, { mods: { 4: { direction: 'up', history: {} } } });
    try {
        await N.openQuick(h, 4); await N.requireNear(h.page);
        await N.setField(h.page, 'quick_positionSurah', 67);
        await N.setField(h.page, 'quick_positionAyah', 30);
        await N.newTo(h.page, 66, 5);
        const st = await expectNearFilled(h.page, 'الملك', 1, 30, 'ف27');
        assert.match(st.surah, /كاملة/, 'انتقال أول إنجاز بموضع مكتوب');
        await confirmNear(h.page, 2);
        const d = await N.save(h, 4);
        assert.deepEqual(d.entries.near?.spec, { from: [67, 1], to: [67, 30] });
        assert.equal(tenths(d.entries.near?.points), 330);
        assert.equal(d.entries.near?.mult, 1);
    } finally { await h.close(); }
});

test('ns ف28 موضع أول إنجاز مكتوب الملك 10، up، جديد واحد الملك 11 ← التحريم 3 ⇒ الملك كاملة', async () => {
    const h = await N.teacherPage(browser, { mods: { 4: { direction: 'up', history: {} } } });
    try {
        await N.openQuick(h, 4); await N.requireNear(h.page);
        await N.setField(h.page, 'quick_positionSurah', 67);
        await N.setField(h.page, 'quick_positionAyah', 10);
        await N.newTo(h.page, 66, 3);
        const st = await expectNearFilled(h.page, 'الملك', 1, 30, 'ف28');
        assert.match(st.surah, /كاملة/);
        await confirmNear(h.page, 2);
        const d = await N.save(h, 4);
        assert.deepEqual(d.entries.near?.spec, { from: [67, 1], to: [67, 30] });
        assert.equal(tenths(d.entries.near?.points), 330);
    } finally { await h.close(); }
});

test('ns ف29 أول تأكيد للجديد في يوم بلا انتقال لا يلغي القريب المؤكد؛ المجموع 33.5', async () => {
    const h = await N.teacherPage(browser, student1({ direction: 'down', lastSurah: 67, lastAyah: 15 }));
    try {
        await N.openQuick(h, 1); await N.requireNear(h.page);
        await N.openSec(h.page, 'near');
        await expectNearFilled(h.page, 'الملك', 1, 15, 'ف29 قبل الجديد');
        await confirmNear(h.page, null);
        await N.newTo(h.page, 67, 20);
        assert.equal(await N.confirmed(h.page, 'near'), true, 'أول تأكيد للجديد لا يغير مدى القريب');
        const footer = await N.footer(h.page);
        assert.equal(footer.disabled, false);
        assert.equal(Number(footer.total), 33.5, 'الجديد والقريب معاً');
        const d = await N.save(h, 1);
        assert.deepEqual(d.entries.near?.spec, { from: [67, 1], to: [67, 15] });
    } finally { await h.close(); }
});

test('ns ف30 نجاح حساب لاحق بعد near غير صالح يمسح سطر الخطأ ويعيد الحفظ بلا إعادة تأكيد', async () => {
    const extra = { ...N.settingsExtra(true), kindMult: { newMemorization: 3, review: 3, near: 'x' } };
    const h = await N.H.openPage(browser, { user: N.H.TEACHER_USER, width: 390, height: 844,
        seed: { teacherUser: true, list: N.list({ 1: { direction: 'down', lastSurah: 67, lastAyah: 15, history: {} } }), settingsExtra: extra } });
    try {
        await h.page.locator('#teacherHome').waitFor({ state: 'attached', timeout: 8000 });
        await h.page.waitForTimeout(200);
        await N.openQuick(h, 1); await N.requireNear(h.page);
        await N.newTo(h.page, 67, 20);
        await confirmNear(h.page, null);
        const state = () => h.page.evaluate(() => ({ error: document.querySelector('#generalQuickFooter .tch-foot-error')?.innerText || '',
            hidden: document.querySelector('#generalQuickFooter .tch-foot-error')?.hidden,
            logged: teacherAcc.calculationErrorLogged }));
        assert.match(N.norm((await state()).error), new RegExp(N.norm(CALC_ERROR)));
        assert.equal((await N.footer(h.page)).disabled, true);
        await h.page.evaluate(() => { window.almahraPrograms.getSettings().kindMult.near = 1; });
        await N.openSec(h.page, 'new');
        const recovered = await state();
        assert.equal(recovered.hidden, true, 'سطر الخطأ اختفى بعد الحساب الناجح');
        assert.equal(recovered.logged, false, 'سجل الخطأ يُصفّر');
        assert.equal((await N.footer(h.page)).disabled, false, 'الحفظ عاد بلا إعادة تأكيد');
        assert.equal(await N.confirmed(h.page, 'near'), true);
    } finally { await h.close(); }
});

test('ns ف31 الملك كاملة يوم انتقال: عنوان ورقة الطول يقول صفحتين', async () => {
    const h = await N.teacherPage(browser, student1({ direction: 'up', lastSurah: 67, lastAyah: 30 }));
    try {
        await N.openQuick(h, 1); await N.requireNear(h.page);
        await N.newTo(h.page, 66, 5);
        await expectNearFilled(h.page, 'الملك', 1, 30, 'ف31');
        await N.grade(h.page, 'near', 'ممتاز');
        await N.pressConfirm(h.page, 'near');
        const sheets = await N.sheets(h.page);
        assert.equal(sheets.length, 1, 'ورقة سؤال الطول');
        const title = N.norm(sheets[0].text);
        assert.ok(title.startsWith(N.norm('القريب أكثر من صفحتين. هل سمّعته كله؟')), title);
        assert.ok(!title.includes('2 صفحات'), title);
    } finally { await h.close(); }
});

test('ns ف32 الكهف كاملة يوم انتقال: عنوان ورقة الطول يقول N صفحة حين N لا يقل عن 11', async () => {
    const h = await N.teacherPage(browser, student1({ direction: 'up', lastSurah: 18, lastAyah: 99,
        history: { [PAST]: day({ e_k: newEntry([18, 100], [18, 110]) }) } }));
    try {
        await N.openQuick(h, 1); await N.requireNear(h.page);
        await N.newTo(h.page, 17, 5);
        await expectNearFilled(h.page, 'الكهف', 1, 110, 'ف32');
        const pages = Math.floor(N.lines([18, 1], [18, 110]) / 15);
        assert.ok(pages >= 11, 'عدد الصفحات في ف32');
        await N.grade(h.page, 'near', 'ممتاز');
        await N.pressConfirm(h.page, 'near');
        const sheets = await N.sheets(h.page);
        assert.equal(sheets.length, 1, 'ورقة سؤال الطول');
        const title = N.norm(sheets[0].text);
        assert.ok(title.startsWith(N.norm(`القريب أكثر من ${pages} صفحة. هل سمّعته كله؟`)), title);
        assert.ok(!title.includes('صفحات'), title);
    } finally { await h.close(); }
});

test('ns ف33 ورقة الملك كاملة: السؤال داخل span.nowrap ونص العنوان لم يتغير', async () => {
    const h = await N.teacherPage(browser, student1({ direction: 'up', lastSurah: 67, lastAyah: 30 }));
    try {
        await N.openQuick(h, 1); await N.requireNear(h.page);
        await N.newTo(h.page, 66, 5);
        await expectNearFilled(h.page, 'الملك', 1, 30, 'ف33');
        await N.grade(h.page, 'near', 'ممتاز');
        await N.pressConfirm(h.page, 'near');
        const title = h.page.locator('#teacherNearLongSheet h2');
        assert.equal(await title.textContent(), 'القريب أكثر من صفحتين. هل سمّعته كله؟');
        const span = title.locator('span.nowrap');
        assert.equal(await span.count(), 1, 'السؤال محاط بعنصر واحد');
        assert.equal(await span.textContent(), 'هل سمّعته كله؟');
        assert.equal(await span.evaluate(el => getComputedStyle(el).whiteSpace), 'nowrap');
    } finally { await h.close(); }
});

// ===================== تدقيق البصمة: الفئة 39 nearSurah على نسق near/38 =====================
const root = path.resolve(__dirname, '..');
const BASE = '086a349';
const sha = text => crypto.createHash('sha256').update(text).digest('hex');
const current = file => require('./helpers/supervisor-edit-audit.cjs').beforeSupervisorEdit(fs.readFileSync(path.join(root, file), 'utf8'), file).replaceAll('\r\n', '\n');
const git = (...args) => cp.execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 1 << 26 }).trim();
const existsAtBase = file => cp.spawnSync('git', ['cat-file', '-e', `${BASE}:${file}`], { cwd: root }).status === 0;
const filesSince = () => [...new Set([...git('diff', '--name-only', BASE).split(/\r?\n/),
    ...git('ls-files', '--others', '--exclude-standard').split(/\r?\n/)])].filter(Boolean).sort();
// عكس القطع بالشكل نفسه الذي يستعمله tests/helpers/near-audit.cjs للفئة 38 (newLine/before/after).
function reverseRow(text, row, file) {
    const lines = text.split('\n');
    for (const hk of [...row.hunks].reverse()) {
        assert.deepEqual(lines.slice(hk.newLine - 1, hk.newLine - 1 + hk.after.length), hk.after, file + ': category 39 exact hunk');
        lines.splice(hk.newLine - 1, hk.after.length, ...hk.before);
    }
    return lines.join('\n');
}

test('ns تدقيق البصمة: الفئة 39 nearSurah — كل قطعة معدّلة منذ 086a349 مسجّلة وتُعكس ببصمتها، والمضاف مسجّل، والمحظورات لم تُمس', () => {
    const audit = JSON.parse(fs.readFileSync(path.join(root, 'tests/rules/design-expectation-audit.json'), 'utf8'));
    assert.ok(audit.categories?.['39'], 'الفئة 39 غير مسجّلة في categories');
    const row = audit.nearSurah;
    assert.ok(row, 'الوصف nearSurah غائب من design-expectation-audit.json');
    assert.equal(row.category, 39);
    assert.equal(row.baseline, BASE);
    assert.equal(row.reason, audit.categories['39']);
    assert.deepEqual(row.reverseChain.slice(0, 2), ['nearSurah', 'near']);
    const all = filesSince();
    const changed = all.filter(file => file !== 'tests/rules/design-expectation-audit.json' && existsAtBase(file)
        && (!audit.supervisorEdit.changes.some(r => r.file === file) || row.changes.some(r => r.file === file)) && (!audit.teacherFollowup.changes.some(r => r.file === file) || row.changes.some(r => r.file === file)));
    assert.deepEqual(row.changes.map(r => r.file).sort(), changed);
    assert.ok(row.changes.some(r => r.file === 'index.html'), 'index.html');
    for (const r of row.changes) {
        const original = cp.execFileSync('git', ['show', `${BASE}:${r.file}`], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 26 }).replaceAll('\r\n', '\n');
        assert.equal(r.beforeSha256, sha(original), r.file + ' base');
        assert.equal(r.sha256, sha(current(r.file)), r.file + ' current');
        assert.equal(reverseRow(current(r.file), r, r.file), original, r.file + ' reverse');
    }
    const added = all.filter(file => !existsAtBase(file) && !audit.supervisorEdit.addedFiles.some(r => r.file === file) && !audit.teacherFollowup.addedFiles.some(r => r.file === file));
    assert.deepEqual(row.addedFiles.map(r => r.file).sort(), added);
    assert.ok(added.includes('tests/near-surah-local.test.cjs'));
    for (const r of row.addedFiles) assert.equal(r.sha256, sha(current(r.file)), r.file);
    for (const file of ['firestore.rules', 'auth.js', 'data-store.js', 'tv-reveal.js', 'tv-reveal.css', 'tv.html', 'general-points.js', 'quran'])
        assert.equal(git('diff', '--name-only', BASE, '--', file), '', file + ' (يبقى بلا تغيير بنص البطاقة)');
});
