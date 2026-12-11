// ملحق 2 من الدفعة 12 (قسم «ملحق 2» في D:/المهره/notes/features/knights/batch-12-card.md): اختبار أحمر قبل البناء — 2026-12-09.
// ص1: زرا «استثناءات» و«استوفى المعايير» الثابتان لا يبقيان معطّلين بعد طالب مقفل. ص2: الوصول إلى الختام ثانيةً يُبلغ المشرف (revealFinale) بلا كتابة.
// ص3: من الأحد إلى الثلاثاء لا «ترقبوا» لفترة بلا فارس في أسبوع مجمَّد. ص4: صياغة سطر الحضور. ص5: مظهر الأزرار المعطّلة في القفل.
// ما وُسم «(يبقى)» أخضر قبل البناء وبعده. العدّة: tests/helpers/batch-12-harness.cjs (tv.js وصفحة المشرف)، وtests/helpers/teacher-ui-harness.cjs
// (المتصفح بلا واجهة وفايربيس وهمي)، وtests/helpers/knights-r2-harness.cjs (buildGeneralWeeklyMessage)، بلا تعديل. بيانات وهمية كلها، بلا شبكة.
'use strict';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const cp = require('node:child_process');
const B = require('./helpers/batch-12-harness.cjs');
const H = require('./helpers/teacher-ui-harness.cjs');

const { WEEK, LABEL, root } = B;
const tvjs = () => require('../tv.js');

let browser;
before(async () => {
    const playwright = require(process.env.PLAYWRIGHT_MODULE || path.join(process.env.USERPROFILE,
        '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'));
    browser = await playwright.chromium.launch({ executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
});
after(async () => { await browser?.close(); });

// =====================================================================================
// ص1) زرا «استثناءات» و«استوفى المعايير» بعد طالب مقفل (صفحة معلم واحدة)
// =====================================================================================
const TODAY = H.TODAY;   // 2026-11-22 الأحد
const S = id => 'programs/general/seasons/s1/students/' + id;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const LOCK_LINE = 'السلوك مسجَّل اليوم';
const LATE = { id: 'late', points: -5 };   // «تأخر بغير عذر» في إعدادات العدّة (tests/rules/knights-answer-key.json)
const tEntry = (id, from, to, at = 1) => ({ [id]: { kind: 'new', grade: 'excellent', spec: { from, to }, rep: 1, points: 3, at, by: 'teacher-uid', heardBy: 't1' } });
const recorded = criteria => ({ attended: true, hijri: 'وهمي', entries: tEntry('e_t_1', [2, 6], [2, 8]),
    criteria, criteriaPoints: Object.values(criteria).reduce((a, b) => a + b, 0) });
// الطالب 1 (أ): سلوك مسجَّل اليوم {early: 5} ⇒ مقفل. الطالب 5 (ب): بلا سجل اليوم ⇒ مفتوح.
function list() { const l = H.students(); l[1].history = { [TODAY]: recorded({ early: 5 }) }; return l; }
async function diagnose(h) {
    const st = await h.page.evaluate(() => ({ toast: document.getElementById('toastText')?.innerText || '', tt: document.getElementById('teacherToast')?.innerText || '' })).catch(e => ({ evalError: e.message }));
    const log = await h.fbLog().catch(() => []);
    return `الحال=${JSON.stringify(st)} أخطاء الصفحة=${JSON.stringify(h.errors.slice(0, 3))} آخر عمليات السحابة=${log.slice(-4).map(l => l.op + ':' + (l.path || (l.writes || []).map(w => w.type + ' ' + w.path).join(',')) + (l.result ? '=' + l.result : '')).join(' | ')}`;
}
async function teacherPage(seed = {}) {
    let h;
    try { h = await H.openPage(browser, { user: H.TEACHER_USER, seed: { teacherUser: true, ...seed } }); }
    catch (_) { h = await H.openPage(browser, { user: H.TEACHER_USER, seed: { teacherUser: true, ...seed } }); }
    await h.page.locator('#teacherHome').waitFor({ state: 'attached', timeout: 8000 }).catch(async () => assert.fail('صفحة المعلم لم تُفتح. ' + await diagnose(h)));
    await h.page.waitForTimeout(200);
    return h;
}
async function openQuick(h, id) {
    if (await h.page.evaluate(() => document.getElementById('smartModal').classList.contains('flex'))) {
        await h.page.evaluate(() => closeSmartModal(true));
        await h.page.waitForFunction(() => !document.getElementById('smartModal')?.classList.contains('flex'), null, { timeout: 3000 });
    }
    await H.openAch(h, id).catch(async e => assert.fail(`${e.message}. ${await diagnose(h)}`));
    await h.page.waitForTimeout(100);
}
async function setField(page, id, value) {
    const ok = await page.evaluate(([id, value]) => {
        const el = document.getElementById(id); if (!el) return false;
        el.value = String(value); ['input', 'change'].forEach(t => el.dispatchEvent(new Event(t, { bubbles: true }))); return true;
    }, [id, value]);
    assert.ok(ok, `الحقل #${id} غير موجود`);
}
async function newTo(page, toSurah, toAyah) {
    await H.openSec(page, 'new');
    await setField(page, 'quick_new_toSurah', toSurah); await setField(page, 'quick_new_toAyah', toAyah);
    const b = page.locator('#quick_new_grades button').filter({ hasText: /^\s*ممتاز\s*$/ }).first();
    assert.ok(await b.count(), 'زر التقدير «ممتاز» غير موجود'); await b.click();
    assert.equal(await H.confirmSec(page, 'new'), true, 'تأكيد الجديد');
}
const dayOf = async (h, id) => (await h.doc(S(id)))?.history?.[TODAY];
// الحفظ كما في batch-12-local: يؤكّد السلوك إن ظهر زر تأكيده ثم «حفظ»، ويجتاز ورقة «احفظ … فقط» إن ظهرت.
async function save(h, id) {
    const before = JSON.stringify(await dayOf(h, id) || {});
    await H.openSec(h.page, 'behavior');
    const c = h.page.locator('#generalQuickSection [data-sec="behavior"] .tch-confirm').filter({ visible: true });
    if (await c.count() && await c.first().getAttribute('aria-pressed') !== 'true') { await c.first().click(); await h.page.waitForTimeout(60); }
    await h.page.evaluate(() => typeof updateGeneralQuickPreview === 'function' && updateGeneralQuickPreview());
    if (await h.page.locator('#generalQuickSaveBtn').isDisabled()) assert.fail(`«حفظ» معطّل للطالب ${id}. ${await diagnose(h)}`);
    await h.page.locator('#generalQuickSaveBtn').click();
    for (let i = 0; i < 30; i++) {
        await sleep(150);
        if (JSON.stringify(await dayOf(h, id) || {}) !== before) { await sleep(300); return dayOf(h, id); }
        const only = h.page.locator('.tch-sheet button').filter({ hasText: /^\s*احفظ (الجديد|المراجعة) فقط\s*$/ }).filter({ visible: true });
        if (await only.count()) { await only.first().click(); continue; }
    }
    assert.fail(`الحفظ للطالب ${id} لم يكتب. ${await diagnose(h)}`);
}
// ما أُرسل فعلاً إلى مستند الطالب من criteria منذ موضع في سجل السحابة الوهمية.
async function sentCriteria(h, id, from) {
    const out = [];
    for (const l of (await h.fbLog()).slice(from)) for (const w of l.writes || []) if (w.path === S(id) && l.result === 'ok') {
        const day = w.data?.history?.[TODAY] || w.data?.['history.' + TODAY] || {};
        if (day.criteria) out.push(day.criteria);
        if (w.data?.['history.' + TODAY + '.criteria']) out.push(w.data['history.' + TODAY + '.criteria']);
    }
    return out;
}
// حال الزرين الثابتين وسطر القفل (بعد فتح قسم السلوك).
async function buttons(h) {
    await H.openSec(h.page, 'behavior');
    return h.page.evaluate(target => {
        const strip = s => String(s || '').replace(/[\u064B-\u0652\u0670\u2066-\u2069\u200e\u200f\u061c]/g, '').replace(/\s+/g, ' ').trim();
        const shown = e => !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden' && !e.closest('[hidden]');
        const root = document.getElementById('generalQuickSection'), t = strip(target);
        const line = [...root.querySelectorAll('*')].some(e => shown(e) && strip(e.innerText).includes(t) && ![...e.children].some(c => strip(c.innerText).includes(t)));
        const ex = document.getElementById('generalCriteriaExceptions'), all = document.getElementById('generalCriteriaAllBtn');
        return { exceptions: ex ? ex.disabled : 'غائب', allBtn: all ? all.disabled : 'غائب', line };
    }, LOCK_LINE);
}
// تدفّق «استثناءات» ← «تأخر بغير عذر» ← حفظ للطالب 5 (يُستعمل في الضابط وفي المثال).
async function lateFlow(h) {
    await newTo(h.page, 2, 12);
    await H.openSec(h.page, 'behavior');
    await h.page.locator('#generalCriteriaExceptions').click();
    assert.equal(await h.page.evaluate(() => document.getElementById('generalCriteriaHost')?.hidden), false, 'الضغط على «استثناءات» يفتح لوحته');
    const box = h.page.locator(`#generalCriteriaHost .crit-box[data-cid="${LATE.id}"]`);
    assert.ok(await box.count(), 'خانة «تأخر بغير عذر» في لوحة الاستثناءات');
    await box.click();
    assert.equal(await box.isChecked(), true, '«تأخر بغير عذر» معلَّم');
    const from = (await h.fbLog()).length;
    const day = await save(h, 5);
    return { day, sent: await sentCriteria(h, 5, from) };
}

test('ص1-1 طالب مقفل ثم طالب بلا سلوك اليوم في الصفحة نفسها ⇒ «استثناءات» و«استوفى المعايير» متاحان، واختيار «تأخر بغير عذر» يدخل الحفظ', async () => {
    // ضابط: في صفحة جديدة (بلا طالب مقفل قبله) التدفّق نفسه يعمل، فالأحمر بعده من الزرين لا من العدّة.
    const c = await teacherPage({ list: list() });
    try {
        await openQuick(c, 5);
        const { day, sent } = await lateFlow(c);
        assert.equal(day?.criteria?.[LATE.id], LATE.points, 'ضابط: «تأخر بغير عذر» محفوظ بقيمته');
        assert.ok(sent.some(x => x[LATE.id] === LATE.points), 'ضابط: criteria المرسل يحوي late: -5 ' + JSON.stringify(sent));
    } finally { await c.close(); }
    const h = await teacherPage({ list: list() });
    try {
        await openQuick(h, 1);
        const a = await buttons(h);
        assert.deepEqual(a, { exceptions: true, allBtn: true, line: true }, 'شرط المثال: الطالب أ مقفل');
        await openQuick(h, 5);
        const b = await buttons(h);
        assert.equal(b.exceptions, false, '#generalCriteriaExceptions.disabled === false للطالب ب بعد الطالب المقفل');
        assert.equal(b.allBtn, false, '#generalCriteriaAllBtn.disabled === false للطالب ب بعد الطالب المقفل');
        assert.equal(b.line, false, 'لا سطر قفل للطالب ب');
        const { day, sent } = await lateFlow(h);
        assert.equal(day?.criteria?.[LATE.id], LATE.points, '«تأخر بغير عذر» محفوظ بقيمته');
        assert.ok(sent.some(x => x[LATE.id] === LATE.points), 'criteria المرسل يحوي late: -5 ' + JSON.stringify(sent));
        assert.deepEqual(h.errors, []);
    } finally { await h.close(); }
});

test('ص1-2 (يبقى) أ ثم ب ثم أ ثانيةً ⇒ الزران معطّلان وسطر القفل ظاهر للطالب أ', async () => {
    const h = await teacherPage({ list: list() });
    try {
        await openQuick(h, 1);
        await openQuick(h, 5);
        await openQuick(h, 1);
        assert.deepEqual(await buttons(h), { exceptions: true, allBtn: true, line: true }, 'الطالب أ ثانيةً: مقفل');
    } finally { await h.close(); }
});

// =====================================================================================
// ص2) الوصول إلى الختام ثانيةً (tv.js وصفحة المشرف)
// =====================================================================================
const navigateBySpace = (tv, upTo) => { tv.key(' '); for (let i = 0; i < upTo; i++) { tv.wait(B.STAND(i)); tv.key(' '); } };
const pick = m => ({ type: m.type, id: m.id });
const tick = () => new Promise(r => setImmediate(r));   // receiveTvRevealDone غير متزامنة: رسمها الأخير بعد الكتابة

test('ص2-1 الختام ← الزر الأيمن ← يسار ⇒ الشاشة ترسل revealFinale بلا revealDone ثانية؛ والمشرف عند revealBack ثم revealFinale ⇒ done=true و«إنهاء الإعلان» و«أعد» مخفي بلا كتابة', async () => {
    const tv = B.tvScreen(); tv.start(); navigateBySpace(tv, 3);
    assert.equal(tv.scene(), 'finale'); assert.equal(tv.sent('revealDone').length, 1, 'شرط المثال: revealDone واحدة عند أول ختام');
    tv.rightClick(); assert.equal(tv.scene(), 'h2', 'الرجوع إلى آخر حلقة');
    assert.deepEqual(tv.sent('revealBack').map(pick), [{ type: 'revealBack', id: 'r1' }]);
    tv.wait(B.STAND(2));
    tv.fire('mousedown', { button: 0, buttons: 1 });
    assert.equal(tv.scene(), 'finale', 'mousedown يسار ⇒ الختام ثانيةً');
    assert.deepEqual(tv.sent('revealFinale').map(pick), [{ type: 'revealFinale', id: 'r1' }], 'الشاشة ترسل {type:"revealFinale", id} عند الوصول إلى الختام ثانيةً');
    assert.equal(tv.sent('revealDone').length, 1, 'لا revealDone ثانية');
    // صفحة المشرف (initGeneralTv الحقيقية) بالرسائل الحقيقية بالترتيب: revealDone ثم revealBack ثم revealFinale.
    const h = B.admin(); h.connect('asr'); h.call('startTvReveal()');
    const id = h.state.sent.find(m => m.type === 'revealStart').id;
    await h.receive({ type: 'revealDone', id, weekStart: WEEK, period: 'asr' }); await tick();
    assert.equal(h.state.writes.length, 1, 'شرط المثال: العلامة كُتبت عند أول ختام');
    await h.receive({ type: 'revealBack', id }); await tick();
    assert.equal(h.run('generalTv.reveal.done'), false, 'شرط المثال: revealBack ⇒ done = false');
    await h.receive({ type: 'revealFinale', id }); await tick();
    assert.equal(h.run('generalTv.reveal && generalTv.reveal.done'), true, 'revealFinale ⇒ generalTv.reveal.done === true');
    assert.equal(h.element('tvRevealNext').textContent, 'إنهاء الإعلان', 'اسم الزر «إنهاء الإعلان»');
    assert.equal(h.element('tvRevealReplay').hidden, true, '#tvRevealReplay مخفي');
    assert.equal(h.state.writes.length, 1, 'markKnightsRevealed لم يُستدعَ ثانيةً');
});

test('ص2-2 (يبقى) أول وصول إلى الختام ⇒ revealDone مرة واحدة، والمشرف done === true', async () => {
    const tv = B.tvScreen(); tv.start(); navigateBySpace(tv, 3);
    assert.equal(tv.scene(), 'finale');
    assert.deepEqual(tv.sent('revealDone').map(pick), [{ type: 'revealDone', id: 'r1' }]);
    const h = B.admin(); h.connect('asr'); h.call('startTvReveal()');
    const id = h.state.sent.find(m => m.type === 'revealStart').id;
    await h.receive({ type: 'revealDone', id, weekStart: WEEK, period: 'asr' }); await tick();
    assert.equal(h.run('generalTv.reveal.done'), true);
    assert.equal(h.state.writes.length, 1);
});

// =====================================================================================
// ص3) «ترقبوا» لفترة بلا فارس في أسبوع مجمَّد (اللقطة في index.html)
// =====================================================================================
const MONDAY = '2026-12-07';   // الأسبوع المعني: الأسبوع الماضي 29 نوفمبر (WEEK)، مجمَّد في B.admin افتراضاً
const slidesOf = st => tvjs().makeSlides({ stages: [st] }, st.period);

test('ص3-1 الإثنين، الأسبوع الماضي مجمَّد بلا علامة: العصر فيه فارس ⇒ revealPending؛ المغرب بلا فارس (سطر بلا فرسان، أو بلا سطر) ⇒ لا revealPending', () => {
    const asr = B.weekRows().filter(r => r.period === 'asr');
    const noKnight = B.row('h-mag-D', 3, 'maghrib', [B.nominee(7, 1, 27060), B.nominee(62, 1, 30436)], null);
    assert.deepEqual(noKnight.knights, [], 'شرط المثال: سطر المغرب بلا فارس');
    for (const [label, rows] of [['سطر بلا فرسان', [...asr, noKnight]], ['بلا سطر للمغرب', asr]]) {
        const h = B.admin({ today: MONDAY, revealed: {}, rows });
        assert.ok(h.state.season.frozenWeeks[WEEK], 'شرط المثال: الأسبوع الماضي مجمَّد');
        const stages = Object.fromEntries(h.snapshot().stages.map(st => [st.period, st]));
        assert.ok(stages.asr && stages.maghrib, label + ': الفترتان في اللقطة');
        assert.deepEqual(stages.asr.revealPending, { stageName: 'مرحلة وهمية أولى', weekLabel: LABEL }, label + ': العصر (فيه فارس) ⇒ revealPending');
        assert.equal(stages.maghrib.revealPending, undefined, label + ': المغرب (بلا فارس) ⇒ لا revealPending');
        assert.ok(!slidesOf(stages.maghrib).some(s => s.kind === 'revealTeaser'), label + ': المغرب بلا شريحة «ترقبوا»');
    }
});

test('ص3-2 (يبقى) ج2 وج4 في tests/batch-12-local.test.cjs خضراء كما هي (تشغيل الاختبارات القائمة نفسها)', () => {
    // كنمط م1-4: NODE_TEST_CONTEXT يُحذف وإلا عدّ node الاستدعاء تداخلاً فتخطّى الملف؛ والمخرج بصيغة tap ليُعدّ.
    const env = { ...process.env }; delete env.NODE_TEST_CONTEXT;
    const r = cp.spawnSync(process.execPath, ['--test', '--test-reporter=tap', '--test-name-pattern=ج2|ج4', path.join('tests', 'batch-12-local.test.cjs')],
        { cwd: root, encoding: 'utf8', maxBuffer: 1 << 26, env });
    const out = r.stdout + r.stderr;
    const count = k => Number((new RegExp('^# ' + k + ' (\\d+)', 'm').exec(out) || [])[1]);
    assert.equal(count('fail'), 0, 'ج2/ج4: 0 فاشل\n' + out);
    assert.ok(count('pass') >= 2, 'ج2 وج4 شُغِّلتا فعلاً (pass ≥ 2)\n' + out);
    for (const n of ['ج2 ', 'ج4 ']) assert.match(out, new RegExp('^\\s*ok \\d+ - ' + n, 'm'), n + 'نجح');
    assert.equal(r.status, 0, 'رمز الخروج');
});

// =====================================================================================
// ص4) سطر الحضور في رسالة ولي الأمر (buildGeneralWeeklyMessage الحقيقية بعدّة ر2، كنمط knights-r2-local)
// =====================================================================================
function attendanceLine(summary) {
    const { harness } = require('./helpers/knights-r2-harness.cjs');
    const h = harness();
    require('node:vm').runInContext(B.html.match(/const PARENT_MOTIVATION_LINE = .*;/)[0], h.ctx);
    h.ctx.getCumulativeStats = () => ({ tripPoints: 0 });
    const settings = { ...h.settings, weekKnightsRows: [], weekIsFrozen: false, todayStr: h.range.endStr, dayPoints: () => 0,
        measureEntry: () => ({ lines: 1 }), surahName: () => 'سورة وهمية', brandName: 'اسم البرنامج',
        attendanceSummary: () => ({ excused: 0, unexcused: 0, absences: 0, unrecorded: 0, attendancePct: 0, ...summary }) };
    const msg = h.call('buildGeneralWeeklyMessage', h.list[0], h.range, settings);
    const lines = msg.split('\n').filter(l => l.startsWith('📅'));
    assert.equal(lines.length, 1, 'سطر حضور واحد:\n' + msg);
    return lines[0];
}

test('ص4-1 الحضور: 0 أيام ⇒ «لا تسجيل هذا الأسبوع» بلا قوس؛ 1 ⇒ «من يوم واحد»؛ 2 ⇒ «من يومين»؛ 11 ⇒ «من 11 يوماً»', () => {
    const cases = [
        [{ actualDays: 0, expectedDays: 0 }, '📅 الحضور: لا تسجيل هذا الأسبوع'],
        [{ actualDays: 1, expectedDays: 1 }, '📅 الحضور: 1 من يوم واحد'],
        [{ actualDays: 1, expectedDays: 2, absences: 1, excused: 1 }, '📅 الحضور: 1 من يومين (غاب يوماً بعذر)'],
        [{ actualDays: 9, expectedDays: 11, absences: 2, unexcused: 2 }, '📅 الحضور: 9 من 11 يوماً (غاب يومين بغير عذر)']
    ];
    assert.deepEqual(cases.map(([s]) => attendanceLine(s)), cases.map(([, want]) => want));
});

test('ص4-2 (يبقى) 4 من 4 ⇒ «4 من 4 أيام»؛ 4 من 5 بغير عذر ⇒ «4 من 5 أيام (غاب يوماً بغير عذر)»', () => {
    assert.equal(attendanceLine({ actualDays: 4, expectedDays: 4 }), '📅 الحضور: 4 من 4 أيام');
    assert.equal(attendanceLine({ actualDays: 4, expectedDays: 5, absences: 1, unexcused: 1 }), '📅 الحضور: 4 من 5 أيام (غاب يوماً بغير عذر)');
});

// =====================================================================================
// ص5) مظهر الأزرار المعطّلة في القفل (CSS صفحة الإدارة index.html)
// =====================================================================================
function cssRules(text) {
    const css = [...text.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/g)].map(m => m[1]).join('\n').replace(/\/\*[\s\S]*?\*\//g, '');
    return [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(m => ({
        selectors: m[1].replace(/^[\s\S]*@media[^{]*$/, '').split(',').map(s => s.replace(/\s+/g, ' ').trim()).filter(Boolean),
        body: m[2].replace(/\s+/g, '').toLowerCase() }));
}
test('ص5-1 قاعدة CSS في وضع المعلم لـ#quickDisciplineAll:disabled و#generalCriteriaAllBtn:disabled و#generalCriteriaExceptions:disabled: خلفية --disabled-bg ونص --disabled-text ومؤشر not-allowed', () => {
    const rules = cssRules(B.read('index.html'));
    const missing = [];
    for (const id of ['quickDisciplineAll', 'generalCriteriaAllBtn', 'generalCriteriaExceptions']) {
        const re = new RegExp('(^|\\s|>)body\\.teacher-mode\\b.*#' + id + ':disabled(?![\\w-])');
        const bodies = rules.filter(r => r.selectors.some(s => re.test(s))).map(r => r.body).join(';');
        const want = { 'background:var(--disabled-bg)': /(^|;)background(-color)?:var\(--disabled-bg\)/, 'color:var(--disabled-text)': /(^|;)color:var\(--disabled-text\)/,
            'cursor:not-allowed': /(^|;)cursor:not-allowed/ };
        for (const [k, pattern] of Object.entries(want)) if (!pattern.test(bodies)) missing.push('#' + id + ':disabled ← ' + k);
    }
    assert.deepEqual(missing, [], 'قواعد disabled الناقصة في وضع المعلم');
});
