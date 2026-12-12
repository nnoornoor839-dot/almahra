// مساعد اختبارات «القريب» (بطاقة D:/المهره/notes/features/near-review/build-card.md، المرحلتان 0 وأ) — 2026-12-11.
// لا يعدّل شيئاً من كود المنتج: يشغّل index.html الحقيقية في متصفح بلا واجهة فوق tests/helpers/teacher-ui-harness.cjs (فايربيس وهمي)،
// والأرقام كلها من QuranMeasure الحقيقي وgeneralEntryPoints الحقيقي (general-points.js). بيانات وهمية كلها، بلا شبكة.
//
// افتراضات المحدّدات (من النموذج المعتمد near-mockup.src.html، لأن البطاقة تجعله ملزماً حرفياً):
//   قسم القريب [data-sec="near"] بين [data-sec="new"] و[data-sec="review"]، رأسه .tch-acc-toggle وزر .tch-confirm وجسمه .tch-acc-body وملخصه .tch-acc-sum؛
//   سطر السورة #quick_near_surah («سورة الملك»)، وحقلا الآية #quick_near_fromAyah و#quick_near_toAyah، والتقديرات #quick_near_grades؛
//   القسم المعطّل .tch-paused-line بنص السبب؛ رسائل الرفض .tch-error داخل القسم؛ سؤال الطول ورقة .tch-sheet بزرّي «نعم» و«أعدّل المدى».
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const H = require('./teacher-ui-harness.cjs');
const { QuranMeasure, generalEntryPoints } = require('./quick-entry-harness.cjs');

const TODAY = H.TODAY;   // 2026-11-22 الأحد
const S = id => 'programs/general/seasons/s1/students/' + id;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const norm = s => String(s || '').replace(/[\u064B-\u0652\u0670\u2066-\u2069\u200e\u200f\u061c]/g, '').replace(/\s+/g, ' ').trim();
const fmt = n => Number(n).toLocaleString('ar-SA-u-nu-latn', { useGrouping: false, maximumFractionDigits: 1 });
const GREEN_700 = 'rgb(18, 92, 47)', INK_2 = 'rgb(74, 90, 81)';

// ===== الأرقام من الدوال الحقيقية =====
const lines = (from, to) => QuranMeasure.measure({ spec: { from, to } }).lines;
const GRADES = H.PROGRAM_DEFS.general.defaultSettings.grades;   // ممتاز 100، جيد جداً 75، جيد 50، يُعاد 0
const KIND_MULT = { newMemorization: 3, review: 3, near: 1 };      // القرار 2 والقرار 10: الجديد 3 والمراجعة 3 في الموقعين، والقريب 1
const pointsSettings = (kindMult = KIND_MULT) => ({ kindMult, grades: GRADES });
// نقاط الجديد والمراجعة من generalEntryPoints الحقيقية كما هي اليوم.
const entryPoints = (kind, from, to, gradeId = 'excellent', kindMult = KIND_MULT) =>
    generalEntryPoints({ lines: lines(from, to), kind, gradeId, settings: pointsSettings(kindMult) }).points;
// نقاط القريب: generalEntryPoints({kind:'near'}) بعد البناء. قبل البناء الدالة ترفض النوع، فيُستعمل البديل المكافئ بنص القرار 2
// (الأسطر × معامل القريب 1 × نسبة التقدير، بالتقريب نفسه) عبر generalEntryPoints الحقيقية بنوع المراجعة ومعامل 1 — حتى يفشل
// الاختبار الأحمر عند تأكيده المقصود لا عند بناء البيانات. اختبار near-points يفحص generalEntryPoints({kind:'near'}) نفسها.
function nearPoints(from, to, gradeId = 'excellent', mult = 1) {
    const l = lines(from, to);
    try { return generalEntryPoints({ lines: l, kind: 'near', gradeId, settings: pointsSettings({ ...KIND_MULT, near: mult }) }).points; }
    catch (_) { return generalEntryPoints({ lines: l, kind: 'review', gradeId, settings: pointsSettings({ newMemorization: 3, review: mult }) }).points; }
}
const round1 = n => Math.round(n * 10) / 10;
// تسجيل قريب كما يُحفظ (مسودة كودكس القسم 2): entries.near.
function nearEntry(from, to, gradeId = 'excellent', extra = {}) {
    const m = QuranMeasure.measure({ spec: { from, to } });
    return { kind: 'near', spec: { from, to }, iv: m.intervals.flat(), rep: 1, grade: gradeId, mult: 1, points: nearPoints(from, to, gradeId),
        heardBy: 't1', halaqaId: 'a1', stageId: 'primary', at: 5, by: 'teacher-uid', ...extra };
}

// ===== المتصفح =====
async function launch() {
    const playwright = require(process.env.PLAYWRIGHT_MODULE || path.join(process.env.USERPROFILE,
        '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'));
    return playwright.chromium.launch({ executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
}
// near: true ⇒ features.near = true؛ false ⇒ features.near = false؛ undefined ⇒ المفتاح غائب (كإعدادات 9d7ff0e).
function settingsExtra(near) {
    const features = { ...H.PROGRAM_DEFS.general.defaultSettings.features };
    delete features.near;
    if (near !== undefined) features.near = near;
    return { kindMult: { ...KIND_MULT }, features };
}
// الطالب 1 (أحمد، حلقة أُبيّ a1): آخر محفوظ الملك 15 صعوداً (من الناس نحو البقرة)؛ الطالب 5 (فهد): النبأ 20؛ الطالب 4 (سعد): بلا آخر محفوظ.
function list(mods = {}) {
    const l = H.students();
    Object.assign(l[1], { direction: 'up', lastSurah: 67, lastAyah: 15 });
    Object.assign(l[5], { direction: 'up', lastSurah: 78, lastAyah: 20 });
    Object.assign(l[4], { direction: 'up' });
    for (const [id, m] of Object.entries(mods)) Object.assign(l[id], m);
    return l;
}
async function diagnose(h) {
    const st = await h.page.evaluate(() => ({ toast: document.getElementById('toastText')?.innerText || '', tt: document.getElementById('teacherToast')?.innerText || '' })).catch(e => ({ evalError: e.message }));
    return `الحال=${JSON.stringify(st)} أخطاء الصفحة=${JSON.stringify(h.errors.slice(0, 3))}`;
}
async function teacherPage(browser, options = {}) {
    const { mods = {}, listOverride = null, width = 390, height = 844, initScripts = [] } = options;
    const near = Object.hasOwn(options, 'near') ? options.near : true;
    const seed = { teacherUser: true, list: listOverride || list(mods), settingsExtra: settingsExtra(near) };
    let h;
    try { h = await H.openPage(browser, { user: H.TEACHER_USER, seed, width, height, initScripts }); }
    catch (_) { h = await H.openPage(browser, { user: H.TEACHER_USER, seed, width, height, initScripts }); }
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
const sec = k => `#generalQuickSection [data-sec="${k}"]`;
async function hasNear(page) { return page.evaluate(s => !!document.querySelector(s), sec('near')); }
async function requireNear(page) { assert.ok(await hasNear(page), 'قسم «القريب» [data-sec="near"] غير موجود في نافذة الإنجاز'); }
async function setField(page, id, value, events = ['input', 'change']) {
    const ok = await page.evaluate(([id, value, events]) => {
        const el = document.getElementById(id); if (!el) return false;
        el.value = String(value); events.forEach(t => el.dispatchEvent(new Event(t, { bubbles: true }))); return true;
    }, [id, value, events]);
    assert.ok(ok, `الحقل #${id} غير موجود`);
    await page.waitForTimeout(40);
}
async function grade(page, kind, label) {
    const b = page.locator(`#quick_${kind}_grades button`).filter({ hasText: new RegExp(`^\\s*${label}\\s*$`) }).first();
    assert.ok(await b.count(), `زر التقدير «${label}» في #quick_${kind}_grades غير موجود`);
    await b.click(); await page.waitForTimeout(40);
}
async function confirmed(page, k) { return page.evaluate(s => document.querySelector(s + ' .tch-confirm')?.getAttribute('aria-pressed') === 'true', sec(k)); }
async function pressConfirm(page, k) {
    const c = page.locator(sec(k) + ' .tch-confirm');
    assert.ok(await c.count(), `زر «تأكيد» في قسم ${k} غير موجود`);
    await c.click(); await page.waitForTimeout(60);
}
async function openSec(page, k) {
    const t = page.locator(sec(k) + ' .tch-acc-toggle');
    assert.ok(await t.count(), `رأس قسم ${k} غير موجود`);
    if (await t.getAttribute('aria-expanded') !== 'true') { await t.click(); await page.waitForTimeout(40); }
}
async function newTo(page, toSurah, toAyah, g = 'ممتاز') {
    await openSec(page, 'new');
    await setField(page, 'quick_new_toSurah', toSurah); await setField(page, 'quick_new_toAyah', toAyah); await grade(page, 'new', g);
    await pressConfirm(page, 'new');
    assert.equal(await confirmed(page, 'new'), true, 'تأكيد الجديد');
}
// حال قسم القريب كما يراه المعلم.
function nearState(page) {
    return page.evaluate(s => {
        const norm = t => String(t || '').replace(/[\u064B-\u0652\u0670\u2066-\u2069\u200e\u200f\u061c]/g, '').replace(/\s+/g, ' ').trim();
        const card = document.querySelector(s); if (!card) return null;
        const t = card.querySelector('.tch-acc-toggle'), c = card.querySelector('.tch-confirm'), b = card.querySelector('.tch-acc-body');
        const shown = e => !!e && e.getClientRects().length > 0 && !e.closest('[hidden]');
        return { expanded: t?.getAttribute('aria-expanded') === 'true', bodyVisible: shown(b), confirmed: c?.getAttribute('aria-pressed') === 'true',
            disabled: !!t && (t.disabled || t.getAttribute('aria-disabled') === 'true'), title: norm(t?.innerText),
            from: document.getElementById('quick_near_fromAyah')?.value ?? null, to: document.getElementById('quick_near_toAyah')?.value ?? null,
            surah: norm(document.getElementById('quick_near_surah')?.innerText),
            summary: norm(card.querySelector('.tch-acc-sum')?.innerText), errors: [...card.querySelectorAll('.tch-error')].filter(shown).map(e => norm(e.innerText)),
            offLine: norm([...card.querySelectorAll('.tch-paused-line')].filter(shown).map(e => e.innerText).join(' ')),
            gradePressed: [...card.querySelectorAll('#quick_near_grades button[aria-pressed="true"]')].map(e => norm(e.innerText)) };
    }, sec('near'));
}
function footer(page) {
    return page.evaluate(() => {
        const norm = t => String(t || '').replace(/[\u064B-\u0652\u0670\u2066-\u2069\u200e\u200f\u061c]/g, '').replace(/\s+/g, ' ').trim();
        const f = document.getElementById('generalQuickFooter'), hint = f?.querySelector('.tch-foot-hint'), btn = document.getElementById('generalQuickSaveBtn');
        const shown = e => !!e && e.getClientRects().length > 0 && !e.hidden && !e.closest('[hidden]');
        return { hint: shown(hint) ? norm(hint.innerText) : '', total: norm(document.getElementById('generalQuickTotal')?.innerText),
            disabled: !!btn && (btn.disabled || btn.getAttribute('aria-disabled') === 'true') };
    });
}
const sheets = page => H.quickSheets(page);
const dayOf = async (h, id, ds = TODAY) => (await h.doc(S(id)))?.history?.[ds];
// «حفظ» كما يضغطه المعلم؛ onlySheet = 'pass' يجتاز ورقة «احفظ … فقط» إن ظهرت، و'forbid' يفشل إن ظهرت.
async function save(h, id, { onlySheet = 'pass' } = {}) {
    const before = JSON.stringify(await dayOf(h, id) || {});
    if (await h.page.locator('#generalQuickSaveBtn').isDisabled()) assert.fail(`«حفظ» معطّل للطالب ${id}. ${await diagnose(h)}`);
    await h.page.locator('#generalQuickSaveBtn').click();
    for (let i = 0; i < 30; i++) {
        await sleep(150);
        if (JSON.stringify(await dayOf(h, id) || {}) !== before) { await sleep(300); return dayOf(h, id); }
        const only = h.page.locator('.tch-sheet button').filter({ hasText: /^\s*احفظ .* فقط\s*$/ }).filter({ visible: true });
        if (await only.count()) {
            if (onlySheet === 'forbid') assert.fail('ظهرت ورقة «لم تُدخل …» وهي ممنوعة هنا: ' + JSON.stringify(await sheets(h.page)));
            await only.first().click(); continue;
        }
    }
    assert.fail(`الحفظ للطالب ${id} لم يكتب. ${await diagnose(h)}`);
}
const nearEntries = day => Object.entries(day?.entries || {}).filter(([, e]) => e?.kind === 'near');

module.exports = { H, TODAY, S, sleep, norm, fmt, GREEN_700, INK_2, lines, GRADES, KIND_MULT, pointsSettings, entryPoints, nearPoints, round1, nearEntry,
    launch, settingsExtra, list, diagnose, teacherPage, openQuick, sec, hasNear, requireNear, setField, grade, confirmed, pressConfirm, openSec, newTo,
    nearState, footer, sheets, dayOf, save, nearEntries, QuranMeasure, generalEntryPoints };
