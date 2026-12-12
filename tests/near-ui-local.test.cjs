// «القريب» — واجهة نافذة الإنجاز للمعلم (بطاقة D:/المهره/notes/features/near-review/build-card.md؛ القرارات 1 و4 و5 و6 و8 و11 و12 و13،
// ع1 وع2 وع5، ق-و وق-ز، وتصحيحا الجولة 1 ت4 وت5، وشرط الظهور features.near === true). اختبار أحمر قبل البناء — 2026-12-11.
// النصوص والمحدّدات من النموذج المعتمد near-mockup.src.html، عدا ما نسخته قرارات المالك الأحدث (القرار 12: «القريب أكثر من N صفحات. هل سمّعته كله؟»).
// الطريقة: index.html الحقيقية في Chrome بلا واجهة (tests/helpers/near-harness.cjs)، بعرض 390. الأرقام من QuranMeasure وgeneralEntryPoints الحقيقيين.
'use strict';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const N = require('./helpers/near-harness.cjs');

let browser;
before(async () => { browser = await N.launch(); });
after(async () => { await browser?.close(); });

const total = (...points) => N.fmt(N.round1(points.reduce((a, b) => a + b, 0)));
async function nearRange(page, from, to) {
    if (from !== undefined) await N.setField(page, 'quick_near_fromAyah', from);
    if (to !== undefined) await N.setField(page, 'quick_near_toAyah', to);
}
const order = page => page.evaluate(() => [...document.querySelectorAll('#generalQuickPanels > [data-sec]')].map(e => e.dataset.sec));
async function position(page, surah, ayah) {
    await N.setField(page, 'quick_positionSurah', surah, ['change']);
    await N.setField(page, 'quick_positionAyah', ayah);
}

test('ق1 الاسم والترتيب: الجديد، القريب، المراجعة، السلوك؛ وبعد تأكيد جديد الملك 16–30 يُفتح القريب مملوءاً «سورة الملك» 1–15', async () => {
    const h = await N.teacherPage(browser);
    try {
        await N.openQuick(h, 1);
        assert.deepEqual(await order(h.page), ['new', 'near', 'review', 'behavior']);
        await N.requireNear(h.page);
        await N.newTo(h.page, 67, 30);
        const st = await N.nearState(h.page);
        assert.equal(st.title, 'القريب');
        assert.equal(st.expanded, true, 'القريب يُفتح بعد تأكيد الجديد');
        assert.equal(st.surah, 'سورة الملك');
        assert.deepEqual([st.from, st.to], ['1', '15']);
        assert.equal(N.round1(N.lines([67, 1], [67, 15])), 16);
    } finally { await h.close(); }
});

test('ق4 بلا جديد اليوم (آخر محفوظ النبأ 20): القريب مقترح النبأ 1–20، وتأكيده ممتازاً يجعل الذيل 8.4 (8.375 سطراً)', async () => {
    const h = await N.teacherPage(browser);
    try {
        await N.openQuick(h, 5); await N.requireNear(h.page);
        await N.openSec(h.page, 'near');
        const st = await N.nearState(h.page);
        assert.deepEqual([st.surah, st.from, st.to], ['سورة النبأ', '1', '20']);
        await N.grade(h.page, 'near', 'ممتاز'); await N.pressConfirm(h.page, 'near');
        assert.equal(await N.confirmed(h.page, 'near'), true);
        assert.equal((await N.footer(h.page)).total, total(N.nearPoints([78, 1], [78, 20])));
        assert.equal(total(N.nearPoints([78, 1], [78, 20])), '8.4');
    } finally { await h.close(); }
});

test('ق5 الحالة اليومية: بعد الجديد، «ممتاز» ثم «تأكيد» = ضغطتان بلا كتابة (الملك 1–15، الذيل 51 + 16)؛ وتعديل «من» إلى 8 يعطي 8.2', async () => {
    const h = await N.teacherPage(browser);
    try {
        await N.openQuick(h, 1); await N.requireNear(h.page);
        await N.newTo(h.page, 67, 30);
        const clicks = await h.page.evaluate(() => { window.__clicks = 0; document.addEventListener('click', () => window.__clicks++, true); return 0; });
        await N.grade(h.page, 'near', 'ممتاز'); await N.pressConfirm(h.page, 'near');
        assert.equal(await h.page.evaluate(() => window.__clicks), clicks + 2, 'ضغطتان');
        const st = await N.nearState(h.page);
        assert.equal(st.confirmed, true);
        assert.match(st.summary, /الملك 1–15 · ممتاز/);
        assert.equal((await N.footer(h.page)).total, total(N.entryPoints('new', [67, 16], [67, 30]), N.nearPoints([67, 1], [67, 15])));
        await N.pressConfirm(h.page, 'near');   // «مؤكَّد» يلغي التأكيد ويفتح القسم (كبقية الأقسام)
        await nearRange(h.page, 8); await N.pressConfirm(h.page, 'near');
        assert.match((await N.nearState(h.page)).summary, /الملك 8–15 · ممتاز/);
        assert.equal((await N.footer(h.page)).total, total(N.entryPoints('new', [67, 16], [67, 30]), N.nearPoints([67, 8], [67, 15])));
    } finally { await h.close(); }
});

test('ق6 + ق12 قريب طويل (البقرة 1–50 = 84.625 سطراً > 30): «القريب أكثر من 5 صفحات. هل سمّعته كله؟» بعدد صحيح؛ «أعدّل المدى» يعيد إلى المدى، و«نعم» يؤكد (84.6)', async () => {
    const h = await N.teacherPage(browser, { mods: { 1: { lastSurah: 2, lastAyah: 50 } } });
    try {
        await N.openQuick(h, 1); await N.requireNear(h.page);
        await N.newTo(h.page, 2, 57);
        await N.openSec(h.page, 'near');
        assert.deepEqual([(await N.nearState(h.page)).from, (await N.nearState(h.page)).to], ['1', '50']);
        await N.grade(h.page, 'near', 'ممتاز'); await N.pressConfirm(h.page, 'near');
        const l = N.lines([2, 1], [2, 50]), pages = Math.floor(l / 15);
        assert.equal(pages, 5);
        const title = `القريب أكثر من ${pages} صفحات. هل سمّعته كله؟`;
        let sh = await N.sheets(h.page);
        assert.equal(sh.length, 1, 'ورقة سؤال الطول');
        assert.ok(sh[0].text.startsWith(title), 'النص الحرفي (القرار 12): ' + sh[0].text);
        assert.doesNotMatch(sh[0].text, /5[.,٫]6/, 'لا كسر');
        assert.deepEqual(sh[0].buttons, ['نعم', 'أعدّل المدى']);
        assert.equal(await N.confirmed(h.page, 'near'), false, 'لا تأكيد قبل الجواب');
        await N.H.sheetButton(h.page, 'أعدّل المدى');
        assert.deepEqual(await N.sheets(h.page), []);
        let st = await N.nearState(h.page);
        assert.deepEqual([st.confirmed, st.expanded], [false, true], '«أعدّل المدى» يعيد إلى المدى');
        await N.pressConfirm(h.page, 'near');
        await N.H.sheetButton(h.page, 'نعم');
        assert.equal(await N.confirmed(h.page, 'near'), true);
        assert.equal(N.nearPoints([2, 1], [2, 50]), 84.6);
        assert.equal((await N.footer(h.page)).total, total(N.entryPoints('new', [2, 51], [2, 57]), N.nearPoints([2, 1], [2, 50])));
    } finally { await h.close(); }
});

test('ت5 (الجولة 1) قريب البقرة 1–10 (12.667 سطراً) مؤكَّد ثم عُدّل إلى 1–50: يُلغى التأكيد ويعود سؤال الطول', async () => {
    const h = await N.teacherPage(browser, { mods: { 1: { lastSurah: 2, lastAyah: 50 } } });
    try {
        await N.openQuick(h, 1); await N.requireNear(h.page);
        await N.newTo(h.page, 2, 57);
        await N.openSec(h.page, 'near');
        await nearRange(h.page, 1, 10); await N.grade(h.page, 'near', 'ممتاز'); await N.pressConfirm(h.page, 'near');
        assert.ok(N.lines([2, 1], [2, 10]) <= 30);
        assert.equal(await N.confirmed(h.page, 'near'), true, 'شرط المثال: 1–10 مؤكَّد بلا سؤال');
        await N.openSec(h.page, 'near');
        await nearRange(h.page, undefined, 50);
        assert.equal(await N.confirmed(h.page, 'near'), false, 'تعديل المدى إلى طول > 30 يلغي التأكيد');
        await N.pressConfirm(h.page, 'near');
        assert.match((await N.sheets(h.page))[0]?.text || '', /القريب أكثر من 5 صفحات/);
    } finally { await h.close(); }
});

test('ت4 (الجولة 1) تصحيح «إلى 16» إلى 15 يزيل الخطأ الأحمر فوراً بلا ضغطة تأكيد ثانية', async () => {
    const h = await N.teacherPage(browser);
    try {
        await N.openQuick(h, 1); await N.requireNear(h.page);
        await N.newTo(h.page, 67, 30);
        await N.openSec(h.page, 'near');
        await nearRange(h.page, undefined, 16); await N.grade(h.page, 'near', 'ممتاز'); await N.pressConfirm(h.page, 'near');
        assert.ok((await N.nearState(h.page)).errors.length > 0, 'شرط المثال: سطر رفض');
        await nearRange(h.page, undefined, 15);
        const st = await N.nearState(h.page);
        assert.deepEqual(st.errors, [], 'زال الخطأ فوراً');
        assert.equal(await h.page.locator('#quick_near_toAyah.tch-invalid').count(), 0, 'زال الإطار الأحمر');
    } finally { await h.close(); }
});

test('ق8 القريب المتروك (بلا تقدير) مع جديد ومراجعة: لا تنبيه عنه في الذيل ولا سجل قريب عند الحفظ', async () => {
    const h = await N.teacherPage(browser);
    try {
        await N.openQuick(h, 1); await N.requireNear(h.page);
        await N.newTo(h.page, 67, 30);
        await N.openSec(h.page, 'review');
        for (const [id, v] of [['quick_review_fromSurah', 67], ['quick_review_fromAyah', 1], ['quick_review_toSurah', 67], ['quick_review_toAyah', 15]]) await N.setField(h.page, id, v);
        await N.grade(h.page, 'review', 'جيد جداً'); await N.pressConfirm(h.page, 'review');
        assert.equal(await N.confirmed(h.page, 'review'), true, 'ق-د: المراجعة مما قبل الجديد مقبولة');
        const f = await N.footer(h.page);
        assert.doesNotMatch(f.hint, /القريب/, 'لا تنبيه على ترك القريب (القرار 13)');
        const day = await N.save(h, 1, { onlySheet: 'forbid' });
        assert.deepEqual(N.nearEntries(day), [], 'لا سجل قريب');
        assert.deepEqual(Object.values(day.entries).map(e => e.kind).sort(), ['new', 'review']);
    } finally { await h.close(); }
});

test('ق13 الجديد وحده ⇒ ورقة «لم تُدخل مراجعة» كما اليوم؛ القريب وحده ⇒ لا ورقة؛ ولا ذكر للقريب في الورقة', async () => {
    const h = await N.teacherPage(browser);
    try {
        await N.openQuick(h, 1); await N.requireNear(h.page);
        await N.newTo(h.page, 67, 30);
        await h.page.locator('#generalQuickSaveBtn').click(); await h.page.waitForTimeout(150);
        const sh = await N.sheets(h.page);
        assert.equal(sh.length, 1);
        assert.equal(N.norm(sh[0].text).startsWith(N.norm('لم تُدخل مراجعة لِأحمد')), true, sh[0].text);
        assert.deepEqual(sh[0].buttons, ['أدخل المراجعة', 'احفظ الجديد فقط']);
        assert.doesNotMatch(sh[0].text, /القريب/);
    } finally { await h.close(); }
    const h2 = await N.teacherPage(browser);
    try {
        await N.openQuick(h2, 5); await N.requireNear(h2.page);
        await N.openSec(h2.page, 'near'); await N.grade(h2.page, 'near', 'ممتاز'); await N.pressConfirm(h2.page, 'near');
        const day = await N.save(h2, 5, { onlySheet: 'forbid' });
        assert.deepEqual(Object.keys(day.entries), ['near']);
    } finally { await h2.close(); }
});

test('ق11 تغيّر الجديد بعد تأكيد القريب (حد القريب صار الملك 12): يُلغى التأكيد ويُعاد الملء 1–12 (13 سطراً) ولو كان «من» معدَّلاً باليد', async () => {
    const h = await N.teacherPage(browser);
    try {
        await N.openQuick(h, 4); await N.requireNear(h.page);
        await position(h.page, 67, 15);
        await N.newTo(h.page, 67, 30);
        await N.openSec(h.page, 'near');
        assert.deepEqual([(await N.nearState(h.page)).from, (await N.nearState(h.page)).to], ['1', '15']);
        await nearRange(h.page, 3); await N.grade(h.page, 'near', 'ممتاز'); await N.pressConfirm(h.page, 'near');
        assert.equal(await N.confirmed(h.page, 'near'), true, 'شرط المثال: القريب 3–15 مؤكَّد');
        await N.openSec(h.page, 'new');
        await N.setField(h.page, 'quick_positionAyah', 12);   // بداية الجديد صارت الملك 13
        const st = await N.nearState(h.page);
        assert.equal(st.confirmed, false, 'أُلغي تأكيد القريب');
        assert.deepEqual([st.from, st.to], ['1', '12'], 'أُعيد الملء حتى مع التعديل اليدوي');
        assert.equal(N.round1(N.lines([67, 1], [67, 12])), 13);
    } finally { await h.close(); }
});

test('ع1 (معدَّل بقرار ج1) القريب يمتلئ والجديد غير مفتوح (بلا آخر محفوظ، الجديد مطويّ، ثم «أول إنجاز» الملك 10) ⇒ يُفتح تلقائياً مملوءاً 1–10', async () => {
    const h = await N.teacherPage(browser);
    try {
        await N.openQuick(h, 4); await N.requireNear(h.page);
        await N.openSec(h.page, 'new');
        await h.page.locator('#generalQuickSection [data-sec="new"] .tch-acc-toggle').click();   // طيّ الجديد: لا قسم مفتوح
        await h.page.waitForTimeout(40);
        assert.equal(await h.page.evaluate(() => teacherAcc.open), null, 'شرط المثال: الجديد غير مفتوح');
        const before = await N.nearState(h.page);
        assert.equal(before.expanded, false, 'شرط المثال: القريب مطويّ قبل تحديد الموضع');
        await position(h.page, 67, 10);
        const st = await N.nearState(h.page);
        assert.deepEqual([st.from, st.to], ['1', '10'], 'امتلأ من الموضع');
        assert.equal(st.expanded, true, 'يُفتح تلقائياً حين يمتلئ');
    } finally { await h.close(); }
});

test('إصلاح 1 (معدَّل بقرار ج1): كتابة آخر آية 10 حرفياً تبقي التركيز والجديد ظاهرين؛ وبعد blur يبقى الجديد مفتوحاً والقريب ممتلئ 1–10 مطويّ', async () => {
    const h = await N.teacherPage(browser);
    try {
        await N.openQuick(h, 4); await N.requireNear(h.page);
        await N.setField(h.page, 'quick_positionSurah', 67, ['change']);
        const field = h.page.locator('#quick_positionAyah');
        await field.focus();
        await field.press('ControlOrMeta+A');
        await h.page.keyboard.type('10');
        const typing = await h.page.evaluate(() => ({ value: document.getElementById('quick_positionAyah').value,
            active: document.activeElement?.id, newVisible: !document.querySelector('[data-sec="new"] .tch-acc-body').hidden }));
        assert.deepEqual(typing, { value: '10', active: 'quick_positionAyah', newVisible: true }, 'لا يُطوى الجديد أثناء الكتابة');
        await field.blur();
        await h.page.waitForTimeout(70);
        const st = await N.nearState(h.page);
        assert.deepEqual([st.from, st.to, st.expanded], ['1', '10', false], 'ج1: القريب يمتلئ صامتاً ولا يأخذ مكان الجديد');
        assert.equal(await h.page.evaluate(() => !document.querySelector('[data-sec="new"] .tch-acc-body').hidden), true, 'ج1: الجديد باقٍ مفتوحاً بعد blur');
    } finally { await h.close(); }
});

test('ج1 (المراجع جولة 2): أول إنجاز — كتابة آخر آية 10 ثم نقرة حقيقية على «إلى الآية» في الجديد: الجديد يبقى مفتوحاً والتركيز فيه و15 تصل، والقريب ممتلئ 1–10 مطويّ؛ وبعد تأكيد الجديد يُفتح القريب مملوءاً', async () => {
    const h = await N.teacherPage(browser);
    try {
        await N.openQuick(h, 4); await N.requireNear(h.page);
        await N.setField(h.page, 'quick_positionSurah', 67, ['change']);
        const field = h.page.locator('#quick_positionAyah');
        await field.click();
        await field.press('ControlOrMeta+A');
        await h.page.keyboard.type('10');
        await h.page.locator('#quick_new_toAyah').click();   // نقرة حقيقية: blur الموضع ثم الضغط على حقل الجديد
        await h.page.waitForTimeout(70);
        const afterClick = await h.page.evaluate(() => ({ active: document.activeElement?.id || document.activeElement?.tagName,
            newVisible: !document.querySelector('[data-sec="new"] .tch-acc-body').hidden }));
        assert.deepEqual(afterClick, { active: 'quick_new_toAyah', newVisible: true }, 'النقرة تصل إلى حقل الجديد ولا يُطوى');
        await h.page.keyboard.type('15');
        await h.page.waitForTimeout(70);
        assert.equal(await h.page.evaluate(() => document.getElementById('quick_new_toAyah').value), '15', 'الكتابة تصل إلى حقل الجديد');
        const near = await N.nearState(h.page);
        assert.deepEqual([near.surah, near.from, near.to, near.expanded], ['سورة الملك', '1', '10', false], 'القريب يمتلئ صامتاً مطويّاً');
        assert.equal(await h.page.evaluate(() => !document.querySelector('[data-sec="new"] .tch-acc-body').hidden), true, 'الجديد ما زال مفتوحاً');
        await N.grade(h.page, 'new', 'ممتاز'); await N.pressConfirm(h.page, 'new');
        assert.equal(await N.confirmed(h.page, 'new'), true, 'تأكيد الجديد');
        const opened = await N.nearState(h.page);
        assert.deepEqual([opened.surah, opened.from, opened.to, opened.expanded], ['سورة الملك', '1', '10', true], 'بعد تأكيد الجديد يُفتح القريب مملوءاً');
    } finally { await h.close(); }
});

test('ج1ب (قرار المدير): قسم المراجعة مفتوح بنقرة حقيقية ثم يمتلئ القريب (أول إنجاز الملك 10) ⇒ المراجعة تبقى مفتوحة والقريب ممتلئ 1–10 مطويّ', async () => {
    const h = await N.teacherPage(browser);
    try {
        await N.openQuick(h, 4); await N.requireNear(h.page);
        await N.setField(h.page, 'quick_positionSurah', 67, ['change']);
        await h.page.locator('#generalQuickSection [data-sec="review"] .tch-acc-toggle').click();   // نقرة حقيقية تفتح المراجعة
        await h.page.waitForTimeout(40);
        assert.equal(await h.page.evaluate(() => teacherAcc.open), 'review', 'شرط المثال: المراجعة مفتوحة');
        // لا طريق في الواجهة لتغيير الموضع والمراجعة مفتوحة (الحقل في جسم الجديد)، فيُكتب برمجياً بحدثي input وchange كما يفعل position().
        await N.setField(h.page, 'quick_positionAyah', 10);
        const st = await N.nearState(h.page);
        assert.deepEqual([st.from, st.to, st.expanded], ['1', '10', false], 'القريب يمتلئ صامتاً ولا يأخذ مكان المراجعة');
        assert.deepEqual(await h.page.evaluate(() => ({ open: teacherAcc.open, reviewVisible: !document.querySelector('[data-sec="review"] .tch-acc-body').hidden })),
            { open: 'review', reviewVisible: true }, 'المراجعة باقية مفتوحة');
    } finally { await h.close(); }
});

test('ن1 (المراجع جولة 3): نقرة حقيقية على «لم يحفظ شيئاً بعد» تحدّث سطر القريب فوراً: «لا قريب اليوم…» بعد الضغط، و«حدّد آخر آية…» بعد الإلغاء؛ والجديد باقٍ مفتوحاً', async () => {
    const h = await N.teacherPage(browser);
    try {
        await N.openQuick(h, 4); await N.requireNear(h.page);
        const line = () => h.page.evaluate(() => ({ off: document.querySelector('#generalQuickSection [data-sec="near"] .tch-near-off')?.textContent ?? null, open: teacherAcc.open }));
        assert.deepEqual(await line(), { off: 'حدّد آخر آية حفظها أولاً', open: 'new' }, 'شرط المثال: قبل الضغط');
        const button = h.page.locator('#generalQuickSection .tch-position-none');
        await button.click(); await h.page.waitForTimeout(70);
        assert.equal(await button.getAttribute('aria-pressed'), 'true');
        assert.equal(await h.page.evaluate(() => document.activeElement?.classList.contains('tch-position-none')), true, 'التركيز باقٍ على الزر');
        assert.deepEqual(await line(), { off: 'لا قريب اليوم: الجديد من أول السورة', open: 'new' }, 'بعد الضغط: السطر يتبع الحال فوراً');
        await button.click(); await h.page.waitForTimeout(70);
        assert.equal(await button.getAttribute('aria-pressed'), 'false');
        assert.equal(await h.page.evaluate(() => document.activeElement?.classList.contains('tch-position-none')), true, 'التركيز باقٍ على الزر');
        assert.deepEqual(await line(), { off: 'حدّد آخر آية حفظها أولاً', open: 'new' }, 'بعد الإلغاء: السطر يتبع الحال فوراً');
    } finally { await h.close(); }
});

test('إصلاح 3: ملخص القريب المؤكّد يكتب النبأ كما في عنوان السورة', async () => {
    const h = await N.teacherPage(browser);
    try {
        await N.openQuick(h, 5); await N.requireNear(h.page);
        await N.openSec(h.page, 'near'); await N.grade(h.page, 'near', 'ممتاز'); await N.pressConfirm(h.page, 'near');
        const st = await N.nearState(h.page);
        assert.match(st.surah, /سورة النبأ/);
        assert.match(st.summary, /النبأ 1–20/);
        assert.doesNotMatch(st.summary, /النبإ/);
    } finally { await h.close(); }
});

test('ع2 لا قسم مؤكَّد وتقدير القريب مختار بلا تأكيد ⇒ تلميح «القريب لم يُؤكَّد» ظاهر (معاً مع «أكّد قسماً…» أو مقدَّماً عليه)', async () => {
    const h = await N.teacherPage(browser);
    try {
        await N.openQuick(h, 5); await N.requireNear(h.page);
        await N.openSec(h.page, 'near'); await N.grade(h.page, 'near', 'ممتاز');
        const f = await N.footer(h.page);
        assert.match(f.hint, new RegExp(N.norm('القريب لم يُؤكَّد')), 'التلميح: ' + f.hint);
    } finally { await h.close(); }
});

test('ع5 قريب مؤكَّد بـ«يُعاد»: الملخص «يُعاد · 0» بلون الحبر الثانوي، ولا يظهر بشكل النجاح الأخضر', async () => {
    const h = await N.teacherPage(browser);
    try {
        await N.openQuick(h, 1); await N.requireNear(h.page);
        await N.newTo(h.page, 67, 30);
        await N.grade(h.page, 'near', 'يُعاد'); await N.pressConfirm(h.page, 'near');
        assert.equal(await N.confirmed(h.page, 'near'), true);
        const st = await h.page.evaluate(s => {
            const card = document.querySelector(s), sum = card.querySelector('.tch-acc-sum'), c = card.querySelector('.tch-confirm');
            return { text: (sum?.innerText || '').replace(/\s+/g, ' ').trim(), color: sum && getComputedStyle(sum).color, confirmBg: c && getComputedStyle(c).backgroundColor };
        }, N.sec('near'));
        assert.ok(N.norm(st.text).includes(N.norm('يُعاد · 0')), 'نص الملخص: ' + st.text);
        assert.equal(st.color, N.INK_2, 'لون الحبر الثانوي');
        assert.notEqual(st.confirmBg, N.GREEN_700, '«مؤكَّد» لا يظهر أخضر النجاح لـ«يُعاد»');
    } finally { await h.close(); }
});

test('ق-و حلقة التركيز خضراء موحَّدة (--green-700) في كل حقول النافذة: الجديد والقريب والمراجعة وبحث السور', async () => {
    const h = await N.teacherPage(browser);
    try {
        await N.openQuick(h, 1); await N.requireNear(h.page);
        const rings = [];
        for (const [kind, ids] of [['new', ['quick_new_toAyah']], ['near', ['quick_near_fromAyah', 'quick_near_toAyah']], ['review', ['quick_review_fromAyah', 'quick_review_toAyah']]]) {
            await N.openSec(h.page, kind);
            const found = await h.page.evaluate(([s, ids]) => [...ids.map(id => document.getElementById(id)), ...document.querySelectorAll(s + ' .sp-search')].filter(Boolean).map(el => {
                el.focus(); const cs = getComputedStyle(el); return { id: el.id || el.className, style: cs.outlineStyle, color: cs.outlineColor, width: parseFloat(cs.outlineWidth) };
            }), [`#generalQuickSection [data-sec="${kind}"]`, ids]);
            assert.ok(found.length >= ids.length, kind + ': الحقول موجودة');
            rings.push(...found);
        }
        for (const r of rings) assert.deepEqual({ id: r.id, ok: r.style !== 'none' && r.color === N.GREEN_700 && r.width >= 2 }, { id: r.id, ok: true }, JSON.stringify(r));
    } finally { await h.close(); }
});

test('ق-ز ضغطة ثانية على التقدير المختار في القريب تلغيه: لا زر مضغوط، ولا «القريب لم يُؤكَّد»', async () => {
    const h = await N.teacherPage(browser);
    try {
        await N.openQuick(h, 5); await N.requireNear(h.page);
        await N.openSec(h.page, 'near');
        await N.grade(h.page, 'near', 'ممتاز');
        assert.deepEqual((await N.nearState(h.page)).gradePressed, ['ممتاز'], 'شرط المثال');
        await N.grade(h.page, 'near', 'ممتاز');
        assert.deepEqual((await N.nearState(h.page)).gradePressed, [], 'أُلغي التقدير');
        assert.doesNotMatch((await N.footer(h.page)).hint, /القريب/);
    } finally { await h.close(); }
});

test('شرط الظهور features.near === true من الإعداد الخام: true ظاهر؛ المفتاح الغائب مخفي (رغم isFeatureEnabled)؛ false مخفي والقراءة باقية', async () => {
    const day = { [N.TODAY]: { attended: true, hijri: 'وهمي', entries: { near: N.nearEntry([78, 1], [78, 20]) } } };
    const seen = {};
    for (const near of [true, undefined, false]) {
        const h = await N.teacherPage(browser, { near, mods: { 5: { history: day } } });
        try {
            await N.openQuick(h, 1);
            seen[String(near)] = { section: await N.hasNear(h.page), enabledBy: await h.page.evaluate(() => window.almahraPrograms.isFeatureEnabled('near')) };
            await N.openQuick(h, 5);
            seen[String(near)].reading = /قريب النبأ 1–20/.test(N.norm(await h.page.locator('#quickTodayBox').innerText().catch(() => '')));
        } finally { await h.close(); }
    }
    assert.equal(seen.undefined.enabledBy, true, 'ضابط: isFeatureEnabled يعدّ الغائب مفعّلاً');
    assert.deepEqual({ true: seen.true.section, undefined: seen.undefined.section, false: seen.false.section }, { true: true, undefined: false, false: false }, 'ظهور القسم');
    assert.deepEqual({ true: seen.true.reading, undefined: seen.undefined.reading, false: seen.false.reading }, { true: true, undefined: true, false: true }, 'قراءة المحفوظ في كل حال');
});

// ف2 (مراجع الواجهة النهائي 2026-12-12): القريب المعطّل («حدّد آخر آية…» أو «لا قريب اليوم…») كان يحمل سهم طيّ أخضر.
// المطلوب: لا سهم ظاهر، والرأس معطّل (aria-disabled) لا يفتح بالنقر؛ وحين يصير القريب متاحاً يعود السهم والرأس.
test('ف2 القريب المعطّل بلا سهم طيّ، ورأسه معطّل لا يفتح بنقرة حقيقية، في الحالتين «حدّد آخر آية…» و«لا قريب اليوم…»؛ ويعود السهم حين يُتاح', async () => {
    const h = await N.teacherPage(browser);
    try {
        await N.openQuick(h, 4); await N.requireNear(h.page);
        const head = () => h.page.evaluate(() => {
            const card = document.querySelector('#generalQuickSection [data-sec="near"]'), t = card.querySelector('.tch-acc-toggle');
            const arrows = [...t.querySelectorAll('svg')].filter(s => s.getClientRects().length && getComputedStyle(s).visibility !== 'hidden' && getComputedStyle(s).display !== 'none');
            return { off: card.querySelector('.tch-near-off')?.textContent ?? null, arrows: arrows.length, ariaDisabled: t.getAttribute('aria-disabled'), disabled: t.disabled,
                expanded: t.getAttribute('aria-expanded'), bodyHidden: card.querySelector('.tch-acc-body').hidden, open: teacherAcc.open };
        });
        const clickHead = async () => {   // نقرة فأرة حقيقية على وسط الرأس (الزر المعطّل لا يقبل locator.click العادي)
            const r = await h.page.locator('#generalQuickSection [data-sec="near"] .tch-acc-toggle').boundingBox();
            await h.page.mouse.click(r.x + r.width / 2, r.y + r.height / 2); await h.page.waitForTimeout(80);
        };
        for (const [step, offText] of [['قبل الضغط', 'حدّد آخر آية حفظها أولاً'], ['بعد «لم يحفظ شيئاً بعد»', 'لا قريب اليوم: الجديد من أول السورة']]) {
            if (step !== 'قبل الضغط') { await h.page.locator('#generalQuickSection .tch-position-none').click(); await h.page.waitForTimeout(80); }
            assert.equal((await head()).off, offText, `شرط المثال (${step})`);
            await clickHead();
            assert.deepEqual(await head(), { off: offText, arrows: 0, ariaDisabled: 'true', disabled: true, expanded: 'false', bodyHidden: true, open: 'new' }, `${step}: لا سهم، والرأس معطّل لا يفتح`);
        }
        // يُتاح القريب (يُلغى «لم يحفظ شيئاً بعد» ويُكتب آخر محفوظ الملك 10): يعود السهم والرأس يقبل الفتح.
        await h.page.locator('#generalQuickSection .tch-position-none').click(); await h.page.waitForTimeout(80);
        await position(h.page, 67, 10);
        let st = await head();
        assert.deepEqual({ off: st.off, arrows: st.arrows, ariaDisabled: st.ariaDisabled, disabled: st.disabled }, { off: null, arrows: 1, ariaDisabled: 'false', disabled: false }, 'القريب المتاح: سهم واحد ورأس فعّال');
        await N.openSec(h.page, 'near');
        st = await head();
        assert.deepEqual({ expanded: st.expanded, open: st.open }, { expanded: 'true', open: 'near' }, 'الرأس المتاح يفتح القسم');
        assert.deepEqual(h.errors, []);
    } finally { await h.close(); }
});
