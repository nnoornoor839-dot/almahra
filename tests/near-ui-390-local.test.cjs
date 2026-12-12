// «القريب» — ع4/ق-ح بعرض الجوال 360 و390 (بطاقة D:/المهره/notes/features/near-review/build-card.md). اختبار أحمر قبل البناء — 2026-12-11.
// الحزام متصفح حقيقي (Chrome بلا واجهة عبر Playwright) بتخطيط فعلي، فتُقاس المواضع بـgetBoundingClientRect لا بتخمين.
// ق-ح: فتح قسم يرفع رأسه إلى أعلى مساحة التمرير (.qe-body)، وأزرار القسم المفتوح (التأكيد والتقديرات) ظاهرة كاملة فوق شريط الحفظ (#generalQuickFooter).
// ما لا يُفحص هنا (يحتاج جهازاً حقيقياً لاحقاً): لوحة مفاتيح الجوال حين تغطي النصف السفلي، وسلوك 100dvh وشريط عنوان المتصفح في Safari/Chrome الجوال، واللمس الفعلي.
'use strict';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const N = require('./helpers/near-harness.cjs');

let browser;
before(async () => { browser = await N.launch(); });
after(async () => { await browser?.close(); });

const SIZES = [[360, 640], [390, 844]];
// موضع رأس القسم وأزراره بالنسبة إلى مساحة التمرير وشريط الحفظ.
function layout(page, kind) {
    return page.evaluate(kind => {
        const body = document.querySelector('#generalQuickSection .qe-body'), foot = document.getElementById('generalQuickFooter');
        const card = document.querySelector(`#generalQuickSection [data-sec="${kind}"]`);
        const head = card?.querySelector('.tch-acc-head');
        const b = body.getBoundingClientRect(), f = foot.getBoundingClientRect(), pad = parseFloat(getComputedStyle(body).paddingTop) || 0;
        const buttons = [card?.querySelector('.tch-confirm'), ...card?.querySelectorAll(`#quick_${kind}_grades button`) || []].filter(Boolean).map(x => x.getBoundingClientRect());
        return { bodyTop: b.top, pad, footTop: f.top, headTop: head?.getBoundingClientRect().top ?? null,
            covered: buttons.filter(r => r.top < b.top - 0.5 || r.bottom > Math.min(f.top, b.bottom) + 0.5).length, buttons: buttons.length,
            scrollTop: body.scrollTop, maxScroll: body.scrollHeight - body.clientHeight };
    }, kind);
}
// في أعلى المساحة (مع حشوها العلوي)، أو المساحة ممرَّرة إلى آخرها حين لا يكفي ما تحته لرفعه أكثر، أو المحتوى كله يتسع بلا تمرير (فلا يلزم رفع).
const atTop = l => l.headTop !== null && (l.headTop >= l.bodyTop - 1 && l.headTop <= l.bodyTop + l.pad + 2 || l.maxScroll > 0 && l.scrollTop >= l.maxScroll - 1 && l.headTop >= l.bodyTop - 1 || l.maxScroll <= 0);

for (const [w, hgt] of SIZES) {
    // بلا القريب: 360×640 وحده (في 390×844 تتسع المساحة كلها اليوم فلا عيب يُختبر).
    if (w === 360) test(`ق-ح ${w}×${hgt} فتح المراجعة بعد تأكيد الجديد يرفع رأسها إلى أعلى مساحة التمرير ويُظهر أزرارها فوق شريط الحفظ (المفتاح مطفأ؛ يخص النافذة كلها)`, async () => {
        const h = await N.teacherPage(browser, { near: undefined, width: w, height: hgt });
        try {
            await N.openQuick(h, 1);
            await N.newTo(h.page, 67, 30);
            await N.openSec(h.page, 'review'); await h.page.waitForTimeout(600);
            const l = await layout(h.page, 'review');
            assert.ok(atTop(l), `رأس المراجعة ليس في أعلى مساحة التمرير: ${JSON.stringify(l)}`);
            assert.equal(l.covered, 0, `أزرار مغطّاة أو خارج المساحة: ${JSON.stringify(l)}`);
        } finally { await h.close(); }
    });

    test(`ع4/ق-ح ${w}×${hgt} مع القريب: فتحه بعد الجديد ثم المراجعة بعد تأكيده — كل رأس في أعلى مساحة التمرير وأزراره ظاهرة فوق شريط الحفظ`, async () => {
        const h = await N.teacherPage(browser, { width: w, height: hgt });
        try {
            await N.openQuick(h, 1); await N.requireNear(h.page);
            await N.newTo(h.page, 67, 30); await h.page.waitForTimeout(600);
            const near = await layout(h.page, 'near');
            assert.equal((await N.nearState(h.page)).expanded, true, 'القريب مفتوح بعد الجديد');
            assert.ok(atTop(near), `رأس القريب: ${JSON.stringify(near)}`);
            assert.equal(near.covered, 0, `أزرار القريب: ${JSON.stringify(near)}`);
            await N.grade(h.page, 'near', 'ممتاز'); await N.pressConfirm(h.page, 'near'); await h.page.waitForTimeout(600);
            const review = await layout(h.page, 'review');
            assert.ok(atTop(review), `رأس المراجعة: ${JSON.stringify(review)}`);
            assert.equal(review.covered, 0, `أزرار المراجعة: ${JSON.stringify(review)}`);
            // رسالة الرفض لا تختفي تحت الشريط: سطر رفض القريب ظاهر فوق الذيل.
            await N.pressConfirm(h.page, 'near'); await N.setField(h.page, 'quick_near_toAyah', 16); await N.pressConfirm(h.page, 'near'); await h.page.waitForTimeout(400);
            const err = await h.page.evaluate(() => { const e = document.querySelector('#generalQuickSection [data-sec="near"] .tch-error'), f = document.getElementById('generalQuickFooter');
                return e ? { bottom: e.getBoundingClientRect().bottom, footTop: f.getBoundingClientRect().top } : null; });
            assert.ok(err && err.bottom <= err.footTop + 0.5, 'سطر الرفض ظاهر فوق شريط الحفظ: ' + JSON.stringify(err));
            assert.deepEqual(h.errors, []);
        } finally { await h.close(); }
    });
}

// ف1 (مراجع الواجهة النهائي 2026-12-12): إعادة فتح طالب سُجّل له اليوم جديد وقريب كانت تفتح النافذة ممرَّرة (بقي تمرير ق-ح من الجلسة السابقة)،
// فيختفي صندوق «سُجّل اليوم» و«تراجع». المطلوب: كل فتح يبدأ من أعلى منطقة الأقسام؛ ورفع الرأس (ق-ح) يبقى لفتح قسم باليد.
function todayView(page) {
    return page.evaluate(() => {
        const body = document.querySelector('#generalQuickSection .qe-body'), box = document.getElementById('quickTodayBox'), undo = box?.querySelector('button');
        const head = document.querySelector('#generalQuickSection [data-sec="new"] .tch-acc-head');
        const b = body.getBoundingClientRect(), inside = e => { const r = e?.getBoundingClientRect(); return !!r && r.top >= b.top - 0.5 && r.bottom <= b.bottom + 0.5; };
        return { scrollTop: Math.round(body.scrollTop), box: (box?.innerText || '').replace(/\s+/g, ' ').trim(), boxInside: inside(box), undoInside: inside(undo),
            undoText: (undo?.innerText || '').trim(), newHeadInside: inside(head), open: teacherAcc?.open ?? null };
    });
}
for (const [w, hgt] of [[360, 640], [390, 664]]) {
    test(`ف1 ${w}×${hgt} حفظ جديد+قريب ثم إعادة فتح الطالب بنقرة حقيقية: منطقة الأقسام من أعلاها (0)، وصندوق «سُجّل اليوم» بسطريه و«تراجع» ورأس الجديد ظاهرة؛ وكذلك بعد تمرير يدوي ثم «رجوع»؛ ورفع الرأس باقٍ لفتح قسم باليد`, async () => {
        const h = await N.teacherPage(browser, { width: w, height: hgt });
        try {
            await N.openQuick(h, 1); await N.requireNear(h.page);
            await N.newTo(h.page, 67, 20);
            await N.grade(h.page, 'near', 'ممتاز'); await N.pressConfirm(h.page, 'near'); await h.page.waitForTimeout(300);
            const lifted = await h.page.evaluate(() => document.querySelector('#generalQuickSection .qe-body').scrollTop);
            assert.ok(lifted > 0, 'شرط المثال: «تأكيد» القريب فتح المراجعة ورفع رأسها (ق-ح) فصارت المنطقة ممرَّرة: ' + lifted);
            await N.save(h, 1);
            await h.page.waitForTimeout(300);
            if (await h.page.evaluate(() => document.getElementById('smartModal').classList.contains('flex'))) await N.H.closeAch(h.page);
            await N.H.openAch(h, 1); await h.page.waitForTimeout(300);   // نقرة حقيقية على زر «الإنجاز» في بطاقة الطالب
            let v = await todayView(h.page);
            assert.match(v.box, /^سُجّل اليوم: جديد الملك 16–20 \(ممتاز\) · قريب الملك 1–15 \(ممتاز\)/, 'شرط المثال: الصندوق بسطرَي الجديد والقريب: ' + v.box);
            assert.deepEqual({ scrollTop: v.scrollTop, boxInside: v.boxInside, undoInside: v.undoInside, undoText: v.undoText, newHeadInside: v.newHeadInside },
                { scrollTop: 0, boxInside: true, undoInside: true, undoText: 'تراجع', newHeadInside: true }, 'إعادة الفتح بعد الحفظ: ' + JSON.stringify(v));
            // يد المعلم: عجلة الفأرة فوق منطقة الأقسام، ثم «رجوع» وإعادة فتح ⇒ من أعلاها أيضاً.
            const bb = await h.page.locator('#generalQuickSection .qe-body').boundingBox();
            await h.page.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2); await h.page.mouse.wheel(0, 200); await h.page.waitForTimeout(300);
            assert.ok((await todayView(h.page)).scrollTop > 0, 'شرط المثال: التمرير اليدوي حرّك المنطقة');
            await N.H.closeAch(h.page); await N.H.openAch(h, 1); await h.page.waitForTimeout(300);
            v = await todayView(h.page);
            assert.deepEqual({ scrollTop: v.scrollTop, boxInside: v.boxInside, undoInside: v.undoInside }, { scrollTop: 0, boxInside: true, undoInside: true }, 'إعادة الفتح بعد تمرير يدوي: ' + JSON.stringify(v));
            // ق-ح باقٍ: فتح المراجعة باليد يرفع رأسها.
            await N.openSec(h.page, 'review'); await h.page.waitForTimeout(600);
            const l = await layout(h.page, 'review');
            assert.ok(atTop(l), `فتح المراجعة باليد بعد إعادة الفتح: الرأس في أعلى المساحة: ${JSON.stringify(l)}`);
            assert.deepEqual(h.errors, []);
        } finally { await h.close(); }
    });
}
