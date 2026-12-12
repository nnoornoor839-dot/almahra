// «القريب» — الإدخال والحفظ والمسودة والتراجع والقراءة (بطاقة D:/المهره/notes/features/near-review/build-card.md؛ القرارات 3 و7 و14 و15، ق-ب، ق-ج، المرحلة 0).
// اختبار أحمر قبل البناء — 2026-12-11. ما وُسم «(يبقى)» أخضر قبل البناء وبعده؛ الباقي أحمر حتى يُبنى القريب.
// الطريقة: index.html الحقيقية في Chrome بلا واجهة فوق tests/helpers/teacher-ui-harness.cjs (فايربيس وهمي)، عبر tests/helpers/near-harness.cjs، بعرض 390.
// الطالب 1: آخر محفوظ الملك 15 (صعوداً)؛ الطالب 5: النبأ 20. كل رقم نقاط من QuranMeasure وgeneralEntryPoints الحقيقيين.
'use strict';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const N = require('./helpers/near-harness.cjs');

let browser;
before(async () => { browser = await N.launch(); });
after(async () => { await browser?.close(); });

const REJECT_MULK = 'يجب أن ينتهي القريب عند الملك 15 أو قبلها';   // قرار المالك 15 (2026-12-11) حرفياً
const REJECT_NABA = 'يجب أن ينتهي القريب عند النبأ 20 أو قبلها';   // الصيغة نفسها: اسم السورة ورقم الآية من آخر محفوظ الطالبة
const cardText = (page, id) => page.evaluate(id => (document.querySelector(`.teacher-card[data-id="${id}"]`)?.innerText || '').replace(/\s+/g, ' ').trim(), id);
async function nearRange(page, from, to) {
    if (from !== undefined) await N.setField(page, 'quick_near_fromAyah', from);
    if (to !== undefined) await N.setField(page, 'quick_near_toAyah', to);
}

test('ق3 «يُعاد» في القريب: الملك 1–15 يُحفظ بصفر، ولا يمنع الجديد (الملك 16–30 ممتاز = 51)؛ وق-ب: الجديد وحده يقدّم آخر محفوظ', async () => {
    const h = await N.teacherPage(browser);
    try {
        await N.openQuick(h, 1); await N.requireNear(h.page);
        await N.newTo(h.page, 67, 30);
        await N.openSec(h.page, 'near');
        const st = await N.nearState(h.page);
        assert.deepEqual([st.from, st.to], ['1', '15'], 'القريب مملوء من 1 إلى ما قبل الجديد');
        await N.grade(h.page, 'near', 'يُعاد'); await N.pressConfirm(h.page, 'near');
        assert.equal(await N.confirmed(h.page, 'near'), true, '«يُعاد» يُقبل تأكيده');
        assert.equal(await N.confirmed(h.page, 'new'), true, 'الجديد باقٍ مؤكَّداً');
        const day = await N.save(h, 1);
        const near = N.nearEntries(day);
        assert.equal(near.length, 1); assert.equal(near[0][0], 'near', 'المفتاح الثابت entries.near');
        assert.deepEqual({ grade: near[0][1].grade, points: near[0][1].points, spec: near[0][1].spec }, { grade: 'repeat', points: 0, spec: { from: [67, 1], to: [67, 15] } });
        const added = Object.values(day.entries).filter(e => e.kind === 'new');
        assert.equal(added.length, 1); assert.equal(added[0].points, N.entryPoints('new', [67, 16], [67, 30])); assert.equal(added[0].points, 51);
        await h.page.waitForTimeout(200);
        assert.match(await cardText(h.page, 1), /آخر محفوظ: الملك 30/, 'الجديد يقدّم آخر محفوظ');
        assert.deepEqual(h.errors, []);
    } finally { await h.close(); }
});

test('ق7 + ق15 القريب لا يتعدى الجديد: «إلى 16» يُرفض بالنص الحرفي بلا تصحيح صامت، و«8–15» (8.2 سطراً) يُقبل ويُحفظ بنقاطه', async () => {
    const h = await N.teacherPage(browser);
    try {
        await N.openQuick(h, 1); await N.requireNear(h.page);
        await N.newTo(h.page, 67, 30);
        await N.openSec(h.page, 'near');
        await nearRange(h.page, undefined, 16); await N.grade(h.page, 'near', 'ممتاز'); await N.pressConfirm(h.page, 'near');
        let st = await N.nearState(h.page);
        assert.equal(st.confirmed, false, 'لا تأكيد لمدى يتعدى الجديد');
        assert.ok(st.errors.includes(N.norm(REJECT_MULK)), 'نص الرفض الحرفي (القرار 15): ' + JSON.stringify(st.errors));
        assert.equal(st.to, '16', 'لا تصحيح صامت');
        await nearRange(h.page, 8, 15); await N.pressConfirm(h.page, 'near');
        st = await N.nearState(h.page);
        assert.equal(st.confirmed, true, '8–15 يُقبل');
        const day = await N.save(h, 1);
        const [[, e]] = N.nearEntries(day);
        assert.deepEqual(e.spec, { from: [67, 8], to: [67, 15] });
        assert.equal(N.round1(N.lines([67, 8], [67, 15])), 8.2);
        assert.equal(e.points, N.nearPoints([67, 8], [67, 15])); assert.equal(e.mult, 1);
    } finally { await h.close(); }
});

test('ق15 بلا جديد اليوم: «إلى 21» للنبأ (آخر محفوظ النبأ 20) يُرفض بالنص «يجب أن ينتهي القريب عند النبأ 20 أو قبلها»', async () => {
    const h = await N.teacherPage(browser);
    try {
        await N.openQuick(h, 5); await N.requireNear(h.page);
        await N.openSec(h.page, 'near');
        await nearRange(h.page, undefined, 21); await N.grade(h.page, 'near', 'ممتاز'); await N.pressConfirm(h.page, 'near');
        const st = await N.nearState(h.page);
        assert.equal(st.confirmed, false);
        assert.ok(st.errors.includes(N.norm(REJECT_NABA)), JSON.stringify(st.errors));
    } finally { await h.close(); }
});

test('ق14 + ق-ب القريب وحده (النبأ 1–20 ممتاز، 8.375 سطراً): «حفظ» نشط، لا ورقة «لم تُدخل…»، يُحفظ 8.4 نقطة، وآخر محفوظ لا يتحرك', async () => {
    const h = await N.teacherPage(browser);
    try {
        await N.openQuick(h, 5); await N.requireNear(h.page);
        await N.openSec(h.page, 'near');
        const st = await N.nearState(h.page);
        assert.deepEqual([st.from, st.to], ['1', '20'], 'بلا جديد: من أول السورة إلى آخر محفوظ (القرار 4)');
        await N.grade(h.page, 'near', 'ممتاز'); await N.pressConfirm(h.page, 'near');
        assert.equal((await N.footer(h.page)).disabled, false, '«حفظ» نشط بالقريب وحده');
        const day = await N.save(h, 5, { onlySheet: 'forbid' });
        assert.deepEqual(Object.keys(day.entries), ['near'], 'تسجيل اليوم: القريب وحده');
        assert.equal(day.entries.near.points, N.nearPoints([78, 1], [78, 20])); assert.equal(day.entries.near.points, 8.4);
        assert.deepEqual(day.entries.near.spec, { from: [78, 1], to: [78, 20] });
        const doc = await h.doc(N.S(5));
        assert.deepEqual([doc.lastSurah, doc.lastAyah], [78, 20], 'الموضع الأصلي بلا تغيير');
        await h.page.waitForTimeout(200);
        assert.match(await cardText(h.page, 5), /آخر محفوظ: النبأ 20/, 'القريب لا يحرّك آخر محفوظ');
    } finally { await h.close(); }
});

test('ق-ج قريب واحد لليوم: الحفظ الثاني يستبدل entries.near ولا يضاعف النقاط', async () => {
    const h = await N.teacherPage(browser);
    try {
        await N.openQuick(h, 5); await N.requireNear(h.page);
        await N.openSec(h.page, 'near'); await N.grade(h.page, 'near', 'ممتاز'); await N.pressConfirm(h.page, 'near');
        await N.save(h, 5, { onlySheet: 'forbid' });
        await N.openQuick(h, 5); await N.requireNear(h.page);
        await N.openSec(h.page, 'near');
        await nearRange(h.page, 5, 20); await N.grade(h.page, 'near', 'جيد'); await N.pressConfirm(h.page, 'near');
        assert.equal(await N.confirmed(h.page, 'near'), true);
        const day = await N.save(h, 5, { onlySheet: 'forbid' });
        const near = N.nearEntries(day);
        assert.equal(near.length, 1, 'قريب واحد لليوم');
        assert.deepEqual({ key: near[0][0], spec: near[0][1].spec, grade: near[0][1].grade }, { key: 'near', spec: { from: [78, 5], to: [78, 20] }, grade: 'good' });
        const sum = Object.values(day.entries).reduce((s, e) => s + (Number(e.points) || 0), 0);
        assert.equal(N.round1(sum), N.nearPoints([78, 5], [78, 20], 'good'), 'نقاط اليوم = القريب الأخير وحده');
    } finally { await h.close(); }
});

test('قرار 17: تراجع واحد بعد حفظ جديد وقريب يحذف القريب ويبقي الجديد', async () => {
    const h = await N.teacherPage(browser);
    try {
        await N.openQuick(h, 1);
        await N.newTo(h.page, 67, 30);
        await N.openSec(h.page, 'near');
        await N.grade(h.page, 'near', 'ممتاز');
        await N.pressConfirm(h.page, 'near');
        const saved = await N.save(h, 1);
        assert.ok(saved.entries.near && Object.values(saved.entries).some(e => e.kind === 'new'));
        await N.openQuick(h, 1);
        await h.page.locator('#quickTodayBox button').filter({ hasText: 'تراجع' }).first().click();
        let day;
        for (let i = 0; i < 20; i++) {
            await N.sleep(150); day = await N.dayOf(h, 1);
            if (!day?.entries?.near) break;
        }
        assert.equal(day?.entries?.near, undefined, 'حُذف القريب');
        assert.equal(Object.values(day.entries).filter(e => e.kind === 'new').length, 1, 'بقي الجديد');
    } finally { await h.close(); }
});

test('المسودة المحلية: قريب مؤكَّد وحده (النبأ 1–20) يبقى بعد «رجوع»، وتُسترجع حاله عند الفتح', async () => {
    const h = await N.teacherPage(browser);
    try {
        await N.openQuick(h, 5); await N.requireNear(h.page);
        await N.openSec(h.page, 'near'); await N.grade(h.page, 'near', 'ممتاز'); await N.pressConfirm(h.page, 'near');
        await h.page.locator('#generalQuickSection button[aria-label="رجوع"]').click();
        await h.page.waitForTimeout(200);
        const draft = await h.page.evaluate(() => JSON.parse(localStorage.getItem('almahra_teacher_draft_v1') || 'null'));
        const mine = draft && Object.values(draft.students || {})[0];
        assert.ok(mine?.confirmed?.near === true && mine.near, 'المسودة تحمل القريب المؤكَّد: ' + JSON.stringify(draft));
        assert.match(await cardText(h.page, 5), /مسودة/);
        await N.openQuick(h, 5);
        const st = await N.nearState(h.page);
        assert.equal(st.confirmed, true, 'القريب مؤكَّد من المسودة');
        assert.deepEqual([st.from, st.to], ['1', '20']);
        await N.openSec(h.page, 'near');
        assert.deepEqual((await N.nearState(h.page)).gradePressed, ['ممتاز']);
    } finally { await h.close(); }
});

// ===================== المرحلة 0: قراءة تسجيل near قائم (المفتاح مطفأ أو غائب) =====================
const savedNear = () => ({ [N.TODAY]: { attended: true, hijri: 'وهمي', entries: { near: N.nearEntry([67, 1], [67, 15]) } } });
for (const near of [undefined, false]) test(`م0 قراءة قريب محفوظ والمفتاح ${near === undefined ? 'غائب' : 'مطفأ'}: البطاقة «سُجّل»، «سُجّل اليوم: قريب الملك 1–15 (ممتاز)»، والتراجع يحذفه`, async () => {
    const h = await N.teacherPage(browser, { near, mods: { 1: { history: savedNear() } } });
    try {
        const card = await h.page.evaluate(() => ({ recorded: document.querySelector('.teacher-card[data-id="1"]')?.classList.contains('recorded'),
            text: (document.querySelector('.teacher-card[data-id="1"]')?.innerText || '').replace(/\s+/g, ' ') }));
        assert.equal(card.recorded, true, 'يومه مسجَّل (teacherDisplayState)');
        assert.match(card.text, /قريب الملك 1–15/, 'سطر القريب في البطاقة (teacherCardLines)');
        await N.openQuick(h, 1);
        assert.equal(await N.hasNear(h.page), false, 'المفتاح غير مشغَّل: لا قسم إدخال للقريب');
        const box = N.norm(await h.page.locator('#quickTodayBox').innerText().catch(() => ''));
        assert.match(box, /سجل اليوم: قريب الملك 1–15 \(ممتاز\)/, 'teacherSavedEntryLabel: ' + box);
        await h.page.locator('#quickTodayBox button').filter({ hasText: 'تراجع' }).first().click();
        let day;
        for (let i = 0; i < 20; i++) { await N.sleep(150); day = await N.dayOf(h, 1); if (!day?.entries?.near) break; }
        assert.ok(!day?.entries?.near, 'التراجع حذف entries.near');
    } finally { await h.close(); }
});

test('ي3 (يبقى) قفل السلوك (الدفعة 12) لا يفتحه القريب: سلوك مسجَّل اليوم + قريب محفوظ ⇒ «السلوك مسجَّل اليوم» و«استوفى المعايير» معطّل', async () => {
    const day = savedNear(); day[N.TODAY].criteria = { early: 5 }; day[N.TODAY].criteriaPoints = 5;
    for (const near of [true, undefined]) {
        const h = await N.teacherPage(browser, { near, mods: { 1: { history: day } } });
        try {
            await N.openQuick(h, 1);
            const st = await h.page.evaluate(() => ({ line: !!document.querySelector('#generalQuickSection [data-sec="behavior"] .tch-behavior-locked'),
                all: document.getElementById('quickDisciplineAll')?.disabled }));
            assert.deepEqual(st, { line: true, all: true }, 'features.near = ' + near);
        } finally { await h.close(); }
    }
});
