// مساعد اختبار الدفعة 12 (نقرة الماوس، قفل السلوك، «ترقبوا» من الأربعاء، نقل الزر، رسالة ولي الأمر) — 2026-12-08.
// كل ما هنا يشغّل نص الملفات الحقيقية (index.html وtv.js وtv-reveal.js) بلا تعديل، مع DOM وساعة وقناة وهمية؛ لا شبكة ولا سحابة.
// الدوال التي يضيفها الباني لاحقاً تُحمَّل آلياً من index.html عند أول ReferenceError (autoCall)، فلا يحتاج الحزام تعديلاً بعد البناء.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const cp = require('node:child_process');
const { source, html, copy, root, QuranMeasure } = require('./quick-entry-harness.cjs');
const { installTv } = require('./tv-harness.cjs');

const BASE = '8da66c1';
const baseFile = (file, rev = BASE) => cp.execFileSync('git', ['show', rev + ':' + file], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28 }).replaceAll('\r\n', '\n');
const read = file => fs.readFileSync(path.join(root, file), 'utf8').replaceAll('\r\n', '\n');

// ساعة ثابتة: new Date() بلا وسائط وDate.now() يعطيان اللحظة المعطاة؛ بوسائط كالتاريخ الحقيقي.
function fixedDate(getNow) {
    const Real = Date;
    return class FixedDate extends Real {
        constructor(...args) { if (args.length) super(...args); else super(getNow()); }
        static now() { return getNow(); }
    };
}

// تحميل دالة أو ثابت من index.html باسمه (للاعتماديات التي يضيفها الباني).
function installByName(run, name, text = html) {
    if (new RegExp(`(?:async )?function ${name}\\(`).test(text)) { run(source(name, text)); return true; }
    const c = text.match(new RegExp(`\\n\\s*(?:const|let) ${name} = .*;`));
    if (c) { run(c[0]); return true; }
    return false;
}
const missingName = e => e && e.name === 'ReferenceError' && (/^(\w+) is not defined$/.exec(e.message) || [])[1];
function autoCall(run, text = html) {
    const sync = code => {
        for (let i = 0; i < 60; i++) {
            try { return run(code); } catch (e) { const n = missingName(e); if (!n || !installByName(run, n, text)) throw e; }
        }
        throw Error('autoCall: حلقة تحميل');
    };
    sync.async = async code => {
        for (let i = 0; i < 60; i++) {
            try { return await run(code); } catch (e) { const n = missingName(e); if (!n || !installByName(run, n, text)) throw e; }
        }
        throw Error('autoCall: حلقة تحميل');
    };
    return sync;
}

// ============ حاضن صفحة المشرف (دوال index.html الحقيقية) — على نمط tests/tv-knights-reveal-local.test.cjs ============
const WEEK = '2026-11-29', WEEK_END = '2026-12-02', LABEL = '29 نوفمبر – 2 ديسمبر 2026';
const name = id => 'طالب وهمي ' + id;
const nominee = (id, days, pts, eligible = true, week = WEEK) => {
    const dates = [0, 1, 2, 3].map(i => { const d = new Date(week + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + i); return d.toISOString().slice(0, 10); });
    return { id, name: name(id), eligible, rank: 1, nominations: dates.slice(0, days), weekPointsTenths: pts, reasons: eligible ? [] : ['حضور 1 من 4'] };
};
function row(halaqaId, order, period, nominees, knightId, week = WEEK, extra = {}) {
    const knight = nominees.find(n => n.id === knightId);
    const end = (() => { const d = new Date(week + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + 3); return d.toISOString().slice(0, 10); })();
    return { key: week + '|' + halaqaId, v: 2, weekStart: week, weekEnd: end, halaqaId, halaqaName: 'حلقة وهمية ' + halaqaId.slice(-1),
        teacherName: 'معلم وهمي ' + halaqaId.slice(-1), halaqaOrder: order, stageId: period === 'asr' ? 'sa' : 'sm',
        stageName: period === 'asr' ? 'مرحلة وهمية أولى' : 'مرحلة وهمية ثانية', period, n: 1, nominees,
        knights: knight ? [{ id: knight.id, name: knight.name, rank: 1, weekPointsTenths: knight.weekPointsTenths }] : [],
        rejectedApprovals: [], steps: [], lockedAt: { seconds: 2, nanoseconds: 0 }, lockedBy: 'fake-admin', lockedSteps: [], ...extra };
}
function weekRows(week = WEEK) {
    return [
        row('h-asr-A', 4, 'asr', [nominee(16, 1, 1842, true, week), nominee(20, 2, 4676, true, week), nominee(102, 1, 3182, true, week)], 20, week),
        row('h-asr-B', 6, 'asr', [nominee(89, 2, 5290, true, week), nominee(103, 1, 4890, true, week)], 89, week),
        row('h-mag-D', 3, 'maghrib', [nominee(7, 1, 27060, true, week), nominee(62, 3, 30436, true, week)], 62, week),
        row('h-mag-E', 7, 'maghrib', [nominee(25, 3, 9390, true, week)], 25, week)
    ];
}
function admin({ today = '2026-12-06', tvReveal, revealed, rows = weekRows(), frozen = { [WEEK]: { seconds: 1, nanoseconds: 0 } }, calendar = [] } = {}) {
    const state = { program: 'general', seasonId: 's1', ready: true, sent: [], timers: [], writes: [], toast: null, serial: 0,
        settings: { points: { attendance: 0 }, stages: [{ id: 'sa', name: 'مرحلة وهمية أولى', period: 'asr' }, { id: 'sm', name: 'مرحلة وهمية ثانية', period: 'maghrib' }],
            halaqas: [], teachers: [], grades: [], kindMult: {}, absence: [], criteria: [], workingDays: [0, 1, 2, 3], features: { tiers: false } },
        season: { termStart: '2026-09-01', termEnd: '2027-01-31', calendar, frozenWeeks: { ...frozen },
            weekKnightsLog: Object.fromEntries(rows.map(r => ['s1|' + r.key, r])), ...(revealed ? { revealedWeeks: revealed } : {}) } };
    if (tvReveal) state.settings.tvReveal = tvReveal;
    const elements = new Map();
    const element = id => {
        if (!elements.has(id)) elements.set(id, { id, value: '', innerHTML: '', textContent: '', hidden: false, style: {}, dataset: {}, options: [],
            classList: { toggle(n, on) { this[n] = on; }, add(n) { this[n] = true; }, remove(n) { this[n] = false; } } });
        return elements.get(id);
    };
    const programs = { getCurrentProgramId: () => state.program, getCurrentSeasonId: () => state.seasonId,
        getCurrentSeason: () => state.season, getSettings: () => state.settings, getCurrentProgram: () => ({ name: 'وهمي', settings: state.settings }),
        isFeatureEnabled: n => state.settings.features?.[n] !== false, PROGRAM_DEFS: { general: { defaultSettings: state.settings } }, isCurrentSeasonArchived: () => false,
        markKnightsRevealed: async (programId, seasonId, key) => {
            state.writes.push([programId, seasonId, key]);
            state.season.revealedWeeks = { ...state.season.revealedWeeks, [key]: { seconds: 9, nanoseconds: 0 } };
            return { success: true };
        } };
    const now = Date.parse(today + 'T09:00:00Z');   // 12:00 بتوقيت الرياض
    const ctx = vm.createContext({ console, Date: fixedDate(() => now), Intl, structuredClone,
        document: { getElementById: element, querySelectorAll: () => [], addEventListener() {} },
        window: { almahraPrograms: programs, almahraAuth: { currentUser: { uid: 'fake-admin' }, isAdmin: () => true },
            almahraData: { isReady: () => state.ready, getActiveProgramId: () => state.program, getActiveSeasonId: () => state.seasonId }, crypto: { randomUUID: () => 'fake-id-' + (++state.serial) } },
        getCumulativeStats: s => ({ tripPoints: s.points || 0 }), summarizeRange: () => ({ points: 0, attended: 0 }),
        getDayTitleCandidates: () => [], getWeekTitleCandidates: () => [], getActiveCriteria: () => [], getDisciplineStars: () => ({ stars: [], daysCount: 0 }),
        generalIncompleteAttendanceHtml: () => '', hbSetCard() {}, hbCount: n => String(n), hbN: n => String(n), hbWinnerRow: n => n, hbTier: n => n, hbDuo: () => '',
        buildAchievementText: () => '', setInterval: (fn, ms) => { state.timers.push({ fn, ms }); return state.timers.length; }, clearInterval() {},
        showToast: msg => { state.toast = msg; } });
    const run = code => vm.runInContext(code, ctx);
    const install = (...names) => names.forEach(n => run(source(n, html)));
    ctx.fixtures = [];
    run(`let students = fixtures, todayStr = '${today}', honorKnightsLog = []; const ALL_DAY_NAMES = ['الأحد','الإثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];`);
    install('isGeneralProgram', 'getProgramSettings', 'getTiers', 'tiersFeatureOn', 'isWorkingDay', 'schoolCivilDate', 'isSeasonCalendarComplete',
        'getSchoolDayInfo', 'getGeneralSchoolDates', 'formatDateLocal', 'getWeekStartDate', 'addDaysToDateStr', 'getBoardDate', 'getBoardWeekRange',
        'getWorkingDatesInRange', 'topTied', 'getStudentRank', 'getMostImproved', 'getSeasonLeaders', 'getApprovedKnightsForMode', 'getKnightWinCounts',
        'getTitleRules', 'hbEmpty', 'renderHonorBoard', 'roundPointTotal', 'escapeHTML');
    installTv(run, install);
    run('getApprovedRisingStars = () => [];');
    const call = autoCall(run);
    // القناة الوهمية: ما ترسله صفحة المشرف يُسجَّل في state.sent؛ initGeneralTv الحقيقية تربط مستقبِلها.
    ctx.BroadcastChannel = class { constructor(n) { this.name = n; } postMessage(m) { state.sent.push(copy(m)); } close() {} };
    const connect = period => {
        call('initGeneralTv()');
        run(`generalTv.dataContext = generalTvContext(); generalTv.enabled = true; generalTv.lastHello = Date.now(); generalTv.period = '${period}';`);
        // حمّل اعتماديات الرسم قبل البدء: autoCall قد يعيد تنفيذ startTvReveal بعد أن يكون أرسل الرسالة.
        call('renderGeneralTvReveal()');
    };
    const receive = message => { ctx.__msg = copy(message); return call.async('generalTv.channel.onmessage({ data: __msg })'); };
    return { state, ctx, run, call, install, element, connect, receive, snapshot: () => copy(call('getGeneralTvSnapshot()')) };
}

// ============ حاضن شاشة التلفاز: tv.js الحقيقي كاملاً (بما فيه قسم document) بساعة وDOM وقناة وهمية ============
const REAL = ['halaqa_eefda53a-0181-4f1f-8a5e-7ffdc034feb0', 'halaqa_19c181c8-ea23-499b-9a75-536eb86bc832', 'halaqa_014260a9-7929-442b-a0e2-17bb3e5c2c60'];
const tvHalaqa = (halaqaId, n, i) => ({ halaqaId, halaqaName: 'حلقة وهمية ' + i, teacherName: 'معلم وهمي ' + i, halaqaOrder: i,
    candidates: Array.from({ length: n }, (_, j) => ({ name: 'مرشح وهمي ' + i + '-' + j, days: 1 + j })), knight: 0, knightPointsTenths: 4676, knightDays: 1, sponsor: null });
const payload = (o = {}) => ({ type: 'revealStart', id: 'r1', period: 'asr', weekStart: WEEK, weekEnd: WEEK_END, weekLabel: LABEL, stageName: 'مرحلة وهمية',
    holdSeconds: 0, sound: false, sponsors: [], halaqas: REAL.map((id, i) => tvHalaqa(id, 3 - i, i + 1)), ...o });
const tvSnapshot = (stage = {}) => ({ type: 'snapshot', boardDate: '2026-12-06', prayer: {}, stages: [{ period: 'asr', name: 'مرحلة وهمية',
    board: [{ name: 'طالب لوحة وهمي', points: 5, week: 5, rank: 1 }], ...stage }] });
const plan = () => require(path.join(root, 'tv-reveal.js'));
const STAND = i => plan().holdFrom(payload(), 'h' + i);

function tvScreen({ maghribIn = 5 * 3600e3 } = {}) {
    const t0 = Date.parse('2026-12-06T12:00:00+03:00'), clock = { t: t0 };
    const timers = new Map(); let seq = 0;
    const schedule = (fn, ms, every) => { const id = ++seq; timers.set(id, { at: clock.t + Math.max(0, Number(ms) || 0), fn, every }); return id; };
    const cancel = id => { timers.delete(id); };
    const advance = ms => {
        const end = clock.t + ms;
        for (let guard = 0; guard < 1e6; guard++) {
            const due = [...timers.entries()].filter(([, x]) => x.at <= end).sort((a, b) => a[1].at - b[1].at || a[0] - b[0])[0];
            if (!due) break;
            const [id, x] = due; clock.t = Math.max(clock.t, x.at);
            if (x.every) x.at += Math.max(1, x.every); else timers.delete(id);
            x.fn();
        }
        clock.t = end;
    };
    const elements = new Map(), docL = {}, winL = {}, posted = [], channels = [], fullscreen = { calls: 0 };
    const makeNode = (tag = 'div') => {
        const classes = new Set();
        return { tagName: String(tag).toUpperCase(), children: [], attrs: {}, hidden: false, textContent: '', className: '', dataset: {}, clientWidth: 0,
            namespaceURI: 'http://www.w3.org/2000/svg', onclick: null,
            style: { setProperty(k, v) { this[k] = v; }, removeProperty(k) { delete this[k]; } },
            classList: { add: (...n) => n.forEach(x => classes.add(x)), remove: (...n) => n.forEach(x => classes.delete(x)), contains: n => classes.has(n),
                toggle: (n, on) => { const v = on === undefined ? !classes.has(n) : !!on; if (v) classes.add(n); else classes.delete(n); return v; } },
            setAttribute(k, v) { this.attrs[k] = String(v); }, getAttribute(k) { return this.attrs[k] ?? null; }, removeAttribute(k) { delete this.attrs[k]; },
            append(...c) { this.children.push(...c); }, appendChild(c) { this.children.push(c); return c; }, replaceChildren(...c) { this.children = [...c]; },
            getBoundingClientRect: () => ({ width: 1920, height: 1080, left: 0, right: 1920, top: 0, bottom: 1080 }),
            closest() { return null; }, matches() { return false; }, contains() { return false; }, parentNode: null, _l: {},
            addEventListener(type, fn) { (this._l[type] ||= []).push(fn); }, removeEventListener(type, fn) { this._l[type] = (this._l[type] || []).filter(f => f !== fn); } };
    };
    const body = makeNode('body');
    const el = id => {
        if (!elements.has(id)) {
            const n = makeNode(); n.id = id; elements.set(id, n);
            // سلسلة الآباء كما في tv.html: الأقسام داخل #tv داخل body (لفقاعة الحدث).
            n.parentNode = id === 'tv' ? body : ['content', 'reveal', 'celebration', 'prayer', 'fullscreen'].includes(id) ? el('tv') : null;
        }
        return elements.get(id);
    };
    const document = { getElementById: el, createElement: makeNode, body, fullscreenElement: null, querySelectorAll: () => [],
        documentElement: { requestFullscreen: async () => { fullscreen.calls++; } },
        addEventListener: (type, fn) => { (docL[type] ||= []).push(fn); }, removeEventListener: (type, fn) => { docL[type] = (docL[type] || []).filter(f => f !== fn); } };
    const window = { innerWidth: 1920, innerHeight: 1080, addEventListener: (type, fn) => { (winL[type] ||= []).push(fn); }, removeEventListener() {} };
    class FakeBC { constructor(n) { this.name = n; this.onmessage = null; channels.push(this); } postMessage(m) { posted.push(copy(m)); } close() {} }
    const RealDate = Date;
    const adhan = { Coordinates: class {}, CalculationMethod: { UmmAlQura: () => ({}) },
        PrayerTimes: class { constructor() { this.maghrib = new RealDate(t0 + maghribIn); this.isha = new RealDate(t0 + maghribIn + 90 * 60e3); } } };
    const ctx = vm.createContext({ document, window, Date: fixedDate(() => clock.t), Intl, BroadcastChannel: FakeBC, adhan, TvRevealPlan: plan(), console, Promise,
        setTimeout: (fn, ms) => schedule(fn, ms), clearTimeout: cancel, setInterval: (fn, ms) => schedule(fn, ms, ms), clearInterval: cancel });
    vm.runInContext(read('tv.js'), ctx, { filename: 'tv.js' });
    const channel = channels.find(c => c.name === 'almahra-tv');
    assert.ok(channel && typeof channel.onmessage === 'function', 'قناة الشاشة');
    const deliver = message => channel.onmessage({ data: copy(message) });
    // حدث على الوثيقة ثم النافذة (فقاعة)، بكائن حدث يسجّل المنع.
    // الهدف الافتراضي: ما تحت المؤشر — قسم الإعلان أثناءه، وإلا المحتوى.
    const fire = (type, init = {}) => {
        const target = init.target || (el('reveal').hidden ? el('content') : el('reveal'));
        let stopped = false;
        const e = { type, button: 0, buttons: 0, ctrlKey: false, shiftKey: false, altKey: false, metaKey: false, ...init, target, defaultPrevented: false,
            preventDefault() { this.defaultPrevented = true; }, stopPropagation() { stopped = true; }, stopImmediatePropagation() { stopped = true; } };
        const chain = []; for (let n = target; n; n = n.parentNode) chain.push([n, n._l || {}]);
        chain.push([document, docL], [window, winL]);
        for (const [node, map] of chain) { if (stopped) break; e.currentTarget = node; for (const fn of [...(map[type] || [])]) fn.call(node, e); }
        return e;
    };
    // نقرة حقيقية كما يرسلها المتصفح: الزر الأيسر يُنهي بـclick، والأيمن بـcontextmenu (ويندوز: بعد mouseup).
    const click = (button = 0) => {
        const init = { button, buttons: button === 0 ? 1 : button === 2 ? 2 : 4 };
        const events = ['pointerdown', 'mousedown', 'pointerup', 'mouseup'].map(t => fire(t, { ...init, buttons: /down/.test(t) ? init.buttons : 0 }));
        events.push(fire(button === 0 ? 'click' : button === 2 ? 'contextmenu' : 'auxclick', { ...init, buttons: 0 }));
        return events;
    };
    const leftClick = () => click(0), rightClick = () => click(2).at(-1);
    const key = k => fire('keydown', { key: k });
    // نبض المشرف (لقطة) قبل كل انتظار، فلا يمحو مراقب الاتصال (90 ث) الإعلان.
    const wait = ms => { deliver(tvSnapshot()); advance(ms); };
    const scene = () => el('reveal').attrs['data-scene'] ?? '';
    const sent = type => posted.filter(m => m.type === type);
    const start = (o = {}) => { deliver(tvSnapshot()); deliver(payload(o)); assert.equal(scene(), 'opening', 'بدء الإعلان'); };
    return { el, fire, click, leftClick, rightClick, key, deliver, advance, wait, scene, sent, posted, start, fullscreen, clock, docL, winL };
}

// ============ رسالة ولي الأمر: sendGeneralWeeklyMessage الحقيقية من طرفها إلى نص واتساب ============
const QURAN = (() => {
    const q = vm.createContext({ window: {} });
    vm.runInContext(fs.readFileSync(path.join(root, 'quran', 'quran-meta.js'), 'utf8'), q);
    return q.window.QURAN_META;
})();
function messageHarness({ today, students, season, settings, week = 'previous' }) {
    const state = { toasts: [] };
    const elements = new Map();
    const element = id => { if (!elements.has(id)) elements.set(id, { id, value: '', textContent: '', innerHTML: '', classList: { add() {}, remove() {}, toggle() {} } }); return elements.get(id); };
    const now = Date.parse(today + 'T09:00:00Z');
    const quranMeta = { surahs: { references: QURAN.surahs.map((s, i) => ({ number: i + 1, name: QURAN.titles[i], numberOfAyahs: s[1] })) } };
    const ctx = vm.createContext({ console, Intl, structuredClone, Date: fixedDate(() => now), QuranMeasure, quranMeta,
        document: { getElementById: element, querySelectorAll: () => [] },
        window: { almahraPrograms: { getCurrentProgramId: () => 'general', getCurrentSeasonId: () => 's1', getCurrentSeason: () => season, getSettings: () => settings,
            getCurrentProgram: () => ({ name: 'البرنامج العام', settings }), isCurrentSeasonArchived: () => false, isFeatureEnabled: () => true,
            PROGRAM_DEFS: { general: { defaultSettings: settings } } },
            almahraAuth: { currentUser: { uid: 'fake-admin' }, isAdmin: () => true }, location: { href: 'unchanged' } },
        // الحسم والقفل خارج الدفعة («يبقى»): الأسبوع محسوم كما في الموسم، والقفل يعيد سطور الموسم كما هي.
        ensureWeekKnightsFrozen: async () => ({ ok: true }),
        lockKnightsForMessage: async () => ({ ...season, weekKnightsLog: Object.values(season.weekKnightsLog || {}), frozenWeeks: { ...season.frozenWeeks } }),
        measureReady: () => true, normalizeSaudiPhone: () => '', programBrandName: () => 'البرنامج العام',
        showToast: (m, t) => state.toasts.push([m, t]), escapeHTML: v => String(v) });
    const run = code => vm.runInContext(code, ctx);
    ctx.fixtures = students;
    run(`let students = fixtures, todayStr = '${today}'; const weekKnightsState = new Map(), weekKnightsChecks = new Map(), weekKnightsPending = new Map(), weekKnightsTvLocks = new Set();`);
    for (const n of ['ivPairs', 'measureEntry', 'dayPoints']) run(html.match(new RegExp(`const ${n} = .*;`))[0]);
    for (const n of ['PARENT_BRAND_SHORT', 'PARENT_BRAND_SIGNATURE', 'PARENT_MOTIVATION_LINE']) run(html.match(new RegExp(`const ${n} = .*;`))[0]);
    const call = autoCall(run);
    element('generalMessageWeek').value = week;
    return { ctx, run, call, state,
        async send(studentId) {
            ctx.window.location.href = 'unchanged';
            ctx.__id = studentId;
            await call.async('sendGeneralWeeklyMessage(students.find(s => s.id === __id))');
            const href = ctx.window.location.href;
            assert.notEqual(href, 'unchanged', 'لم يُفتح واتساب: ' + JSON.stringify(state.toasts));
            return decodeURIComponent(href.replace(/^[^?]*\?text=/, ''));
        } };
}

module.exports = { BASE, baseFile, read, fixedDate, autoCall, installByName, admin, weekRows, row, nominee, name, WEEK, WEEK_END, LABEL,
    tvScreen, payload, tvSnapshot, tvHalaqa, REAL, STAND, plan, messageHarness, QURAN, html, source, copy, root, QuranMeasure };
