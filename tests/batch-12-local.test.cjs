// الدفعة 12 (بطاقة D:/المهره/notes/features/knights/batch-12-card.md): نقرة الماوس في الإعلان (أ)، قفل السلوك في الحفظة الثانية (ب)،
// «ترقبوا» من الأربعاء (ج)، نقل زر الإعلان إلى الرئيسية (د)، رسالة ولي الأمر المختصرة (هـ). اختبار أحمر قبل البناء — 2026-12-08.
// كل مثال قبول اختبار باسمه. ما وُسم «(يبقى)» أخضر قبل البناء وبعده (يحمرّ إن كسر البناء شيئاً)؛ الباقي أحمر حتى تُبنى الميزة.
// الأمثلة السلبية بطبيعتها (أ3، ب5، ج7، د5) تبدأ بفحص «ضابط» من الميزة نفسها، فلا تخضرّ قبل البناء بلا معنى؛ وب3/ب4 تشترطان القفل أولاً.
// الطريقة: نص الملفات الحقيقية — tv.js كاملاً في vm بساعة وDOM وقناة وهمية (tests/helpers/batch-12-harness.cjs)، ودوال index.html الحقيقية
// (حاضن المشرف كما في tv-knights-reveal-local)، ورسالة ولي الأمر من sendGeneralWeeklyMessage إلى نص واتساب، والمتصفح بلا واجهة
// فوق tests/helpers/teacher-ui-harness.cjs (فايربيس وهمي) لقفل السلوك ونقل الزر. بيانات وهمية كلها، بلا شبكة.
'use strict';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const B = require('./helpers/batch-12-harness.cjs');
const H = require('./helpers/teacher-ui-harness.cjs');

const { WEEK, LABEL, name, copy, source, root } = B;
const tvjs = () => require('../tv.js');
const html = () => B.read('index.html');
const base = B.baseFile('index.html');

let browser;
before(async () => {
    const playwright = require(process.env.PLAYWRIGHT_MODULE || path.join(process.env.USERPROFILE,
        '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'));
    browser = await playwright.chromium.launch({ executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
});
after(async () => { await browser?.close(); });

// =====================================================================================
// أ) نقرة الماوس أثناء الإعلان (tv.js، وindex.html لرسالتي revealBack وrevealPrev)
// =====================================================================================
const navigateBySpace = (tv, upTo) => {        // التنقل بالمسافة (الموجود اليوم) حتى المشهد المطلوب، بانتظار الوقوف في كل حلقة
    tv.key(' ');
    for (let i = 0; i < upTo; i++) { tv.wait(B.STAND(i)); tv.key(' '); }
};
const activeSlide = tv => tv.el('slides').children.findIndex(s => s.classList.contains('active'));

test('أ1 أثناء الإعلان: النقرة اليسرى (mousedown بالزر 0) = التالي، في الافتتاح وفي الحلقة بعد الوقوف؛ والزر الأوسط بلا أثر', () => {
    const tv = B.tvScreen(); tv.start();
    tv.click(1); assert.equal(tv.scene(), 'opening', 'الزر الأوسط لا أثر له');
    tv.leftClick(); assert.equal(tv.scene(), 'h0', 'الافتتاح: النقرة اليسرى تنقل إلى أول حلقة');
    tv.wait(B.STAND(0));
    tv.leftClick(); assert.equal(tv.scene(), 'h1', 'بعد الوقوف: النقرة اليسرى = المشهد التالي كالمسافة');
    tv.wait(B.STAND(1));
    // mousedown وحده (بلا بقية سلسلة النقرة) يكفي، كما في البطاقة.
    tv.fire('mousedown', { button: 0, buttons: 1 }); assert.equal(tv.scene(), 'h2', 'mousedown بالزر 0');
});

test('أ2 أثناء الإعلان: الزر الأيمن يمنع قائمة المتصفح ويرجع للمشهد السابق، ويُقبل أثناء الحركة؛ وفي الافتتاح بلا أثر مع بقاء المنع', () => {
    const tv = B.tvScreen(); tv.start();
    const atOpening = tv.rightClick();
    assert.equal(atOpening.defaultPrevented, true, 'الافتتاح: قائمة المتصفح ممنوعة');
    assert.equal(tv.scene(), 'opening', 'الافتتاح: لا سابق له');
    navigateBySpace(tv, 1); assert.equal(tv.scene(), 'h1');
    tv.advance(500);                                           // في أول الحركة، قبل الوقوف بكثير
    const back = tv.rightClick();
    assert.equal(back.defaultPrevented, true);
    assert.equal(tv.scene(), 'h0', 'السابق يُقبل أثناء الحركة (ولا يتقدّم mousedown بالزر 2)');
    // رجوع آخر من الحلقة الأولى ⇒ الافتتاح.
    tv.rightClick(); assert.equal(tv.scene(), 'opening');
});

test('أ3 خارج الإعلان (الدوران، «ترقبوا»، الصلاة، الاحتفال): لا أثر لأي زر، ولا منع لقائمة الزر الأيمن، وزر ملء الشاشة يعمل', async () => {
    // ضابط: أثناء الإعلان تُمنع القائمة (المستمع موجود فعلاً)؛ بدونه يخضرّ هذا المثال بلا معنى.
    const control = B.tvScreen(); control.start();
    assert.equal(control.rightClick().defaultPrevented, true, 'ضابط: مستمع الزر الأيمن أثناء الإعلان');
    const quiet = (tv, label, check) => {
        const posted = tv.posted.length, before = check();
        const left = tv.leftClick(), right = tv.rightClick();
        assert.ok(left.every(e => !e.defaultPrevented), label + ': النقرة اليسرى بلا منع');
        assert.equal(right.defaultPrevented, false, label + ': قائمة الزر الأيمن غير ممنوعة');
        assert.equal(tv.key('PageUp').defaultPrevented, false, label + ': PageUp بلا منع خارج الإعلان');
        assert.deepEqual(check(), before, label + ': لا أثر');
        assert.deepEqual(tv.posted.slice(posted).filter(m => m.type !== 'hello'), [], label + ': لا رسالة');
    };
    // 1) الدوران العادي (شريحتان) وزر ملء الشاشة.
    const r = B.tvScreen(); r.deliver(B.tvSnapshot({ dayKnights: [{ stage: 'حلقة', names: ['فارس يوم وهمي'] }] }));
    assert.equal(r.el('slides').children.length, 2);
    quiet(r, 'الدوران', () => ({ slide: activeSlide(r), scene: r.scene(), reveal: r.el('reveal').hidden }));
    assert.equal(r.el('fullscreen').hidden, false, 'زر ملء الشاشة ظاهر');
    await r.el('fullscreen').onclick(); assert.equal(r.fullscreen.calls, 1, 'زر ملء الشاشة يعمل');
    // 2) «ترقبوا» (الشريحة الوحيدة).
    const t = B.tvScreen(); t.deliver(B.tvSnapshot({ board: [], revealPending: { stageName: 'مرحلة وهمية', weekLabel: LABEL } }));
    assert.equal(t.scene(), 'waiting');
    quiet(t, '«ترقبوا»', () => ({ scene: t.scene(), reveal: t.el('reveal').hidden }));
    // 3) الصلاة.
    const p = B.tvScreen({ maghribIn: 60000 }); p.deliver(B.tvSnapshot()); p.advance(61000);
    assert.equal(p.el('prayer').hidden, false, 'وقت الصلاة');
    quiet(p, 'الصلاة', () => ({ prayer: p.el('prayer').hidden, scene: p.scene() }));
    // 4) الاحتفال.
    const c = B.tvScreen(); c.deliver(B.tvSnapshot());
    c.deliver({ type: 'celebrate', id: 'c1', name: 'طالب وهمي', added: 3, total: 10, rank: 1, period: 'asr' });
    assert.equal(c.el('celebration').hidden, false, 'الاحتفال ظاهر');
    quiet(c, 'الاحتفال', () => ({ cele: c.el('celebration').hidden, scene: c.scene() }));
});

test('أ4 في الختام: النقرة اليسرى بلا أثر؛ والمسافة و«التالي» من المشرف ينهيان كما اليوم', () => {
    const toFinale = () => {
        const tv = B.tvScreen(); tv.start(); navigateBySpace(tv, 2); assert.equal(tv.scene(), 'h2');
        tv.wait(B.STAND(2)); tv.leftClick();                     // الوصول إلى الختام بالنقرة اليسرى (أ1)
        assert.equal(tv.scene(), 'finale', 'النقرة اليسرى من آخر حلقة بعد الوقوف ⇒ الختام');
        return tv;
    };
    const tv = toFinale();
    tv.advance(1000); tv.leftClick(); assert.equal(tv.scene(), 'finale', 'النقرة اليسرى في الختام لا تنهيه');
    tv.wait(30000); tv.leftClick(); assert.equal(tv.scene(), 'finale');
    tv.key(' '); assert.equal(tv.scene(), '', 'المسافة تنهي الإعلان'); assert.equal(tv.el('reveal').hidden, true);
    const a = toFinale(); a.deliver({ type: 'revealNext', id: 'r1' }); assert.equal(a.scene(), '', '«التالي» من المشرف في الختام ينهيه');
    const e = toFinale(); e.deliver({ type: 'revealEnd', id: 'r1' }); assert.equal(e.scene(), '', 'رسالة الإنهاء');
});

test('أ5 الرجوع من الختام بالزر الأيمن ⇒ آخر حلقة ورسالة revealBack؛ المشرف يجعل done=false فيصير «التالي» انتقالاً لا إنهاءً؛ ولا revealDone ثانية', async () => {
    const tv = B.tvScreen(); tv.start(); navigateBySpace(tv, 3);
    assert.equal(tv.scene(), 'finale'); assert.equal(tv.sent('revealDone').length, 1);
    const e = tv.rightClick();
    assert.equal(e.defaultPrevented, true);
    assert.equal(tv.scene(), 'h2', 'الرجوع من الختام إلى آخر حلقة');
    assert.deepEqual(tv.sent('revealBack').map(m => ({ type: m.type, id: m.id })), [{ type: 'revealBack', id: 'r1' }]);
    tv.wait(B.STAND(2)); tv.key(' ');
    assert.equal(tv.scene(), 'finale', 'التالي من آخر حلقة يعود إلى الختام');
    assert.equal(tv.sent('revealDone').length, 1, 'revealDone لا يُرسل مرة ثانية');
    // صفحة المشرف (initGeneralTv الحقيقية تستقبل الرسائل).
    const h = B.admin(); h.connect('asr'); h.call('startTvReveal()');
    const id = h.state.sent.find(m => m.type === 'revealStart').id;
    await h.receive({ type: 'revealDone', id, weekStart: WEEK, period: 'asr' });
    assert.equal(h.run('generalTv.reveal.done'), true);
    await h.receive({ type: 'revealBack', id });
    assert.equal(h.run('generalTv.reveal && generalTv.reveal.done'), false, 'revealBack ⇒ done = false');
    const sent = h.state.sent.length; h.call('tvRevealNext()');
    assert.deepEqual(h.state.sent.slice(sent).map(m => m.type), ['revealNext'], '«التالي» بعد الرجوع انتقال إلى الختام لا إنهاء');
    assert.ok(h.run('generalTv.reveal !== null'));
    await h.receive({ type: 'revealFinale', id });   // ص2: الشاشة الحقيقية ترسل revealFinale (لا revealDone) عند الختام ثانيةً
    assert.equal(h.state.writes.length, 1, 'العلامة كُتبت مرة واحدة');
    h.call('tvRevealNext()'); assert.equal(h.state.sent.at(-1).type, 'revealEnd', 'في الختام ثانيةً «التالي» ينهي');
});

test('أ6 PageUp = «السابق» على الشاشة وعلى صفحة المشرف (revealPrev عبر القناة، وtv.js يقبله)', () => {
    const tv = B.tvScreen(); tv.start();
    const atOpening = tv.key('PageUp'); assert.equal(atOpening.defaultPrevented, true); assert.equal(tv.scene(), 'opening');
    navigateBySpace(tv, 1); assert.equal(tv.scene(), 'h1');
    const k = tv.key('PageUp'); assert.equal(k.defaultPrevented, true); assert.equal(tv.scene(), 'h0', 'PageUp على الشاشة = السابق');
    const r = B.tvScreen(); r.start(); navigateBySpace(r, 1);
    r.deliver({ type: 'revealPrev', id: 'other' }); assert.equal(r.scene(), 'h1', 'رسالة إعلان آخر لا أثر لها');
    r.deliver({ type: 'revealPrev', id: 'r1' }); assert.equal(r.scene(), 'h0', 'tv.js يقبل revealPrev');
    // صفحة المشرف.
    const h = B.admin(); h.connect('asr'); h.call('startTvReveal()');
    const id = h.state.sent.find(m => m.type === 'revealStart').id;
    const ev = { key: 'PageUp', target: { tagName: 'BODY' }, prevented: false, preventDefault() { this.prevented = true; } };
    h.ctx.ev = ev; h.call('tvRevealKeydown(ev)');
    assert.equal(ev.prevented, true);
    assert.deepEqual(h.state.sent.filter(m => m.type === 'revealPrev'), [{ type: 'revealPrev', id }], 'صفحة المشرف ترسل revealPrev');
});

test('أ7 (يبقى) «التالي» أثناء الحركة متجاهَل: المسافة ورسالة المشرف والنقرة اليسرى، ثم يُقبل عند الوقوف', () => {
    const tv = B.tvScreen(); tv.start(); tv.key(' '); assert.equal(tv.scene(), 'h0');
    tv.advance(1000);
    tv.key(' '); assert.equal(tv.scene(), 'h0', 'المسافة أثناء الحركة');
    tv.deliver({ type: 'revealNext', id: 'r1' }); assert.equal(tv.scene(), 'h0', 'رسالة المشرف أثناء الحركة');
    tv.leftClick(); assert.equal(tv.scene(), 'h0', 'النقرة اليسرى أثناء الحركة');
    tv.wait(B.STAND(0) - 1001); tv.key(' '); assert.equal(tv.scene(), 'h0', 'قبل الوقوف بمللي');
    tv.advance(1); tv.key(' '); assert.equal(tv.scene(), 'h1', 'عند الوقوف');
});

test('أ1+أ2 (متصفح): tv.html الحقيقية — النقرة اليسرى تنقل، والزر الأيمن يرجع ويمنع قائمة المتصفح', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const page = await context.newPage(), errors = [], external = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.route('**/*', async route => {
        const url = new URL(route.request().url());
        if (url.origin !== 'http://tv.test') { external.push(url.href); return route.abort('internetdisconnected'); }
        const file = path.resolve(root, decodeURIComponent(url.pathname.slice(1)));
        if (!file.startsWith(root + path.sep) || !fs.existsSync(file)) return route.fulfill({ status: 404, body: '' });
        await route.fulfill({ path: file });
    });
    try {
        await page.clock.install({ time: new Date('2026-12-06T12:00:00+03:00') }); await page.clock.resume();
        await page.goto('http://tv.test/tv.html');
        await page.waitForFunction(() => document.getElementById('clock')?.textContent);
        await page.evaluate(() => { window.__menu = []; window.addEventListener('contextmenu', e => window.__menu.push(e.defaultPrevented)); });
        const post = async m => { await page.evaluate(m => { window.tvTestSender ||= new BroadcastChannel('almahra-tv'); window.tvTestSender.postMessage(m); }, m); await page.waitForTimeout(80); };
        await post(B.tvSnapshot()); await post(B.payload());
        await page.waitForFunction(() => document.getElementById('reveal')?.dataset.scene === 'opening', null, { timeout: 10000 });
        await page.mouse.click(640, 360);
        await page.waitForFunction(() => document.getElementById('reveal').dataset.scene === 'h0', null, { timeout: 3000 })
            .catch(() => assert.fail('النقرة اليسرى في الافتتاح لم تنقل إلى h0'));
        await page.mouse.click(640, 360, { button: 'right' });
        await page.waitForFunction(() => document.getElementById('reveal').dataset.scene === 'opening', null, { timeout: 3000 })
            .catch(() => assert.fail('الزر الأيمن لم يرجع إلى الافتتاح'));
        assert.deepEqual(await page.evaluate(() => window.__menu), [true], 'قائمة المتصفح ممنوعة');
        assert.deepEqual(errors, []); assert.deepEqual(external, []);
    } finally { await context.close(); }
});

// =====================================================================================
// ب) قفل قسم السلوك في الحفظة الثانية (وضع المعلم)
// =====================================================================================
const TODAY = H.TODAY;   // 2026-11-22 الأحد
const S = id => 'programs/general/seasons/s1/students/' + id;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const strip = s => String(s || '').replace(/[\u064B-\u0652\u0670\u2066-\u2069\u200e\u200f\u061c]/g, '').replace(/\s+/g, ' ').trim();
const LOCK_LINE = 'السلوك مسجَّل اليوم';
const tEntry = (id, from, to, at = 1, extra = {}) => ({ [id]: { kind: 'new', grade: 'excellent', spec: { from, to }, rep: 1, points: 3, at, by: 'teacher-uid', heardBy: 't1', ...extra } });
const recorded = (criteria, entries = tEntry('e_t_1', [2, 6], [2, 8])) => ({ attended: true, hijri: 'وهمي', entries,
    ...(criteria ? { criteria, criteriaPoints: Object.values(criteria).reduce((a, b) => a + b, 0) } : {}) });
function list(mods = {}) {
    const l = H.students();
    for (const [id, m] of Object.entries(mods)) Object.assign(l[id], m);
    return l;
}
async function diagnose(h) {
    const st = await h.page.evaluate(() => ({ toast: document.getElementById('toastText')?.innerText || '', tt: document.getElementById('teacherToast')?.innerText || '' })).catch(e => ({ evalError: e.message }));
    const log = await h.fbLog().catch(() => []);
    return `الحال=${JSON.stringify(st)} أخطاء الصفحة=${JSON.stringify(h.errors.slice(0, 3))} آخر عمليات السحابة=${log.slice(-4).map(l => l.op + ':' + (l.path || (l.writes || []).map(w => w.type + ' ' + w.path).join(',')) + (l.result ? '=' + l.result : '')).join(' | ')}`;
}
async function teacherPage(seed = {}, opts = {}) {
    let h;
    try { h = await H.openPage(browser, { user: H.TEACHER_USER, seed: { teacherUser: true, ...seed }, ...opts }); }
    catch (_) { h = await H.openPage(browser, { user: H.TEACHER_USER, seed: { teacherUser: true, ...seed }, ...opts }); }
    await h.page.locator('#teacherHome').waitFor({ state: 'attached', timeout: 8000 }).catch(async () => assert.fail('صفحة المعلم لم تُفتح. ' + await diagnose(h)));
    await h.page.waitForTimeout(200);
    return h;
}
async function adminPage(seed = {}) {
    const h = await H.openPage(browser, { user: H.ADMIN_USER, seed, width: 1280, height: 900 });
    await h.page.waitForFunction(() => window.almahraPrograms?.getCurrentProgramId?.() === 'general' && window.almahraData?.isReady?.(), null, { timeout: 15000 });
    await h.page.locator('#loadingOverlay').waitFor({ state: 'hidden' }).catch(() => {});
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
async function grade(page, kind, label) {
    const b = page.locator(`#quick_${kind}_grades button`).filter({ hasText: new RegExp(`^\\s*${label}\\s*$`) }).first();
    assert.ok(await b.count(), `زر التقدير «${label}» غير موجود`);
    await b.click();
}
async function newTo(page, toSurah, toAyah, g = 'ممتاز') {
    await H.openSec(page, 'new');
    await setField(page, 'quick_new_toSurah', toSurah); await setField(page, 'quick_new_toAyah', toAyah); await grade(page, 'new', g);
    assert.equal(await H.confirmSec(page, 'new'), true, 'تأكيد الجديد');
}
async function review(page, from, to, g = 'جيد') {
    await H.openSec(page, 'review');
    for (const [id, v] of [['quick_review_fromSurah', from[0]], ['quick_review_fromAyah', from[1]], ['quick_review_toSurah', to[0]], ['quick_review_toAyah', to[1]]]) await setField(page, id, v);
    await grade(page, 'review', g);
    assert.equal(await H.confirmSec(page, 'review'), true, 'تأكيد المراجعة');
}
const dayOf = async (h, id, ds = TODAY) => (await h.doc(S(id)))?.history?.[ds];
// الحفظ كما في teacher-r4-local: يؤكّد السلوك إن كان له زر تأكيد (اليوم) ثم «حفظ»، ويجتاز ورقة «احفظ … فقط» إن ظهرت.
// زر تأكيد السلوك يُضغط فقط إن كان ظاهراً (اليوم يظهر؛ بعد البناء يغيب أو يُخفى في القفل).
async function confirmBehaviorIfShown(page) {
    const c = page.locator('#generalQuickSection [data-sec="behavior"] .tch-confirm').filter({ visible: true });
    if (await c.count() && await c.first().getAttribute('aria-pressed') !== 'true') { await c.first().click(); await page.waitForTimeout(60); }
}
async function save(h, id) {
    const before = JSON.stringify(await dayOf(h, id) || {});
    await H.openSec(h.page, 'behavior'); await confirmBehaviorIfShown(h.page);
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
// مفاتيح ما كُتب لمستند الطالب (مسطّحة بالنقاط) منذ موضع في السجل.
async function writtenKeys(h, id, from) {
    const keys = [], flat = (o, p) => { for (const [k, v] of Object.entries(o || {})) { const kk = p ? p + '.' + k : k; keys.push(kk); if (v && typeof v === 'object' && !Array.isArray(v) && !('__sentinel' in v)) flat(v, kk); } };
    for (const l of (await h.fbLog()).slice(from)) for (const w of l.writes || []) if (w.path === S(id) && l.result === 'ok') flat(w.data, '');
    return keys;
}
const criteriaKeys = keys => keys.filter(k => /(^|\.)criteria(Points)?($|\.)/.test(k));
// حال قسم السلوك في النافذة (بعد فتح القسم).
async function behaviorState(h) {
    await H.openSec(h.page, 'behavior');
    return h.page.evaluate(target => {
        const strip = s => String(s || '').replace(/[\u064B-\u0652\u0670\u2066-\u2069\u200e\u200f\u061c]/g, '').replace(/\s+/g, ' ').trim();
        const shown = e => !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden' && !e.closest('[hidden]');
        const dis = e => !!e && (e.disabled === true || e.getAttribute('aria-disabled') === 'true');
        const root = document.getElementById('generalQuickSection');
        const boxes = [...root.querySelectorAll('.crit-box')].filter(b => b.dataset.optin !== 'true');
        const t = strip(target);
        const line = [...root.querySelectorAll('*')].some(e => shown(e) && strip(e.innerText).includes(t) && ![...e.children].some(c => strip(c.innerText).includes(t)));
        const confirm = root.querySelector('[data-sec="behavior"] .tch-confirm');
        const btn = id => { const e = document.getElementById(id); return !e ? 'غائب' : dis(e) ? 'معطّل' : 'متاح'; };
        const hint = document.querySelector('#generalQuickFooter .tch-foot-hint');
        const disabled = boxes.filter(dis).length;
        return { خانات: !boxes.length ? 'لا خانات' : disabled === boxes.length ? 'كلها معطّلة' : disabled ? 'بعضها معطّل' : 'كلها متاحة',
            استوفى: btn('quickDisciplineAll'), السطر: line, زر_التأكيد: shown(confirm),
            checked: boxes.filter(b => b.checked).map(b => b.dataset.cid).sort(), التحضير: btn('quickDisciplineHome'),
            hint: shown(hint) ? strip(hint.innerText) : '' };
    }, LOCK_LINE);
}
const lockView = st => ({ خانات: st.خانات, استوفى: st.استوفى, السطر: st.السطر, زر_التأكيد: st.زر_التأكيد });
const LOCKED = { خانات: 'كلها معطّلة', استوفى: 'معطّل', السطر: true, زر_التأكيد: false };
const OPEN = { خانات: 'كلها متاحة', استوفى: 'متاح', السطر: false, زر_التأكيد: true };

test('ب1 الحفظة الثانية (criteria اليوم فيها سلوك): الخانات و«استوفى المعايير» معطّلة، سطر «السلوك مسجَّل اليوم»، بلا زر تأكيد، ولا «السلوك لم يُؤكَّد»', async () => {
    const h = await teacherPage({ list: list({ 1: { history: { [TODAY]: recorded({ early: 5, manners: 5 }) } } }) });
    try {
        await openQuick(h, 1);
        const st = await behaviorState(h);
        assert.deepEqual(lockView(st), LOCKED, 'القسم مقفل');
        assert.deepEqual(st.checked, ['early', 'manners'], 'الخانات تعرض المسجَّل');
        assert.equal(st.التحضير, 'متاح', 'زر التحضير المنزلي متاح (قرار Fable)');
        await newTo(h.page, 2, 12);
        const after = await behaviorState(h);
        assert.notEqual(after.hint, strip('السلوك لم يُؤكَّد'), 'behaviorDirty = false: لا «السلوك لم يُؤكَّد»');
        assert.deepEqual(h.errors, []);
    } finally { await h.close(); }
});

test('ب2 في القفل: «استوفى المعايير» برمجياً لا يغيّر شيئاً، والحفظ لا يرسل criteria ولا criteriaPoints، وتبقى قيمتهما كما قبله', async () => {
    const h = await teacherPage({ list: list({ 1: { history: { [TODAY]: recorded({ early: 5, manners: 5 }) } } }) });
    try {
        await openQuick(h, 1);
        const before = await behaviorState(h);
        await h.page.evaluate(() => fulfillGeneralCriteria());
        const pressed = await behaviorState(h);
        assert.deepEqual(pressed.checked, before.checked, '«استوفى المعايير» لا يغيّر الخانات');
        await newTo(h.page, 2, 12);
        const from = (await h.fbLog()).length;
        const day = await save(h, 1);
        assert.deepEqual(criteriaKeys(await writtenKeys(h, 1, from)), [], 'لا criteria ولا criteriaPoints في الكتابة');
        assert.deepEqual(day.criteria, { early: 5, manners: 5 }); assert.equal(day.criteriaPoints, 10);
    } finally { await h.close(); }
});

test('ب3 في القفل: الجديد والمراجعة يُحفظان ونقاطهما كالعادة؛ الفرق في نقاط اليوم = نقاط التسجيلات فقط', async () => {
    const h = await teacherPage({ list: list({ 1: { history: { [TODAY]: recorded({ early: 5, manners: 5 }) } } }) });
    try {
        await openQuick(h, 1);
        assert.deepEqual(lockView(await behaviorState(h)), LOCKED, 'شرط المثال: القسم مقفل');
        const before = await dayOf(h, 1);
        await newTo(h.page, 2, 12); await review(h.page, [2, 1], [2, 5]);
        const from = (await h.fbLog()).length;
        const day = await save(h, 1);
        const added = Object.entries(day.entries).filter(([k]) => !(k in before.entries)).map(([, e]) => e);
        assert.deepEqual(added.map(e => e.kind).sort(), ['new', 'review'], 'الجديد والمراجعة حُفظا');
        assert.ok(added.every(e => Number(e.points) > 0), 'نقاط التسجيلين محسوبة');
        const points = d => Object.values(d.entries).reduce((s, e) => s + (Number(e.points) || 0), 0) + (d.criteriaPoints || 0);
        assert.equal(Math.round((points(day) - points(before)) * 10), Math.round(added.reduce((s, e) => s + e.points, 0) * 10), 'الفرق = نقاط التسجيلات فقط');
        assert.deepEqual(day.criteria, before.criteria); assert.equal(day.criteriaPoints, before.criteriaPoints);
        assert.deepEqual(criteriaKeys(await writtenKeys(h, 1, from)), []);
    } finally { await h.close(); }
});

test('ب4 في القفل والتحضير مختار دون الحد في الحفظة الأولى ثم بلغه بالثانية ⇒ criteria.homeprep يُحدَّث ويُرسل كما اليوم، وبقية السلوك كما هو، وزر التحضير متاح', async () => {
    const day0 = recorded({ homeprep: 0, early: 5 }, tEntry('e_t_1', [2, 6], [2, 6]));
    const h = await teacherPage({ list: list({ 1: { history: { [TODAY]: day0 } } }) });
    try {
        await openQuick(h, 1);
        const st = await behaviorState(h);
        assert.deepEqual(lockView(st), LOCKED, 'شرط المثال: القسم مقفل (early سلوك)');
        assert.equal(st.التحضير, 'متاح', 'زر التحضير المنزلي متاح');
        // حدّ الابتدائي: جديد 8 أسطر ومراجعة وجه (15 سطراً) في اليوم؛ الحفظة الأولى (2:6) دونه، والثانية تبلغه.
        await newTo(h.page, 2, 16); await review(h.page, [2, 1], [2, 16]);
        const from = (await h.fbLog()).length;
        const day = await save(h, 1);
        assert.deepEqual(day.criteria, { homeprep: 10, early: 5 }, 'التحضير بلغ الحد ⇒ 10، والسلوك كما هو');
        assert.equal(day.criteriaPoints, 15);
        assert.ok(criteriaKeys(await writtenKeys(h, 1, from)).length > 0, 'criteria أُرسل (التحديث الآلي للتحضير باقٍ)');
    } finally { await h.close(); }
});

test('ب5 طالب سُجّل له التحضير المنزلي وحده (criteria = {homeprep}) ⇒ قسم السلوك مفتوح', async () => {
    const h = await teacherPage({ list: list({ 1: { history: { [TODAY]: recorded({ early: 5 }) } }, 5: { history: { [TODAY]: recorded({ homeprep: 10 }) } } }) });
    try {
        await openQuick(h, 1);
        assert.deepEqual(lockView(await behaviorState(h)), LOCKED, 'ضابط: سلوك مسجَّل (early) ⇒ مقفل');
        await openQuick(h, 5);
        assert.deepEqual(lockView(await behaviorState(h)), OPEN, 'التحضير وحده ليس سلوكاً مسجَّلاً');
    } finally { await h.close(); }
});

test('ب6 (يبقى) الحفظة الأولى (لا criteria لليوم): الخانات تعمل و«استوفى المعايير» يعمل كما اليوم', async () => {
    const h = await teacherPage();
    try {
        await openQuick(h, 1);
        const st = await behaviorState(h);
        assert.deepEqual(lockView(st), OPEN);
        assert.deepEqual(st.checked, []);
        await h.page.locator('#quickDisciplineAll').click();
        assert.deepEqual((await behaviorState(h)).checked, ['early', 'engage', 'manners', 'neat', 'uniform'], '«استوفى المعايير» يعلّم الإيجابية');
    } finally { await h.close(); }
});

test('ب7 مسودة المعلم (draft.behavior) تُتجاهل حين القسم مقفل', async () => {
    const h = await teacherPage({ list: list({ 1: { history: { [TODAY]: recorded({ early: 5, manners: 5 }) } } }) });
    try {
        await h.page.evaluate(today => {
            const draft = { id: 1, sid: 'sid-1', day: today, seasonId: 's1', teacherId: 't1', savedAt: Date.now(), todayCount: 1,
                confirmed: { new: false, review: true, behavior: true }, review: { values: ['2', '1', '2', '5'], grade: 'good' }, behavior: { selection: { uniform: 3 } } };
            localStorage.setItem('almahra_teacher_draft_v1', JSON.stringify({ teacherId: 't1', seasonId: 's1', day: today, students: { '1:sid-1': draft } }));
        }, TODAY);
        await openQuick(h, 1);
        const st = await behaviorState(h);
        assert.deepEqual(st.checked, ['early', 'manners'], 'الخانات من السجل لا من المسودة');
        assert.deepEqual(lockView(st), LOCKED);
        assert.equal(await H.secConfirmed(h.page, 'review'), true, 'المراجعة من المسودة تُسترجع كما اليوم');
    } finally { await h.close(); }
});

test('ب8 (يبقى) التراجع بلا تعديل: لم يبقَ تسجيل ⇒ يُحذف criteria فيرجع القسم مفتوحاً؛ بقي تسجيل ⇒ يبقى السلوك المسجَّل (شرط القفل قائم)', async () => {
    assert.equal(source('undoLastGeneralEntry', html()), source('undoLastGeneralEntry', base), 'undoLastGeneralEntry بلا تغيير');
    const two = { ...tEntry('e_t_1', [2, 6], [2, 8], 1), ...tEntry('e_t_2', [2, 9], [2, 10], 2) };
    const h = await teacherPage({ list: list({ 1: { history: { [TODAY]: recorded({ early: 5 }) } }, 5: { history: { [TODAY]: recorded({ early: 5 }, two) } } }) });
    const undo = async id => {
        const count = async () => Object.keys((await dayOf(h, id))?.entries || {}).length;
        const n = await count();
        await openQuick(h, id);
        await h.page.locator('#quickTodayBox button').filter({ hasText: 'تراجع' }).first().click();
        for (let i = 0; i < 30; i++) { await sleep(150); if (await count() < n) { await sleep(300); return dayOf(h, id); } }
        assert.fail(`التراجع للطالب ${id} لم يحذف تسجيلاً. ${await diagnose(h)}`);
    };
    try {
        const one = await undo(1);
        assert.ok(!one || !('criteria' in one), 'لا تسجيل باقٍ ⇒ criteria محذوف');
        await openQuick(h, 1);
        assert.deepEqual(lockView(await behaviorState(h)), OPEN, 'القسم مفتوح بعد التراجع');
        const rest = await undo(5);
        assert.equal(Object.keys(rest.entries).length, 1);
        assert.deepEqual(rest.criteria, { early: 5 }, 'بقي تسجيل ⇒ السلوك المسجَّل باقٍ');
    } finally { await h.close(); }
});

test('ب9 (يبقى) نافذة المشرف للطالب نفسه بلا قفل', async () => {
    const h = await adminPage({ list: list({ 1: { history: { [TODAY]: recorded({ early: 5, manners: 5 }) } } }) });
    try {
        await H.openAch(h, 1);
        const st = await h.page.evaluate(target => {
            const strip = s => String(s || '').replace(/[\u064B-\u0652\u0670\u2066-\u2069\u200e\u200f\u061c]/g, '').replace(/\s+/g, ' ').trim();
            const root = document.getElementById('generalQuickSection');
            const boxes = [...root.querySelectorAll('.crit-box')].filter(b => b.dataset.optin !== 'true');
            const all = document.getElementById('generalCriteriaAllBtn');
            return { boxes: boxes.length, disabled: boxes.filter(b => b.disabled).length, checked: boxes.filter(b => b.checked).map(b => b.dataset.cid).sort(),
                all: !!all && !all.disabled && all.getAttribute('aria-disabled') !== 'true', line: strip(root.innerText).includes(strip(target)) };
        }, LOCK_LINE);
        assert.ok(st.boxes > 0);
        assert.deepEqual({ disabled: st.disabled, checked: st.checked, all: st.all, line: st.line }, { disabled: 0, checked: ['early', 'manners'], all: true, line: false });
    } finally { await h.close(); }
});

test('ب10 يوم فائت: الشرط نفسه على يومه (اليوم بلا سلوك مفتوح، والفائت المسجَّل سلوكه مقفل)', async () => {
    const MISSED = '2026-11-23', NOW = '2026-11-24';   // الاثنين المسجَّل، والثلاثاء اليوم
    const fakeToday = `(() => { const Base = window.Date; window.Date = class extends Base {
        constructor(...a) { super(...(a.length ? a : ['${NOW}T09:00:00Z'])); } static now() { return new Base('${NOW}T09:00:00Z').getTime(); } }; })();`;
    const h = await teacherPage({ list: list({ 1: { history: { [MISSED]: recorded({ early: 5 }) } } }) }, { initScripts: [fakeToday] });
    try {
        assert.equal(await h.page.evaluate(() => todayStr), NOW);
        await openQuick(h, 1);
        assert.deepEqual(lockView(await behaviorState(h)), OPEN, 'اليوم (بلا سجل) مفتوح');
        await h.page.evaluate(d => selectGeneralQuickDate(d), MISSED);
        await h.page.waitForTimeout(150);
        assert.equal(await h.page.evaluate(() => generalQuickEntry.dateStr), MISSED, 'النافذة على اليوم الفائت');
        assert.deepEqual(lockView(await behaviorState(h)), LOCKED, 'اليوم الفائت المسجَّل سلوكه ⇒ مقفل');
    } finally { await h.close(); }
});

// =====================================================================================
// ج) «ترقبوا» من الأربعاء (اللقطة في index.html وشريحة tv.js)
// =====================================================================================
const REVEALED_PREV = { [WEEK + '|asr']: { seconds: 9 }, [WEEK + '|maghrib']: { seconds: 9 } };
const STAGE_NAME = { asr: 'مرحلة وهمية أولى', maghrib: 'مرحلة وهمية ثانية' };
const THIS_WEEK = '2026-12-06', THIS_LABEL = '6 – 9 ديسمبر 2026';
const slidesOf = st => tvjs().makeSlides({ stages: [st] }, st.period);
function assertTeaser(snapshot, weekLabel, label) {
    for (const st of snapshot.stages) {
        assert.deepEqual(st.revealPending, { stageName: STAGE_NAME[st.period], weekLabel }, label + ' ' + st.period);
        const slides = slidesOf(st);
        assert.ok(slides.some(s => s.kind === 'revealTeaser'), label + ': شريحة «ترقبوا»');
        assert.ok(!slides.some(s => s.kind === 'weekKnights'), label + ': لا شريحة فرسان بأسماء');
        assert.doesNotMatch(JSON.stringify(slides.find(s => s.kind === 'revealTeaser')), /طالب وهمي/, label + ': لا اسم');
    }
}

test('ج1 من الأربعاء إلى السبت بلا علامة لأسبوع اليوم ⇒ revealPending لأسبوع اليوم بلا سطور ولا تجميد، و«ترقبوا» مكان فرسان الأسبوع السابق المعلَنين', () => {
    for (const today of ['2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12']) {
        const h = B.admin({ today, revealed: REVEALED_PREV });
        const frozen = JSON.stringify(h.state.season.frozenWeeks), log = JSON.stringify(h.state.season.weekKnightsLog);
        assertTeaser(h.snapshot(), THIS_LABEL, today);
        assert.equal(JSON.stringify(h.state.season.frozenWeeks), frozen, today + ': لا تجميد'); assert.equal(JSON.stringify(h.state.season.weekKnightsLog), log, today + ': لا سطور');
        assert.deepEqual(h.state.writes, []);
    }
    // الخميس بعد أن جمّد المشرف أسبوع اليوم وقُفلت سطوره (يقع فعلاً من الخميس): «ترقبوا» كما هي بلا أسماء.
    const h = B.admin({ today: '2026-12-10', revealed: REVEALED_PREV, frozen: { [WEEK]: { seconds: 1 }, [THIS_WEEK]: { seconds: 3 } }, rows: [...B.weekRows(), ...B.weekRows(THIS_WEEK)] });
    assertTeaser(h.snapshot(), THIS_LABEL, 'الخميس بعد التجميد');
});

test('ج2 (يبقى) الأحد إلى الثلاثاء والأسبوع الماضي محسوم غير مُعلن ⇒ «ترقبوا» للأسبوع الماضي كما اليوم', () => {
    for (const today of ['2026-12-06', '2026-12-07', '2026-12-08']) assertTeaser(B.admin({ today }).snapshot(), LABEL, today);
});

test('ج3 (يبقى) الأحد إلى الثلاثاء بعد الإعلان ⇒ شريحة الفرسان بأسمائهم كما اليوم', () => {
    for (const today of ['2026-12-06', '2026-12-07', '2026-12-08']) {
        for (const st of B.admin({ today, revealed: REVEALED_PREV }).snapshot().stages) {
            assert.equal(st.revealPending, undefined, today);
            const knights = slidesOf(st).find(s => s.kind === 'weekKnights');
            assert.ok(knights, today + ' ' + st.period + ': شريحة الفرسان');
            assert.match(JSON.stringify(knights), st.period === 'asr' ? new RegExp(name(20)) : new RegExp(name(62)));
        }
    }
});

test('ج4 صباح الأحد قبل التجميد (أول لقطة) ⇒ «ترقبوا» للأسبوع الماضي لا أسماء الأسبوع الأقدم', () => {
    const OLD = '2026-11-22';
    const h = B.admin({ today: '2026-12-06', frozen: { [OLD]: { seconds: 1 } }, rows: B.weekRows(OLD),
        revealed: { [OLD + '|asr']: { seconds: 9 }, [OLD + '|maghrib']: { seconds: 9 } } });
    assert.equal(h.call('knightsDisplayWeekStart()'), OLD, 'شرط المثال: أسبوع العرض ما زال الأقدم');
    assertTeaser(h.snapshot(), LABEL, 'الأحد قبل التجميد');
});

test('ج5 (يبقى) زر «ابدأ إعلان الفرسان» لا يظهر لأسبوع اليوم قبل الأحد (يحتاج السطور المقفلة كما اليوم)', () => {
    for (const [today, extra] of [['2026-12-09', {}], ['2026-12-10', { frozen: { [WEEK]: { seconds: 1 }, [THIS_WEEK]: { seconds: 3 } }, rows: [...B.weekRows(), ...B.weekRows(THIS_WEEK)] }]]) {
        const h = B.admin({ today, revealed: REVEALED_PREV, ...extra });
        h.connect('asr'); h.call('renderGeneralTvReveal()');
        assert.equal(h.element('tvRevealStart').hidden, true, today + ': لا «ابدأ»');
        assert.equal(copy(h.call("buildKnightsReveal('asr')")).message.weekStart, WEEK, today + ': الإعلان لأسبوع العرض المقفل وحده');
    }
});

test('ج6 (يبقى) مصادر الحسم والتجميد والقفل مطابقة حرفياً لـ8da66c1، ورسالة ولي الأمر ما زالت تعرف weekIsFrozen', () => {
    const now = require('./helpers/near-audit.cjs').beforeNear(html());
    for (const n of ['ensureWeekKnightsFrozen', 'knightsEndedWeeks', 'lockWeekRows', 'lockKnightsForMessage', 'knightsDisplayWeekStart', 'getLockedWeekKnights',
        'buildWeekKnightsRow', 'rankHalaqaWeekKnights', 'knightsFreezeRow', 'knightsStoredSeason', 'knightsPreviousWeekStart', 'unfreezeHalaqaWeek', 'checkWeekKnightsOnLoad'])
        assert.equal(source(n, now), source(n, base), n);
    assert.match(source('sendGeneralWeeklyMessage', now), /weekIsFrozen: !!frozen\.frozenWeeks\?\.\[week\.startStr\]/);
});

test('ج7 أسبوع إجازة كاملة (بلا أيام دراسة) ⇒ لا revealPending من الأربعاء', () => {
    // ضابط: أسبوع دراسي عادي ⇒ «ترقبوا» من الأربعاء (ج1)؛ بدونه يخضرّ هذا المثال بلا معنى.
    assertTeaser(B.admin({ today: '2026-12-09', revealed: REVEALED_PREV }).snapshot(), THIS_LABEL, 'ضابط');
    const holiday = [{ from: '2026-12-06', to: '2026-12-12', name: 'إجازة وهمية', kind: 'official' }];
    for (const today of ['2026-12-09', '2026-12-10']) {
        for (const st of B.admin({ today, revealed: REVEALED_PREV, calendar: holiday }).snapshot().stages)
            assert.equal(st.revealPending, undefined, today + ' ' + st.period);
    }
});

// =====================================================================================
// د) نقل الزر ولوحة التشغيل إلى الرئيسية (index.html)
// =====================================================================================
function block(id, text) {
    const at = text.indexOf(`id="${id}"`); assert.ok(at >= 0, id);
    const start = text.lastIndexOf('<', at), tag = /^<(\w+)/.exec(text.slice(start))[1];
    const re = new RegExp(`<${tag}\\b|</${tag}>`, 'g'); re.lastIndex = start;
    let depth = 0;
    for (let m; (m = re.exec(text));) { depth += m[0][1] === '/' ? -1 : 1; if (!depth) return text.slice(start, m.index + m[0].length); }
    throw Error('غير مغلق: ' + id);
}
const PANEL_IDS = ['tvRevealTitle', 'tvRevealStart', 'tvRevealNext', 'tvRevealReplay', 'tvRevealAgain', 'tvRevealHint', 'tvRevealVouchers'];
const OPEN_TV_LINE = 'افتح شاشة العرض ليظهر زر إعلان الفرسان';

test('د1 #generalTvReveal بمحتواه وأزراره بالمعرّفات نفسها داخل #generalHome قبل #generalTodayCard، وليس داخل #page-settings', () => {
    const now = html(), home = block('generalHome', now), settings = block('page-settings', now);
    assert.ok(home.includes('id="generalTvReveal"'), 'اللوحة داخل #generalHome');
    assert.ok(home.indexOf('id="generalTvReveal"') < home.indexOf('id="generalTodayCard"'), 'قبل #generalTodayCard');
    assert.ok(!settings.includes('id="generalTvReveal"'), 'ليست في #page-settings');
    const panel = block('generalTvReveal', now);
    for (const id of PANEL_IDS) assert.ok(panel.includes(`id="${id}"`), id);
    assert.equal(now.split('id="generalTvReveal"').length, 2, 'لوحة واحدة');
    // المحتوى نفسه (الأزرار ونصوصها وأوامرها) كما في 8da66c1.
    const norm = s => s.replace(/\s+/g, ' ');
    assert.equal(norm(panel), norm(block('generalTvReveal', base)), 'المحتوى بلا تغيير');
});

const KNIGHT_ROW = B.row('a1', 1, 'asr', [B.nominee(1, 2, 500, true, '2026-11-15'), B.nominee(5, 1, 300, true, '2026-11-15')], 1, '2026-11-15');
function homeSeed(extra = {}) {
    const season = H.seedDocs()['programs/general/seasons/s1'];
    season.weekKnightsLog = { ['s1|' + KNIGHT_ROW.key]: KNIGHT_ROW };
    return { extraDocs: { 'programs/general/seasons/s1': season },
        settingsExtra: { tvReveal: { holdSeconds: 60, sound: false, sponsors: [{ name: 'داعم وهمي', logo: '', value: 10 }] } }, ...extra };
}
const homeState = page => page.evaluate(([lineText, ids]) => {
    const strip = s => String(s || '').replace(/[\u064B-\u0652\u0670\u2066-\u2069\u200e\u200f\u061c]/g, '').replace(/\s+/g, ' ').trim();
    const shown = e => !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden' && !e.closest('[hidden]');
    const home = document.getElementById('generalHome'), panel = document.getElementById('generalTvReveal');
    const t = strip(lineText);
    const lines = [...document.querySelectorAll('body *')].filter(e => shown(e) && strip(e.innerText).includes(t) && ![...e.children].some(c => strip(c.innerText).includes(t)));
    return { الرئيسية_نشطة: !!document.getElementById('page-home')?.classList.contains('active'), اللوحة_ظاهرة: shown(panel), اللوحة_في_الرئيسية: !!panel?.closest('#generalHome'),
        السطر: lines.length, السطر_في_الرئيسية: lines.length === 1 && !!lines[0].closest('#generalHome'),
        الأزرار: Object.fromEntries(ids.map(id => [id, shown(document.getElementById(id))])), القسائم: strip(document.getElementById('tvRevealVouchers')?.innerText || '') };
}, [OPEN_TV_LINE, ['tvRevealStart', 'tvRevealNext', 'tvRevealReplay', 'tvRevealAgain']]);

test('د2 الشاشة غير موصولة: اللوحة مخفية، وسطر واحد في الرئيسية «افتح شاشة العرض ليظهر زر إعلان الفرسان» للمشرف', async () => {
    const h = await adminPage(homeSeed());
    try {
        await h.page.waitForFunction(t => document.getElementById('generalHome')?.innerText.includes(t), OPEN_TV_LINE, { timeout: 7000 }).catch(() => {});
        const st = await homeState(h.page);
        assert.deepEqual({ نشطة: st.الرئيسية_نشطة, اللوحة: st.اللوحة_ظاهرة, السطر: st.السطر, في_الرئيسية: st.السطر_في_الرئيسية },
            { نشطة: true, اللوحة: false, السطر: 1, في_الرئيسية: true });
        assert.deepEqual(h.errors, []);
    } finally { await h.close(); }
});

test('د3 الشاشة موصولة وفترة معروفة ⇒ اللوحة في الرئيسية و«ابدأ» و«التالي» و«أعد» تعمل كما اليوم؛ سطر القسائم للمشرف', async () => {
    const h = await adminPage(homeSeed());
    try {
        await h.page.evaluate(() => {
            window.__tvGot = [];
            window.__tv = new BroadcastChannel('almahra-tv'); window.__tv.onmessage = e => window.__tvGot.push(e.data);
            window.__tv.postMessage({ type: 'hello', period: 'asr', reveal: false, prayer: false });
        });
        await h.page.waitForFunction(() => { const p = document.getElementById('generalTvReveal'); return p && !p.hidden && p.getClientRects().length > 0; }, null, { timeout: 8000 }).catch(() => {});
        const st = await homeState(h.page);
        assert.deepEqual({ نشطة: st.الرئيسية_نشطة, ظاهرة: st.اللوحة_ظاهرة, في_الرئيسية: st.اللوحة_في_الرئيسية, السطر: st.السطر, الأزرار: st.الأزرار },
            { نشطة: true, ظاهرة: true, في_الرئيسية: true, السطر: 0, الأزرار: { tvRevealStart: true, tvRevealNext: false, tvRevealReplay: false, tvRevealAgain: false } });
        assert.match(st.القسائم, /داعم وهمي/, 'سطر القسائم للمشرف'); assert.doesNotMatch(st.القسائم, /10/, 'بلا قيمة القسيمة');
        const types = () => h.page.evaluate(() => window.__tvGot.map(m => m.type).filter(t => /^reveal/.test(t)));
        await h.page.locator('#tvRevealStart').click(); await h.page.waitForTimeout(200);
        assert.deepEqual(await types(), ['revealStart']);
        assert.deepEqual((await homeState(h.page)).الأزرار, { tvRevealStart: false, tvRevealNext: true, tvRevealReplay: true, tvRevealAgain: false });
        await h.page.locator('#tvRevealNext').click(); await h.page.locator('#tvRevealReplay').click(); await h.page.waitForTimeout(200);
        assert.deepEqual(await types(), ['revealStart', 'revealNext', 'revealReplay']);
        assert.deepEqual(h.errors, []);
    } finally { await h.close(); }
});

test('د4 (يبقى) إعدادات الإعلان (المدة، الصوت، الداعمون، القسيمة) في صفحة الإعدادات وتُحفظ وتُقرأ كما اليوم', () => {
    const now = html();
    const card = now.slice(now.indexOf('<h3 class="font-black text-lg mb-4">📺 شاشة العرض</h3>'));
    assert.ok(card.length < now.length, 'بطاقة «📺 شاشة العرض»');
    const end = card.indexOf('` : \'\'}');
    for (const id of ['psTvRevealHold', 'psTvRevealSound', 'psTvSponsorName_', 'psTvSponsorLogo_', 'psTvSponsorValue_']) assert.ok(card.slice(0, end).includes('id="' + id), id);
    assert.ok(!block('generalHome', now).includes('psTvReveal'), 'حقول الإعدادات ليست في الرئيسية');
    for (const n of ['readGeneralTvReveal', 'tvRevealSettings']) assert.equal(source(n, now), source(n, base), n);
    assert.match(source('saveProgramSettings', now), /tvReveal = readGeneralTvReveal\(\)/);
});

test('د5 وضع المعلم: لا لوحة ولا سطر (الصفحة الرئيسية محذوفة له)', async () => {
    const h = await teacherPage(homeSeed());
    try {
        const st = await h.page.evaluate(t => ({ panel: !!document.getElementById('generalTvReveal'), home: !!document.getElementById('page-home'),
            line: document.body.innerText.includes(t) }), OPEN_TV_LINE);
        assert.deepEqual(st, { panel: false, home: false, line: false });
    } finally { await h.close(); }
    // ضابط: غياب اللوحة عن المعلم سببه أنها في #page-home (المحذوفة له)، لا مصادفة الإعدادات.
    assert.ok(block('page-home', html()).includes('id="generalTvReveal"'), 'ضابط: اللوحة داخل #page-home');
});

// =====================================================================================
// هـ) رسالة ولي الأمر (sendGeneralWeeklyMessage ← buildGeneralWeeklyMessage)
// =====================================================================================
const MOTIVATION = 'اسمع له كل يوم وشجّعه، فكل حرف يحفظه في ميزان حسناتك.';
const SIGNATURE = 'برنامج الحوافز — جمعية أفضلكم';
const BAQ = B.QURAN.titles[1].replace('سُورَةُ ', '');   // كما يعرضها البرنامج اليوم (العنوان المشكول بلا «سورة»)
const MSG_SETTINGS = { points: { attendance: 5, newMemorization: 3, review: 1 }, workingDays: [0, 1, 2, 3],
    stages: [{ id: 'primary', name: 'ابتدائي', period: 'asr' }], halaqas: [{ id: 'a', name: 'حلقة وهمية', teacherId: 't', stageId: 'primary', active: true }],
    teachers: [{ id: 't', name: 'معلم وهمي' }], grades: [{ id: 'excellent', name: 'ممتاز', percent: 100 }, { id: 'good', name: 'جيد', percent: 50 }],
    kindMult: { newMemorization: 3, review: 1 }, criteria: [{ id: 'homeprep', name: 'التحضير المنزلي', points: 10, enabled: true, optIn: true }],
    absence: [{ id: 'excused', name: 'بعذر' }, { id: 'unexcused', name: 'بغير عذر' }] };
const me = (kind, from, to, points, at, g = 'excellent') => ({ kind, grade: g, spec: { from, to }, points, rep: 1, at, by: 'fake-admin' });
const NAMES = { 1: 'طالب وهمي', 2: 'طالب ثان وهمي', 3: 'طالب ثالث وهمي', 9: 'زميل وهمي' };
const mStudent = (id, history) => ({ id, sid: 'sid-' + id, name: NAMES[id], halaqaId: 'a', joinedOn: '2026-11-01', parentPhone: '', history });
// الطالب 1 (المثال المعتمد): جديد مقطعان البقرة 1–16 ثم 17–29، مراجعة 60 سطراً، حضر 4 من 4، نقاط الأسبوع 38، الموسم 412، تحضير 2.
function historyOne({ absentWed = false } = {}) {
    return { '2026-11-22': { attended: true, entries: { p: me('new', [1, 1], [1, 7], 369, 1) } },
        '2026-11-29': { attended: true, entries: { n1: me('new', [2, 1], [2, 16], 6, 1) } },
        '2026-11-30': { attended: true, entries: { n2: me('new', [2, 17], [2, 29], 6, 2) }, criteria: { homeprep: 2 }, criteriaPoints: 2 },
        '2026-12-01': { attended: true, entries: { r1: me('review', [2, 6], [2, 37], 4, 3, 'good') } },
        '2026-12-02': absentWed ? { attended: false, absence: 'unexcused' } : { attended: true } };
}
const HIST_TWO = { '2026-11-29': { attended: true, entries: { n1: me('new', [2, 1], [2, 16], 6, 1) } },
    '2026-11-30': { attended: true, entries: { r1: me('review', [2, 6], [2, 37], 4, 2, 'good') } }, '2026-12-01': { attended: true }, '2026-12-02': { attended: true } };
const HIST_THREE = Object.fromEntries(['2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02'].map(d => [d, { attended: true }]));
function knightRow(week, { n = 1, knights = [[1, 1]], homePrep = { 1: 20, 2: 0, 3: 0 }, nominations = 3 } = {}) {
    const end = { '2026-11-22': '2026-11-25', '2026-11-29': '2026-12-02', '2026-12-06': '2026-12-09' }[week];
    const days = [0, 1, 2, 3].map(i => { const d = new Date(week + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + i); return d.toISOString().slice(0, 10); });
    const ids = [...new Set(knights.map(k => k[0]))];
    return { key: week + '|a', v: 1, weekStart: week, weekEnd: end, halaqaId: 'a', halaqaName: 'حلقة وهمية', teacherName: 'معلم وهمي', halaqaOrder: 0,
        stageId: 'primary', stageName: 'ابتدائي', period: 'asr', n, homePrepPointsTenths: homePrep,
        nominees: ids.map(id => ({ id, name: NAMES[id], nominations: days.slice(0, id === 1 ? nominations : 1), attendance: { schoolDays: 4, present: 4 }, eligible: true,
            rank: knights.find(k => k[0] === id)[1], reasons: [], weekPointsTenths: 380 })),
        knights: knights.map(([id, rank]) => ({ id, name: NAMES[id], rank, weekPointsTenths: 380 })), rejectedApprovals: [], steps: [], lockedAt: { seconds: 2, nanoseconds: 0 } };
}
function mSeason(rows, frozen) {
    return { termStart: '2026-11-01', termEnd: '2027-01-31', calendar: [], frozenWeeks: Object.fromEntries(frozen.map(w => [w, { seconds: 1, nanoseconds: 0 }])),
        weekKnightsLog: Object.fromEntries(rows.map(r => ['s1|' + r.key, r])) };
}
async function previousWeekMessage(id, { absentWed = false, row = knightRow(WEEK) } = {}) {
    const m = B.messageHarness({ today: '2026-12-06', settings: MSG_SETTINGS, season: mSeason([row], ['2026-11-22', WEEK]),
        students: [mStudent(1, historyOne({ absentWed })), mStudent(2, copy(HIST_TWO)), mStudent(3, copy(HIST_THREE))] });
    return { m, msg: await m.send(id) };
}
const message = lines => lines.join('\n');
const expectedOne = ({ attendance, week, season }) => message(['السلام عليكم ورحمة الله وبركاته', 'تقرير طالب وهمي — أسبوع 29 نوفمبر إلى 2 ديسمبر', '',
    `📖 الحفظ الجديد: من ${BAQ} (1) إلى ${BAQ} (29) — 51 سطراً`, '🔁 المراجعة: 60 سطراً', attendance, `⭐ نقاط الأسبوع: ${week} — نقاط الموسم: ${season}`, '',
    '🏆 فارس حلقته للأسبوع', '🏅 فارس اليوم: 3 أيام من 4', '🏠 التحضير المنزلي: نقطتان', '', MOTIVATION, '', SIGNATURE]);

test('هـ1 المثال المعتمد حرفياً: بلا غياب ⇒ بلا قوس؛ وغياب يوم بغير عذر ⇒ «(غاب يوماً بغير عذر)»', async () => {
    // سلامة البيانات من الميزان الحقيقي ودالة الموسم نفسها (لا من النص المنتظر).
    const lines = (a, b, c, d) => Math.round(B.QuranMeasure.measure({ spec: { from: [a, b], to: [c, d] } }).lines * 10) / 10;
    assert.equal(lines(2, 1, 2, 16) + lines(2, 17, 2, 29), 51); assert.equal(lines(2, 6, 2, 37), 60);
    assert.equal(BAQ, 'البَقَرَةِ');
    const { m, msg } = await previousWeekMessage(1);
    assert.equal(m.call('getCumulativeStats(students[0]).tripPoints'), 412, 'نقاط الموسم = getCumulativeStats(student).tripPoints');
    assert.equal(msg, expectedOne({ attendance: '📅 الحضور: 4 من 4 أيام', week: 38, season: 412 }));
    // غياب الأربعاء بغير عذر: الحضور من الأيام المسجَّلة 3 من 4 (البطاقة كتبت «4 من 5» مثالاً؛ الأسبوع الدراسي هنا 4 أيام)، والنقاط بلا نقاط حضوره.
    const absent = await previousWeekMessage(1, { absentWed: true });
    assert.equal(absent.msg, expectedOne({ attendance: '📅 الحضور: 3 من 4 أيام (غاب يوماً بغير عذر)', week: 33, season: 407 }));
});

test('هـ2 طالب بلا فرسان وتحضير 0 ⇒ لا 🏆 ولا 🏅، و«🏠 التحضير المنزلي: 0 نقطة»', async () => {
    const { msg } = await previousWeekMessage(2);
    assert.equal(msg, message(['السلام عليكم ورحمة الله وبركاته', 'تقرير طالب ثان وهمي — أسبوع 29 نوفمبر إلى 2 ديسمبر', '',
        `📖 الحفظ الجديد: من ${BAQ} (1) إلى ${BAQ} (16) — 21 سطراً`, '🔁 المراجعة: 60 سطراً', '📅 الحضور: 4 من 4 أيام', '⭐ نقاط الأسبوع: 30 — نقاط الموسم: 30', '',
        '🏠 التحضير المنزلي: 0 نقطة', '', MOTIVATION, '', SIGNATURE]));
});

test('هـ3 أسبوع غير مجمَّد («الحالي حتى اليوم» الأحد إلى الأربعاء) ⇒ لا «الفرسان يُحسمون الأربعاء»، لا 🏆 ولا 🏅، والتحضير من السجل', async () => {
    const history = { '2026-11-22': { attended: true, entries: { p: me('new', [1, 1], [1, 7], 369, 1) } },
        '2026-11-29': { attended: true, entries: { n1: me('new', [2, 1], [2, 16], 6, 1) }, criteria: { homeprep: 10 }, criteriaPoints: 10 },
        '2026-11-30': { attended: true, criteria: { homeprep: 0 }, criteriaPoints: 0 }, '2026-12-01': { attended: true } };
    // سطر الأسبوع الماضي المجمَّد فيه الطالب فارساً وتحضيره 5: لا يتسرّب إلى رسالة الأسبوع الحالي.
    const old = knightRow('2026-11-22', { homePrep: { 1: 50 } });
    const m = B.messageHarness({ today: '2026-12-01', week: 'current', settings: MSG_SETTINGS, season: mSeason([old], ['2026-11-22']), students: [mStudent(1, history)] });
    const msg = await m.send(1);
    assert.ok(!msg.includes('يُحسمون'), 'لا سطر «الفرسان يُحسمون الأربعاء»:\n' + msg);
    assert.ok(!msg.includes('🏆') && !msg.includes('🏅'), 'لا فرسان قبل الحسم:\n' + msg);
    assert.ok(msg.split('\n').includes('🏠 التحضير المنزلي: 10 نقاط'), 'التحضير من السجل (10+0 بصيغة buildWeekKnightsRow):\n' + msg);
});

test('هـ4 لا تسجيل جديد ⇒ «📖 الحفظ الجديد: لا تسجيل هذا الأسبوع»؛ لا مراجعة ⇒ «🔁 المراجعة: لا مراجعة هذا الأسبوع»', async () => {
    const { msg } = await previousWeekMessage(3);
    const lines = msg.split('\n');
    assert.ok(lines.includes('📖 الحفظ الجديد: لا تسجيل هذا الأسبوع'), msg);
    assert.ok(lines.includes('🔁 المراجعة: لا مراجعة هذا الأسبوع'), msg);
});

test('هـ5 (يبقى) الرتبة حين knightsPerHalaqa > 1 ⇒ «🏆 فارس حلقته للأسبوع: الثاني»، والمشترك «(مشترك)» كما اليوم', async () => {
    const second = await previousWeekMessage(1, { row: knightRow(WEEK, { n: 2, knights: [[9, 1], [1, 2]] }) });
    assert.ok(second.msg.split('\n').includes('🏆 فارس حلقته للأسبوع: الثاني'), second.msg);
    const shared = await previousWeekMessage(1, { row: knightRow(WEEK, { n: 2, knights: [[9, 1], [1, 1]] }) });
    assert.ok(shared.msg.split('\n').includes('🏆 فارس حلقته للأسبوع: الأول (مشترك)'), shared.msg);
});

test('هـ6 لا أرقام هندية في الرسالة كلها', async () => {
    for (const id of [1, 2, 3]) { const { msg } = await previousWeekMessage(id); assert.doesNotMatch(msg, /[٠-٩]/, id + ':\n' + msg); }
});

test('هـ7 التاريخ: شهران «أسبوع 29 نوفمبر إلى 2 ديسمبر»؛ شهر واحد «أسبوع 6 إلى 9 ديسمبر» (النهاية الأربعاء)', async () => {
    assert.equal((await previousWeekMessage(1)).msg.split('\n')[1], 'تقرير طالب وهمي — أسبوع 29 نوفمبر إلى 2 ديسمبر');
    const W = '2026-12-06';
    const history = Object.fromEntries(['2026-12-06', '2026-12-07', '2026-12-08', '2026-12-09'].map(d => [d, { attended: true }]));
    const m = B.messageHarness({ today: '2026-12-13', settings: MSG_SETTINGS, season: mSeason([knightRow(W)], [WEEK, W]), students: [mStudent(1, history)] });
    assert.equal((await m.send(1)).split('\n')[1], 'تقرير طالب وهمي — أسبوع 6 إلى 9 ديسمبر');
});

test('هـ8 «متوسط أسابيعه السابقة» و«تقرير الطالب:» و«أيام مسجّلة» و«٪» و«لم يُسجَّل» غير موجودة', async () => {
    for (const id of [1, 2, 3]) {
        const { msg } = await previousWeekMessage(id);
        for (const gone of ['متوسط أسابيعه السابقة', 'تقرير الطالب:', 'أيام مسجّلة', '٪', 'لم يُسجَّل']) assert.ok(!msg.includes(gone), `${id}: «${gone}» في:\n${msg}`);
    }
});

test('هـ9 التوقيع سطر واحد «برنامج الحوافز — جمعية أفضلكم» والتحفيز الجديد؛ PARENT_BRAND_SHORT بلا تغيير', async () => {
    const { msg } = await previousWeekMessage(2);
    assert.ok(msg.endsWith('\n\n' + MOTIVATION + '\n\n' + SIGNATURE), msg);
    assert.ok(!msg.includes('حفظ ابنك يبدأ من البيت') && !msg.includes('الشؤون التعليمية'), msg);
    const line = t => t.match(/const PARENT_BRAND_SHORT = .*;/)[0];
    assert.equal(line(html()), line(base)); assert.equal(line(html()), "const PARENT_BRAND_SHORT = 'برنامج الحوافز';");
});

test('هـ10 (يبقى) getCumulativeStats وcalculateStudentAttendance وbuildWeekKnightsRow مصادرها مطابقة حرفياً لـ8da66c1', () => {
    const now = require('./helpers/near-audit.cjs').beforeNear(html());
    for (const n of ['getCumulativeStats', 'calculateStudentAttendance', 'buildWeekKnightsRow']) assert.equal(source(n, now), source(n, base), n);
});
