// بطاقة «إعلان فرسان الأسبوع التشويقي» على شاشة التلفاز (أمثلة القبول ن1–ن16).
// اختبار أحمر قبل البناء: بيانات وهمية (لا اسم حقيقياً)، نص الملفات الحقيقية عبر node:vm، ومتصفح بلا واجهة بلا منفذ ولا شبكة.
// ما يثبت «ما يبقى» (ن12 الحساب، ن16 الاختبارات القائمة) أخضر قبل البناء وبعده؛ الباقي أحمر حتى تُبنى الميزة.
'use strict';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const cp = require('node:child_process');
const { source, html, copy, root } = require('./helpers/quick-entry-harness.cjs');
const { installTv } = require('./helpers/tv-harness.cjs');

const BASE = '4a9221c';
const baseFile = file => cp.execFileSync('git', ['show', BASE + ':' + file], { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }).replaceAll('\r\n', '\n');
const read = file => fs.readFileSync(path.join(root, file), 'utf8').replaceAll('\r\n', '\n');
const tvjs = () => require('../tv.js');
const plan = () => require('../tv-reveal.js');

// ---------------- بيانات وهمية بشكل أسبوع 2026-11-29 (المعرّفات والنقاط كما في البطاقة، والأسماء وهمية) ----------------
const WEEK = '2026-11-29', WEEK_END = '2026-12-02', LABEL = '29 نوفمبر – 2 ديسمبر 2026';
const name = id => 'طالب وهمي ' + id;
const nominee = (id, days, pts, eligible = true) => ({ id, name: name(id), eligible, rank: 1,
    nominations: ['2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02'].slice(0, days), weekPointsTenths: pts, reasons: eligible ? [] : ['حضور 1 من 4'] });
function row(halaqaId, order, period, nominees, knightId, extra = {}) {
    const knight = nominees.find(n => n.id === knightId);
    return { key: WEEK + '|' + halaqaId, v: 2, weekStart: WEEK, weekEnd: WEEK_END, halaqaId, halaqaName: 'حلقة وهمية ' + halaqaId.slice(-1),
        teacherName: 'معلم وهمي ' + halaqaId.slice(-1), halaqaOrder: order, stageId: period === 'asr' ? 'sa' : 'sm',
        stageName: period === 'asr' ? 'مرحلة وهمية أولى' : 'مرحلة وهمية ثانية', period, n: 1, nominees,
        knights: knight ? [{ id: knight.id, name: knight.name, rank: 1, weekPointsTenths: knight.weekPointsTenths }] : [],
        rejectedApprovals: [], steps: [], lockedAt: { seconds: 2, nanoseconds: 0 }, lockedBy: 'fake-admin', lockedSteps: [], ...extra };
}
function weekRows() {
    return [
        row('h-asr-A', 4, 'asr', [nominee(16, 1, 1842), nominee(20, 2, 4676), nominee(102, 1, 3182)], 20),
        row('h-asr-B', 6, 'asr', [nominee(89, 2, 5290), nominee(103, 1, 4890), nominee(900, 1, 100, false)], 89),
        row('h-asr-C', 2, 'asr', [nominee(57, 3, 13138), nominee(901, 1, 50, false)], 57),
        row('h-asr-G', 1, 'asr', [], null),                                   // حلقة بلا فارس: يتخطاها الإعلان بصمت
        row('h-mag-D', 3, 'maghrib', [nominee(7, 1, 27060), nominee(62, 3, 30436)], 62),
        row('h-mag-E', 7, 'maghrib', [nominee(22, 1, 5805), nominee(25, 3, 9390)], 25),
        row('h-mag-F', 5, 'maghrib', [nominee(30, 4, 16264)], 30)
    ];
}
const SPONSORS = [
    { name: 'وقت المنقوشة', logo: 'assets/sponsors/waqt-almanqousha.svg', value: 25 },
    { name: 'لقمة المنقوشة', logo: 'assets/sponsors/luqmat-almanqousha.svg', value: 15 },
    { name: 'شاورما مكس', logo: 'assets/sponsors/shawarma-mix.svg', value: 20 }];

// ---------------- حاضن صفحة المشرف (دوال index.html الحقيقية) ----------------
function admin({ today = '2026-12-06', tvReveal, revealed, rows = weekRows() } = {}) {
    const state = { program: 'general', seasonId: 's1', ready: true, sent: [], timers: [], writes: [], toast: null,
        settings: { points: { attendance: 0 }, stages: [{ id: 'sa', name: 'مرحلة وهمية أولى', period: 'asr' }, { id: 'sm', name: 'مرحلة وهمية ثانية', period: 'maghrib' }],
            halaqas: [], teachers: [], grades: [], kindMult: {}, absence: [], criteria: [], workingDays: [0, 1, 2, 3], features: { tiers: false } },
        season: { termStart: '2026-09-01', termEnd: '2027-01-31', calendar: [], frozenWeeks: { [WEEK]: { seconds: 1, nanoseconds: 0 } },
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
        isFeatureEnabled: n => state.settings.features?.[n] !== false, PROGRAM_DEFS: { general: { defaultSettings: state.settings } },
        markKnightsRevealed: async (programId, seasonId, key) => {
            state.writes.push([programId, seasonId, key]);
            state.season.revealedWeeks = { ...state.season.revealedWeeks, [key]: { seconds: 9, nanoseconds: 0 } };
            return { success: true };
        } };
    const ctx = vm.createContext({ console, Date, Intl, structuredClone, document: { getElementById: element, querySelectorAll: () => [], addEventListener() {} },
        window: { almahraPrograms: programs, almahraAuth: { currentUser: { uid: 'fake-admin' }, isAdmin: () => true },
            almahraData: { isReady: () => state.ready, getActiveProgramId: () => state.program, getActiveSeasonId: () => state.seasonId }, crypto: { randomUUID: () => 'fake-id-' + (++state.serial) } },
        getCumulativeStats: s => ({ tripPoints: s.points || 0 }), summarizeRange: () => ({ points: 0, attended: 0 }),
        getDayTitleCandidates: () => [], getWeekTitleCandidates: () => [], getActiveCriteria: () => [], getDisciplineStars: () => ({ stars: [], daysCount: 0 }),
        generalIncompleteAttendanceHtml: () => '', hbSetCard() {}, hbCount: n => String(n), hbN: n => String(n), hbWinnerRow: n => n, hbTier: n => n, hbDuo: () => '',
        buildAchievementText: () => '', setInterval: (fn, ms) => { state.timers.push({ fn, ms }); return state.timers.length; }, clearInterval() {},
        showToast: msg => { state.toast = msg; } });
    state.serial = 0;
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
    const connect = period => {
        ctx.sink = message => state.sent.push(copy(message));
        run(`generalTv.channel = { postMessage: sink }; generalTv.dataContext = generalTvContext(); generalTv.enabled = true; generalTv.lastHello = Date.now(); generalTv.period = '${period}';`);
    };
    return { state, ctx, run, install, element, connect, snapshot: () => copy(run('getGeneralTvSnapshot()')) };
}
const NEW = ['knightsRevealHash', 'knightsRevealOrder', 'knightsRevealVouchers', 'knightsRevealWeekLabel', 'tvRevealSettings', 'buildKnightsReveal',
    'startTvReveal', 'tvRevealNext', 'tvRevealPrev', 'tvRevealReplay', 'receiveTvRevealDone', 'renderGeneralTvReveal', 'tvRevealKeydown', 'readGeneralTvReveal'];
const withNew = o => { const h = admin(o); h.install(...NEW.filter(n => !h.run(`typeof ${n} === 'function'`))); return h; };
const deepKeys = (v, out = []) => { if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { out.push(k); deepKeys(x, out); } return out; };

// ---------------- حاضن آلة حالات الشاشة (tv.js الحقيقي) بساعة وهمية ----------------
const REAL = ['halaqa_eefda53a-0181-4f1f-8a5e-7ffdc034feb0', 'halaqa_19c181c8-ea23-499b-9a75-536eb86bc832', 'halaqa_014260a9-7929-442b-a0e2-17bb3e5c2c60'];
// مدد النموذج المغلق (shots-r11/shots-report.json، durations) لهذه المعرّفات والأسبوع: الوقوف عند 23974 و20657 و16000 مللي.
const STAND = [23974, 20657, 16000];
const tvHalaqa = (halaqaId, n, i) => ({ halaqaId, halaqaName: 'حلقة وهمية ' + i, teacherName: 'معلم وهمي ' + i, halaqaOrder: i,
    candidates: Array.from({ length: n }, (_, j) => ({ name: 'مرشح وهمي ' + i + '-' + j, days: 1 + j })), knight: 0, knightPointsTenths: 4676, knightDays: 1, sponsor: null });
const payload = (o = {}) => ({ type: 'revealStart', id: 'r1', period: 'asr', weekStart: WEEK, weekEnd: WEEK_END, weekLabel: LABEL, stageName: 'مرحلة وهمية',
    holdSeconds: 60, sound: false, sponsors: [], halaqas: REAL.map((id, i) => tvHalaqa(id, 3 - i, i + 1)), ...o });
const tvSnapshot = (stage = {}) => ({ type: 'snapshot', boardDate: '2026-12-06', prayer: {}, stages: [{ period: 'asr', name: 'مرحلة وهمية',
    board: [{ name: 'طالب لوحة وهمي', points: 5, week: 5, rank: 1 }], ...stage }] });
function tvClock() {
    let t = 1_000_000, seq = 0;
    const timers = new Map(), posted = [];
    const state = tvjs().createTvState({ now: () => t, schedule: (fn, ms) => { timers.set(++seq, { at: t + ms, fn }); return seq; },
        unschedule: id => timers.delete(id), post: m => posted.push(copy(m)) });
    const run = ms => {
        const end = t + ms;
        for (;;) {
            const due = [...timers.entries()].filter(([, x]) => x.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
            if (!due) break;
            t = due[1].at; timers.delete(due[0]); due[1].fn();
        }
        t = end;
    };
    const scene = () => state.view().reveal?.scene ?? null;
    return { state, run, posted, scene, at: () => state.view().reveal?.at };
}

// ---------------- متصفح بلا واجهة: tv.html الحقيقية عبر route (بلا منفذ وبلا شبكة) ----------------
let browser;
before(async () => {
    const playwright = require(process.env.PLAYWRIGHT_MODULE || path.join(process.env.USERPROFILE,
        '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'));
    browser = await playwright.chromium.launch({ executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
});
after(async () => { await browser?.close(); });
async function openTv({ audioSpy = false } = {}) {
    const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
    const page = await context.newPage(), external = [], errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.route('**/*', async route => {
        const url = new URL(route.request().url());
        if (url.origin !== 'http://tv.test') { external.push(url.href); return route.abort('internetdisconnected'); }
        const file = path.resolve(root, decodeURIComponent(url.pathname.slice(1)));
        if (!file.startsWith(root + path.sep) || !fs.existsSync(file)) return route.fulfill({ status: 404, body: '' });
        await route.fulfill({ path: file });
    });
    if (audioSpy) await page.addInitScript(() => {
        window.__audio = 0; window.__audioTags = 0;
        const Real = window.AudioContext;
        window.AudioContext = class extends Real { constructor(...a) { super(...a); window.__audio++; } };
        const create = Document.prototype.createElement;
        Document.prototype.createElement = function (tag, ...rest) { if (String(tag).toLowerCase() === 'audio') window.__audioTags++; return create.call(this, tag, ...rest); };
    });
    // وقت عصر ثابت يمرّ (قبل المغرب بساعتين) ليُعرف الطور.
    await page.clock.install({ time: new Date('2026-12-06T12:00:00+03:00') }); await page.clock.resume();
    await page.goto('http://tv.test/tv.html');
    await page.waitForFunction(() => document.getElementById('clock')?.textContent);
    const h = { page, context, external, errors,
        async post(message) {
            await page.evaluate(m => { window.tvTestSender ||= new BroadcastChannel('almahra-tv'); window.tvTestSender.postMessage(m); }, message);
            await page.waitForTimeout(80);
        },
        close: () => context.close() };
    return h;
}

// =====================================================================================
test('ن1 قبل الإعلان: شريحة «ترقبوا فرسان الأسبوع» مكان «فرسان الحلقات» بلا أي اسم، وبقية الشرائح كما هي؛ والمشرف يرسل العلامة', () => {
    const stage = { period: 'asr', name: 'مرحلة وهمية', board: [{ name: 'طالب لوحة وهمي', points: 5, week: 5, rank: 1 }],
        dayKnights: [{ stage: 'حلقة', names: ['فارس يوم وهمي'], points: [1] }],
        weekKnights: [{ stage: 'حلقة وهمية', teacher: 'معلم وهمي', names: [{ name: 'فارس أسبوع وهمي', rank: 1 }], points: [46.8], status: '' }],
        revealPending: { stageName: 'مرحلة وهمية أولى', weekLabel: LABEL }, prepWeek: [{ name: 'محضّر وهمي', points: 2 }], risingStars: [{ stage: 'حلقة', name: 'نجم وهمي' }] };
    const slides = tvjs().makeSlides({ stages: [stage] }, 'asr');
    assert.deepEqual(slides.map(s => s.kind), ['board', 'dayKnights', 'revealTeaser', 'prepWeek', 'risingStars']);
    const teaser = slides.find(s => s.kind === 'revealTeaser');
    assert.equal(teaser.title, 'ترقبوا فرسان الأسبوع');
    assert.deepEqual({ stageName: teaser.stageName, weekLabel: teaser.weekLabel }, stage.revealPending);
    assert.doesNotMatch(JSON.stringify(teaser), /فارس أسبوع وهمي|معلم وهمي/);
    // المشرف: الأسبوع محسوم ومقفل ولم يُعلن ⇒ العلامة في لقطة كل فترة، وسطور الحسم كما هي.
    const h = withNew();
    for (const st of h.snapshot().stages)
        assert.deepEqual(st.revealPending, { stageName: st.period === 'asr' ? 'مرحلة وهمية أولى' : 'مرحلة وهمية ثانية', weekLabel: LABEL }, st.period);
});

test('ن1 (متصفح): «ترقبوا» نجمة ثمانية فيها «؟» على الشاشة الحقيقية بلا أي اسم فارس، والشاشة بلا زر', async () => {
    const h = await openTv();
    try {
        await h.post(tvSnapshot({ board: [], weekKnights: [{ stage: 'حلقة وهمية', names: [{ name: 'فارس أسبوع وهمي', rank: 1 }], points: [46.8], status: '' }],
            revealPending: { stageName: 'مرحلة وهمية أولى', weekLabel: LABEL } }));
        // اللقطة بلا لوحة: «ترقبوا» هي الشريحة الوحيدة فتظهر فوراً.
        await h.page.waitForFunction(() => document.getElementById('reveal') && !document.getElementById('reveal').hidden, null, { timeout: 20000 });
        await h.page.waitForTimeout(1600);
        const v = await h.page.evaluate(() => ({ text: document.getElementById('reveal').innerText, star: [...document.querySelectorAll('#reveal img')].some(i => /star8-green\.svg$/.test(i.src)),
            q: [...document.querySelectorAll('#reveal .qmark')].map(n => n.textContent), content: document.getElementById('content').hidden,
            buttons: document.querySelectorAll('#reveal button').length, all: document.body.innerText }));
        assert.ok(v.text.includes('ترقبوا فرسان الأسبوع')); assert.ok(v.star); assert.deepEqual(v.q, ['؟']);
        assert.equal(v.content, true); assert.equal(v.buttons, 0);
        assert.doesNotMatch(v.all, /فارس أسبوع وهمي/);
        assert.deepEqual(h.errors, []); assert.deepEqual(h.external, []);
    } finally { await h.close(); }
});

test('ن2 الإعدادات: الافتراضات (60، صوت يعمل، بلا داعمين)، القراءة والتحقق، والحفظ مع إعدادات البرنامج تحت tvReveal', () => {
    const h = withNew();
    assert.deepEqual(copy(h.run('tvRevealSettings()')), { holdSeconds: 60, sound: true, sponsors: [] });
    h.state.settings.tvReveal = { holdSeconds: 0, sound: false, sponsors: SPONSORS };
    assert.deepEqual(copy(h.run('tvRevealSettings()')), { holdSeconds: 0, sound: false, sponsors: SPONSORS });
    h.state.settings.tvReveal = { holdSeconds: 45, sponsors: [...SPONSORS, ...SPONSORS] };     // مدة خارج القائمة، وأكثر من أربعة
    const odd = copy(h.run('tvRevealSettings()'));
    assert.equal(odd.holdSeconds, 60); assert.equal(odd.sound, true); assert.equal(odd.sponsors.length, 4);
    // القراءة من الخانات (الاسم، الشعار من القائمة الثابتة أو «بلا شعار»، والقيمة بالريال).
    const logos = ['', ...SPONSORS.map(s => s.logo)].map(value => ({ value }));
    const fill = (rows, hold = '60', sound = 'on') => {
        h.element('psTvRevealHold').value = hold; h.element('psTvRevealSound').value = sound;
        for (let i = 0; i < 4; i++) {
            const r = rows[i] || {};
            h.element('psTvSponsorName_' + i).value = r.name ?? ''; h.element('psTvSponsorLogo_' + i).value = r.logo ?? '';
            h.element('psTvSponsorLogo_' + i).options = logos; h.element('psTvSponsorValue_' + i).value = r.value ?? '';
        }
    };
    fill([]); assert.deepEqual(copy(h.run('readGeneralTvReveal()')), { holdSeconds: 60, sound: true, sponsors: [] });
    fill(SPONSORS.map(s => ({ ...s, value: String(s.value) })), '0', 'off');
    assert.deepEqual(copy(h.run('readGeneralTvReveal()')), { holdSeconds: 0, sound: false, sponsors: SPONSORS });
    fill([{ name: 'داعم وهمي', logo: '', value: '' }], '120');
    assert.deepEqual(copy(h.run('readGeneralTvReveal()')), { holdSeconds: 120, sound: true, sponsors: [{ name: 'داعم وهمي', logo: '', value: null }] });
    for (const bad of [[{ name: 'داعم', value: '-5' }], [{ name: 'داعم', value: 'abc' }], [{ name: '', value: '10' }], [{ name: 'داعم', logo: 'assets/other.svg' }]]) {
        fill(bad); assert.throws(() => h.run('readGeneralTvReveal()'), /\S/, JSON.stringify(bad));
    }
    fill([], '45'); assert.throws(() => h.run('readGeneralTvReveal()'), /\S/, 'مدة خارج القائمة');
    const save = source('saveProgramSettings', html);
    assert.match(save, /tvReveal = readGeneralTvReveal\(\)/); assert.match(save, /kindMult, grades, tvPrayer, \.\.\.\(tvReveal \? \{ tvReveal \} : \{\}\),/);
    // الخانات غير مرسومة (عرض آخر): لا مفتاح يُكتب، فيبقى المحفوظ من prog.settings كما هو (ولا قيمة undefined إلى Firestore).
    h.element('psTvRevealHold').value = ''; assert.equal(h.run('readGeneralTvReveal()'), null);
    // الخانات في بطاقة «📺 شاشة العرض» بجانب إعدادات الصلاة.
    const card = html.slice(html.indexOf('<h3 class="font-black text-lg mb-4">📺 شاشة العرض</h3>'));
    const end = card.indexOf('` : \'\'}');
    for (const id of ['psTvRevealHold', 'psTvRevealSound', 'psTvSponsorName_', 'psTvSponsorLogo_', 'psTvSponsorValue_'])
        assert.ok(card.slice(0, end).includes('id="' + id), id);
    for (const text of ['مدة الوقوف', 'صوت الإعلان', 'الداعمون', 'قيمة القسيمة', 'مطفأ: لا انتقال وحده؛ تنتظر الشاشة ضغطة «التالي» في الافتتاح وفي كل حلقة']) assert.ok(card.slice(0, end).includes(text), text);
});

test('ن2 أزرار المشرف: «ابدأ» حين يوجد أسبوع محسوم غير مُعلن للفترة، و«التالي» و«أعد هذه الحلقة» أثناءه، و«أعد إعلان الفرسان» بعد العلامة، وسطر القسائم للمشرف وحده', () => {
    const h = withNew({ tvReveal: { holdSeconds: 60, sound: true, sponsors: SPONSORS } });
    h.connect('asr');
    const shown = id => !h.element(id).hidden;
    h.run('renderGeneralTvReveal()');
    assert.equal(shown('generalTvReveal'), true);
    assert.deepEqual(['tvRevealStart', 'tvRevealNext', 'tvRevealReplay', 'tvRevealAgain'].map(shown), [true, false, false, false]);
    assert.match(h.element('tvRevealVouchers').innerHTML, /حلقة وهمية C[\s\S]*وقت المنقوشة/);
    assert.doesNotMatch(h.element('tvRevealVouchers').innerHTML, /25|20 ريال|15/);
    h.run('startTvReveal()');
    assert.deepEqual(['tvRevealStart', 'tvRevealNext', 'tvRevealReplay', 'tvRevealAgain'].map(shown), [false, true, true, false]);
    assert.equal(h.element('tvRevealNext').textContent, 'التالي');
    // بعد «اكتمل الإعلان» (الختام): الزر نفسه يصير «إنهاء الإعلان»، ولا إعادة حلقة.
    h.run('generalTv.reveal.done = true; renderGeneralTvReveal()');
    assert.equal(h.element('tvRevealNext').textContent, 'إنهاء الإعلان'); assert.equal(h.element('tvRevealReplay').hidden, true);
    // الشاشة في وقت الصلاة: «ابدأ» لا يرسل شيئاً، ويظهر سطر الشرح وحده (سلوك الصلاة نفسه بلا تغيير).
    const hp = withNew(); hp.connect('asr'); hp.run('generalTv.prayer = true; startTvReveal()');
    assert.equal(hp.state.sent.filter(m => m.type === 'revealStart').length, 0); assert.equal(hp.element('tvRevealHint').hidden, false);
    assert.equal(source('renderGeneralTvReveal', html).includes("'tvRevealHint'"), true);
    assert.ok(html.includes('الشاشة في وقت الصلاة؛ يبدأ الإعلان بعدها بضغطة «ابدأ»'));
    hp.run('generalTv.prayer = false; generalTv.revealHint = false; startTvReveal()');
    assert.equal(hp.state.sent.filter(m => m.type === 'revealStart').length, 1); assert.equal(hp.element('tvRevealHint').hidden, true);
    // بعد العلامة: «أعد إعلان الفرسان» وحده.
    const h2 = withNew({ revealed: { [WEEK + '|asr']: { seconds: 9 } } }); h2.connect('asr'); h2.run('renderGeneralTvReveal()');
    assert.deepEqual(['tvRevealStart', 'tvRevealNext', 'tvRevealReplay', 'tvRevealAgain'].map(id => !h2.element(id).hidden), [false, false, false, true]);
    // الشاشة: لا زر ولا شريط في قسم الإعلان ولا في محرّكه.
    const tvHtml = read('tv.html'), section = tvHtml.slice(tvHtml.indexOf('id="reveal"'));
    assert.ok(tvHtml.includes('id="reveal"'));
    assert.doesNotMatch(section.slice(0, section.indexOf('</section>')), /<button/);
    assert.doesNotMatch(read('tv-reveal.js'), /createElement\(['"]button|id="bar"|role="toolbar"/);
});

test('ن3 الافتتاح: يتوقف الدوران؛ يقف 4 ث بناءً + 30 ث ثم يبدأ أول حلقة وحده، أو فوراً بـ«التالي»', () => {
    const c = tvClock(), day = { dayKnights: [{ stage: 'حلقة', names: ['فارس يوم وهمي'] }] };
    c.state.receive(tvSnapshot(day)); const slide = c.state.view().slide;
    assert.equal(c.state.view().slides.length, 2);
    c.state.receive(payload());
    assert.equal(c.scene(), 'opening');
    c.state.advance(); assert.equal(c.state.view().slide, slide, 'الدوران متوقف');
    c.run(33999); assert.equal(c.scene(), 'opening');
    c.run(1); assert.equal(c.scene(), 'h0', 'بعد 34000 مللي وحده');
    const d = tvClock(); d.state.receive(tvSnapshot()); d.state.receive(payload());
    d.run(500); d.state.receive({ type: 'revealNext', id: 'r1' }); assert.equal(d.scene(), 'h0', '«التالي» يسبق المؤقت');
});

test('ن4 الترتيب: الأكثر مرشحين مستوفين أولاً، وذات المرشح الواحد آخراً، وعند التساوي ترتيب الحلقة؛ والحلقة بلا فارس تُتخطى', () => {
    const h = withNew();
    const order = items => copy(h.run(`knightsRevealOrder(${JSON.stringify(items)})`)).map(x => x.halaqaId);
    const it = (halaqaId, n, halaqaOrder) => ({ halaqaId, halaqaOrder, candidates: Array.from({ length: n }, () => ({})) });
    assert.deepEqual(order([it('a', 1, 1), it('b', 3, 9), it('c', 2, 5), it('d', 2, 3)]), ['b', 'd', 'c', 'a']);
    const asr = copy(h.run("buildKnightsReveal('asr')"));
    assert.deepEqual(asr.message.halaqas.map(x => x.halaqaName), ['حلقة وهمية A', 'حلقة وهمية B', 'حلقة وهمية C']);
    assert.ok(!JSON.stringify(asr).includes('حلقة وهمية G'), 'الحلقة بلا فارس لا تظهر في الإعلان ولا في الختام');
    const mag = copy(h.run("buildKnightsReveal('maghrib')"));
    assert.deepEqual(mag.message.halaqas.map(x => x.halaqaName), ['حلقة وهمية D', 'حلقة وهمية E', 'حلقة وهمية F']);
});

test('ن5 و ن6 المرشحون المستوفون وحدهم بأيامهم، والفارس بينهم، وعبارة أيام الفارس بصيغها الأربع', () => {
    const h = withNew();
    const asr = copy(h.run("buildKnightsReveal('asr')")).message;
    const b = asr.halaqas[1];
    assert.deepEqual(b.candidates.map(c => c.name).sort(), [name(103), name(89)].sort(), 'غير المستوفي لا يُعرض');
    assert.equal(b.candidates[b.knight].name, name(89)); assert.equal(b.knightDays, 2); assert.equal(b.knightPointsTenths, 5290);
    for (const c of b.candidates) assert.deepEqual(Object.keys(c).sort(), ['days', 'name']);
    assert.equal(b.candidates.find(c => c.name === name(103)).days, 1);
    assert.equal(asr.halaqas[2].candidates.length, 1);
    assert.equal(b.teacherName, 'معلم وهمي B'); assert.equal(asr.stageName, 'مرحلة وهمية أولى'); assert.equal(asr.weekLabel, LABEL);
    assert.deepEqual([1, 2, 3, 4].map(plan().daysPhrase), ['فارس اليوم مرة واحدة هذا الأسبوع', 'فارس اليوم مرتين هذا الأسبوع',
        'فارس اليوم 3 مرات هذا الأسبوع', 'فارس اليوم 4 مرات هذا الأسبوع']);
});

test('ن7 الانتقال: «التالي» أثناء الحركة يُتجاهل، والوقوف 60 ث ثم وحده، و«أعد هذه الحلقة» من سؤالها، وPageUp بلا أثر', () => {
    const c = tvClock(); c.state.receive(tvSnapshot()); c.state.receive(payload());
    c.state.receive({ type: 'revealNext', id: 'r1' }); assert.equal(c.scene(), 'h0');
    const at0 = c.at();
    c.run(STAND[0] - 1); c.state.receive({ type: 'revealNext', id: 'r1' }); assert.equal(c.scene(), 'h0', 'قبل الوقوف يُتجاهل');
    assert.equal(c.at(), at0);
    c.run(1); c.state.receive({ type: 'revealNext', id: 'other' }); assert.equal(c.scene(), 'h0', 'رسالة إعلان آخر لا أثر لها');
    c.state.revealNext(); assert.equal(c.scene(), 'h1', 'التالي عند الوقوف (مفتاح الشاشة)');
    c.run(STAND[1] + 60000 - 1); assert.equal(c.scene(), 'h1');
    c.run(1); assert.equal(c.scene(), 'h2', 'وحده بعد 60 ث من الوقوف');
    c.run(5000); c.state.receive({ type: 'revealReplay', id: 'r1' }); const replayAt = c.at();
    assert.equal(c.scene(), 'h2'); c.run(STAND[2] - 1); c.state.revealNext(); assert.equal(c.scene(), 'h2', 'الإعادة من السؤال: الحركة كاملة');
    assert.equal(c.at(), replayAt);
    // مدة الوقوف مطفأة: لا انتقال وحده (ولا من الافتتاح، كما في النموذج).
    const off = tvClock(); off.state.receive(tvSnapshot()); off.state.receive(payload({ holdSeconds: 0 }));
    off.run(600000); assert.equal(off.scene(), 'opening');
    off.state.revealNext(); off.run(STAND[0] + 600000); assert.equal(off.scene(), 'h0');
    off.state.revealNext(); assert.equal(off.scene(), 'h1');
    const s30 = tvClock(); s30.state.receive(tvSnapshot()); s30.state.receive(payload({ holdSeconds: 30 })); s30.state.revealNext();
    s30.run(STAND[0] + 30000); assert.equal(s30.scene(), 'h1');
    // المفاتيح: المسافة والأسهم وPageDown ⇒ التالي؛ PageUp ⇒ السابق؛ لا شيء والتركيز في حقل.
    const act = tvjs().revealKeyAction;
    for (const key of [' ', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'PageDown']) assert.equal(act(key, { tagName: 'BODY' }), 'next', key);
    assert.equal(act('PageUp', { tagName: 'BODY' }), 'prev');
    for (const key of ['Enter', 'a', 'r', 'F']) assert.equal(act(key, { tagName: 'BODY' }), null, key);
    for (const tagName of ['INPUT', 'TEXTAREA', 'SELECT']) assert.equal(act(' ', { tagName }), null, tagName);
    assert.equal(act(' ', { tagName: 'DIV', isContentEditable: true }), null);
});

test('ن7 المفاتيح في الصفحتين: صفحة المشرف ترسل «التالي» عبر القناة أثناء الإعلان فقط، ونافذة الشاشة تتقدّم بالمسافة وPageDown', async () => {
    const h = withNew(); h.connect('asr');
    const key = (k, target = { tagName: 'BODY' }) => { const e = { key: k, target, prevented: false, preventDefault() { this.prevented = true; } }; h.ctx.ev = e; h.run('tvRevealKeydown(ev)'); return e; };
    const count = () => h.state.sent.filter(m => m.type === 'revealNext').length;
    assert.equal(key(' ').prevented, false); assert.equal(count(), 0, 'بلا إعلان لا أثر');
    h.run('startTvReveal()');
    assert.equal(key(' ').prevented, true); assert.equal(count(), 1);
    key('PageDown'); key('ArrowLeft'); assert.equal(count(), 3);
    assert.equal(key('PageUp').prevented, true); assert.equal(count(), 3);
    assert.equal(h.state.sent.filter(m => m.type === 'revealPrev').length, 1, 'PageUp يرسل السابق');
    key(' ', { tagName: 'INPUT' }); assert.equal(count(), 3, 'لا يعمل والتركيز في حقل إدخال');
    // نافذة الشاشة الحقيقية: مستمع المفاتيح فيها.
    const tv = await openTv();
    try {
        await tv.post(tvSnapshot()); await tv.post(payload());
        await tv.page.waitForFunction(() => document.getElementById('reveal')?.dataset.scene === 'opening');
        await tv.page.keyboard.press('PageUp'); await tv.page.waitForTimeout(100);
        assert.equal(await tv.page.evaluate(() => document.getElementById('reveal').dataset.scene), 'opening');
        await tv.page.keyboard.press('Space');
        await tv.page.waitForFunction(() => document.getElementById('reveal').dataset.scene === 'h0');
        assert.deepEqual(tv.errors, []);
    } finally { await tv.close(); }
});

test('ن8 الختام يبقى حتى ينهيه المشرف، ثم يعود الدوران العادي', () => {
    const c = tvClock(), day = { dayKnights: [{ stage: 'حلقة', names: ['فارس يوم وهمي'] }] };
    c.state.receive(tvSnapshot(day)); c.state.receive(payload());
    for (let i = 0; i < 3; i++) { c.state.revealNext(); c.run(STAND[i]); }
    c.state.revealNext(); assert.equal(c.scene(), 'finale');
    c.run(30 * 60000); assert.equal(c.scene(), 'finale', 'لا انتقال وحده من الختام');
    const slide = c.state.view().slide; c.state.advance(); assert.equal(c.state.view().slide, slide);
    c.state.revealNext(); assert.equal(c.state.view().reveal, null, '«التالي» في الختام ينهيه');
    c.state.receive(tvSnapshot(day)); c.state.advance();
    assert.equal(c.state.view().slide, 1, 'الدوران عاد');
    const e = tvClock(); e.state.receive(tvSnapshot()); e.state.receive(payload());
    e.state.receive({ type: 'revealEnd', id: 'r1' }); assert.equal(e.state.view().reveal, null, 'رسالة الإنهاء');
});

test('ن9 «اكتمل الإعلان» عند الختام فقط، والعلامة تُكتب مرة واحدة بالمفتاح الصحيح ولا تُمسح عند إعادة الإعلان', async () => {
    const c = tvClock(); c.state.receive(tvSnapshot()); c.state.receive(payload());
    for (let i = 0; i < 3; i++) { c.state.revealNext(); c.run(STAND[i]); assert.deepEqual(c.posted, [], 'لا رسالة قبل الختام'); }
    c.state.revealNext();
    assert.deepEqual(c.posted, [{ type: 'revealDone', id: 'r1', weekStart: WEEK, period: 'asr' }]);
    c.run(60000); assert.equal(c.posted.length, 1);
    // المشرف: يكتب العلامة في وثيقة الموسم مرة واحدة، ثم «أعد إعلان الفرسان» لا يمسحها.
    const h = withNew(); h.connect('asr');
    h.run('startTvReveal()');
    const start = h.state.sent.find(m => m.type === 'revealStart');
    h.ctx.done = { type: 'revealDone', id: start.id, weekStart: WEEK, period: 'asr' };
    await h.run('receiveTvRevealDone(done)'); await h.run('receiveTvRevealDone(done)');
    assert.deepEqual(h.state.writes, [['general', 's1', WEEK + '|asr']]);
    assert.equal(h.snapshot().stages.find(s => s.period === 'asr').revealPending, undefined, 'بعد العلامة: لا «ترقبوا»');
    h.run('renderGeneralTvReveal(); startTvReveal()');
    const again = h.state.sent.filter(m => m.type === 'revealStart').at(-1);
    assert.notEqual(again.id, start.id);
    h.ctx.done2 = { ...h.ctx.done, id: again.id }; await h.run('receiveTvRevealDone(done2)');
    assert.equal(h.state.writes.length, 1, 'لا كتابة ثانية'); assert.ok(h.state.season.revealedWeeks[WEEK + '|asr'], 'العلامة باقية');
    h.ctx.stale = { type: 'revealDone', id: 'unknown', weekStart: WEEK, period: 'maghrib' }; await h.run('receiveTvRevealDone(stale)');
    assert.equal(h.state.writes.length, 1, 'رسالة لإعلان لم يبدأه هذا المشرف لا تكتب');
    // الكتابة في programs-store.js: خريطة revealedWeeks بمسار حقل وطابع الخادم، بلا مساس بسجل الفرسان ولا القفل.
    const store = read('programs-store.js');
    const m = /\n    markKnightsRevealed: async \(programId, seasonId, key\) => \{[\s\S]*?\n    \},\n/.exec(store);
    assert.ok(m, 'markKnightsRevealed');
    const calls = [];
    const api = vm.runInNewContext('({' + m[0] + '})', { doc: (...a) => a.join('/'), db: 'db', PROGRAMS: 'programs', SEASONS: 'seasons',
        serverTimestamp: () => 'SERVER_TS', updateDoc: async (ref, patch) => { calls.push([ref, patch]); } });
    assert.deepEqual(copy(await api.markKnightsRevealed('general', 's1', WEEK + '|asr')), { success: true });
    assert.deepEqual(copy(calls), [['db/programs/general/seasons/s1', { ['revealedWeeks.' + WEEK + '|asr']: 'SERVER_TS' }]]);
    assert.doesNotMatch(m[0], /weekKnightsLog|lockedAt|frozenWeeks|deleteField/);
    assert.equal((await api.markKnightsRevealed('summer', 's1', 'x')).success, false);
});

test('ن10 إن لم يُجرَ الإعلان: تبقى «ترقبوا» في الأيام التالية حتى يُجرى، ولا أسماء قبل الإعلان', () => {
    for (const today of ['2026-12-06', '2026-12-08', '2026-12-09']) {
        const h = withNew({ today });
        for (const st of h.snapshot().stages) {
            assert.ok(st.revealPending, today + ' ' + st.period);
            const slides = tvjs().makeSlides({ stages: [st] }, st.period);
            assert.ok(slides.some(s => s.kind === 'revealTeaser'));
            assert.ok(!slides.some(s => s.kind === 'weekKnights'), 'لا شريحة بأسماء الفرسان');
        }
    }
    const h = withNew({ revealed: { [WEEK + '|asr']: { seconds: 9 }, [WEEK + '|maghrib']: { seconds: 9 } } });
    for (const st of h.snapshot().stages) {
        assert.equal(st.revealPending, undefined);
        assert.ok(tvjs().makeSlides({ stages: [st] }, st.period).some(s => s.kind === 'weekKnights'), 'بعد العلامة تعود شريحة الفرسان');
    }
});

test('ن11 العصر والمغرب مستقلان في الزر والحالة والقسائم', () => {
    const h = withNew({ revealed: { [WEEK + '|asr']: { seconds: 9 } }, tvReveal: { holdSeconds: 60, sound: true, sponsors: SPONSORS } });
    const st = Object.fromEntries(h.snapshot().stages.map(s => [s.period, s]));
    assert.equal(st.asr.revealPending, undefined); assert.ok(st.maghrib.revealPending);
    h.connect('maghrib'); h.run('renderGeneralTvReveal()');
    assert.equal(h.element('tvRevealStart').hidden, false); assert.equal(h.element('tvRevealAgain').hidden, true);
    h.run('startTvReveal()');
    const msg = h.state.sent.find(m => m.type === 'revealStart');
    assert.equal(msg.period, 'maghrib'); assert.equal(msg.stageName, 'مرحلة وهمية ثانية');
    // الشاشة: رسالة فترة أخرى لا تبدأ الإعلان.
    const c = tvClock(); c.state.receive(tvSnapshot()); c.state.receive(payload({ period: 'maghrib' }));
    assert.equal(c.state.view().reveal, null);
    // القسائم لكل فترة وحدها.
    const asr = copy(h.run("buildKnightsReveal('asr')")), mag = copy(h.run("buildKnightsReveal('maghrib')"));
    assert.deepEqual(asr.vouchers.map(v => v.sponsor), ['لقمة المنقوشة', 'شاورما مكس', 'وقت المنقوشة']);
    assert.deepEqual(mag.vouchers.map(v => v.sponsor), ['وقت المنقوشة', 'لقمة المنقوشة', 'شاورما مكس']);
});

test('ن12 الحساب لا يُمَس: الفارس والنقاط والمرشحون من السطر المقفل، بترتيب الإعلان على بيانات بشكل 2026-11-29', () => {
    const h = withNew();
    const pick = period => copy(h.run(`buildKnightsReveal('${period}')`)).message.halaqas.map(x => [x.candidates[x.knight].name, x.knightPointsTenths / 10]);
    assert.deepEqual(pick('asr'), [[name(20), 467.6], [name(89), 529], [name(57), 1313.8]]);
    assert.deepEqual(pick('maghrib'), [[name(62), 3043.6], [name(25), 939], [name(30), 1626.4]]);
    // سطر غير مقفل لا يدخل الإعلان.
    const rows = weekRows(); delete rows[0].lockedAt;
    const u = withNew({ rows });
    assert.deepEqual(copy(u.run("buildKnightsReveal('asr')")).message.halaqas.map(x => x.halaqaName), ['حلقة وهمية B', 'حلقة وهمية C']);
});

test('ن12 دوال الحسم والقفل والرسائل ونصوص سطر الفرسان بلا تغيير عن 4a9221c', () => {
    const base = baseFile('index.html');
    const prior = require('./helpers/near-audit.cjs').beforeNear(html);
    for (const n of ['getLockedWeekKnights', 'lockWeekRows', 'lockKnightsForMessage', 'ensureWeekKnightsFrozen', 'knightsFreezeRow', 'buildWeekKnightsRow',
        'buildRevealSteps', 'knightsStoredSeason', 'knightsDisplayWeekStart', 'buildWeeklyKnightsAnnouncement', 'copyWeeklyKnightsAnnouncement',
        'renderWeekKnightsReview', 'rankHalaqaWeekKnights', 'getDayHalaqaKnights'])
        assert.equal(source(n, prior), source(n, base), n);
    const beforeBatch12 = require('./helpers/batch-12-audit.cjs').beforeBatch12;
    for (const n of ['buildGeneralWeeklyMessage', 'knightsMessageLines'])
        assert.equal(source(n, beforeBatch12(html)), source(n, base), n + ' قبل الدفعة 12');
    const store = read('programs-store.js'), baseStore = baseFile('programs-store.js');
    for (const n of ['saveWeekKnightsRows', 'lockWeekRows', 'refreezeWeekKnightsRow', 'saveRisingStar', 'updateSettings']) {
        // من بداية الدالة إلى بداية الخاصية التالية في الكائن (أياً كان شكل نهايتها).
        const cut = t => { const i = t.indexOf('\n    ' + n + ': async'), re = /\n(?:    (?:[A-Za-z]\w*[:,]|\/\/)|\n)/g; assert.ok(i >= 0, n); re.lastIndex = i + 1; return t.slice(i, re.exec(t).index); };
        assert.equal(cut(store), cut(baseStore), n);
    }
    for (const f of ['firestore.rules', 'auth.js', 'data-store.js', 'general-points.js']) assert.equal(require('./helpers/near-audit.cjs').beforeNear(read(f), f), baseFile(f), f);
});

test('ن13 الصوت: مؤثرات مولّدة بالكود بلا ملف صوت ولا موسيقى ولا مذبذب، وإعداد الصوت يُحترم', async () => {
    const js = read('tv-reveal.js');
    assert.doesNotMatch(js, /new Audio\b|<audio|createElement\(['"]audio|\.(mp3|wav|ogg|m4a|aac|flac)\b|createOscillator|OscillatorNode/);
    assert.match(js, /createBufferSource/);
    assert.ok(!fs.readdirSync(path.join(root, 'assets'), { recursive: true }).some(f => /\.(mp3|wav|ogg|m4a|aac|flac)$/i.test(String(f))), 'لا ملف صوت');
    for (const sound of [false, true]) {
        const h = await openTv({ audioSpy: true });
        try {
            await h.post(tvSnapshot()); await h.post(payload({ sound }));
            await h.page.waitForFunction(() => document.getElementById('reveal')?.dataset.scene === 'opening');
            await h.post({ type: 'revealNext', id: 'r1' });
            await h.page.waitForFunction(() => document.getElementById('reveal').dataset.scene === 'h0');
            await h.page.waitForTimeout(2600);
            const v = await h.page.evaluate(() => ({ audio: window.__audio, tags: window.__audioTags }));
            assert.equal(v.tags, 0, 'لا عنصر صوت');
            if (sound) assert.ok(v.audio >= 1, 'الصوت يعمل ⇒ سياق صوت واحد على الأقل');
            else assert.equal(v.audio, 0, 'الصوت مطفأ ⇒ لا سياق صوت');
            assert.deepEqual(h.errors, []);
        } finally { await h.close(); }
    }
});

test('ن14 الصلاة تنهي الإعلان بلا علامة، ولقطة النبض لا تعيده ولا تقطعه', () => {
    const c = tvClock(); c.state.receive(tvSnapshot()); c.state.receive(payload()); c.state.revealNext();
    const at = c.at(); c.run(30000);
    c.state.receive(tvSnapshot()); assert.equal(c.scene(), 'h0'); assert.equal(c.at(), at, 'النبض لا يعيد المشهد');
    c.state.setPrayer('المغرب'); assert.equal(c.state.view().reveal, null);
    c.run(600000); assert.deepEqual(c.posted, [], 'لا «اكتمل» ولا علامة');
    c.state.receive(payload({ id: 'r2' })); assert.equal(c.state.view().reveal, null, 'لا بدء أثناء الصلاة');
    c.state.setPrayer(null); assert.equal(c.state.view().reveal, null, 'يُعاد بزره بعد الصلاة');
    c.state.receive(payload({ id: 'r3' })); assert.equal(c.scene(), 'opening');
    // مراقب الاتصال كما هو: 90 ث صمت تمحو كل شيء.
    const d = tvClock(); d.state.receive(tvSnapshot()); d.state.receive(payload()); d.run(90000); d.state.checkConnection();
    assert.equal(d.state.view().snapshot, null); assert.equal(d.state.view().reveal, null);
});

test('ن15 قسيمة الفارس: المقابلة الست على بيانات 2026-11-29، والحمولة المرسلة للشاشة بلا أي قيمة قسيمة', () => {
    const h = withNew({ tvReveal: { holdSeconds: 60, sound: true, sponsors: SPONSORS } });
    const pairs = period => copy(h.run(`buildKnightsReveal('${period}')`)).message.halaqas.map(x => [x.candidates[x.knight].name, x.sponsor?.name ?? null]);
    assert.deepEqual(pairs('asr').sort(), [[name(57), 'وقت المنقوشة'], [name(89), 'شاورما مكس'], [name(20), 'لقمة المنقوشة']].sort());
    assert.deepEqual(pairs('maghrib').sort(), [[name(62), 'وقت المنقوشة'], [name(30), 'شاورما مكس'], [name(25), 'لقمة المنقوشة']].sort());
    h.connect('asr'); h.run('startTvReveal()');
    const sent = h.state.sent.find(m => m.type === 'revealStart');
    assert.ok(sent, 'رسالة البدء أُرسلت');
    assert.ok(!deepKeys(sent).includes('value'), 'لا مفتاح قيمة في الحمولة');
    for (const s of [...sent.sponsors, ...sent.halaqas.map(x => x.sponsor).filter(Boolean)]) assert.deepEqual(Object.keys(s).sort(), ['logo', 'name']);
    assert.deepEqual(sent.sponsors.map(s => s.name), SPONSORS.map(s => s.name), 'الشريطان بالداعمين كلهم بترتيب القائمة');
    assert.doesNotMatch(JSON.stringify(sent), /ريال/);
    // الحالات: فرسان أقل، أكثر، تساوي نقاط (ترتيب الحلقة)، داعم بلا قيمة، بلا داعمين.
    const v = (knights, sponsors) => copy(h.run(`knightsRevealVouchers(${JSON.stringify(knights)}, ${JSON.stringify(sponsors)})`)).map(s => s?.name ?? null);
    const k = (pointsTenths, halaqaOrder) => ({ pointsTenths, halaqaOrder });
    const four = [...SPONSORS, { name: 'داعم رابع', logo: '', value: 30 }];
    assert.deepEqual(v([k(10, 1), k(20, 2)], four), ['وقت المنقوشة', 'داعم رابع'], 'أقل: يأخذون القسائم الأعلى');
    assert.deepEqual(v([k(1, 1), k(2, 2), k(3, 3), k(4, 4)], SPONSORS.slice(0, 2)), [null, null, 'لقمة المنقوشة', 'وقت المنقوشة'], 'أكثر: الزائد بلا داعم');
    assert.deepEqual(v([k(50, 7), k(50, 3)], SPONSORS.slice(0, 2)), ['لقمة المنقوشة', 'وقت المنقوشة'], 'تساوٍ: ترتيب الحلقة');
    assert.deepEqual(v([k(9, 1), k(8, 2), k(7, 3)], [{ name: 'بلا قيمة', logo: '', value: null }, { name: 'قيمة 5', logo: '', value: 5 }, { name: 'بلا قيمة 2', logo: '', value: null }]),
        ['قيمة 5', 'بلا قيمة', 'بلا قيمة 2'], 'بلا قيمة: بعد ذوات القيمة وبترتيب القائمة');
    assert.deepEqual(v([k(9, 1)], []), [null], 'بلا داعمين');
    const none = withNew(); none.connect('asr'); none.run('startTvReveal()');
    const plain = none.state.sent.find(m => m.type === 'revealStart');
    assert.deepEqual(plain.sponsors, []); assert.ok(plain.halaqas.every(x => x.sponsor === null));
});

test('ن16 اختبارات الشاشة القائمة خضراء، ولم يُحذف منها أي تأكيد', () => {
    const files = ['tests/step8c-tv-local.test.cjs', 'tests/tv-design-local.test.cjs', 'tests/tv-isha-iqama-local.test.cjs', 'tests/knights-tv-points-local.test.cjs'];
    for (const f of files) {
        const count = t => (t.match(/assert\.\w+\(/g) || []).length;
        assert.ok(count(read(f)) >= count(baseFile(f)), f + ': عدد التأكيدات لم ينقص');
    }
    // داخل مشغّل الاختبار يرث الابن NODE_TEST_CONTEXT فيصمت مخرجه؛ نحذفه ليطبع ملخصه.
    const env = { ...process.env }; delete env.NODE_TEST_CONTEXT;
    // ملفاً بعد ملف: اختبارات المتصفح الزمنية تتعثر تحت الحمل المتوازي (كما تعثّر ر5 على الأساس 4a9221c).
    const r = cp.spawnSync(process.execPath, ['--test', '--test-concurrency=1', ...files], { cwd: root, encoding: 'utf8', timeout: 600000, env });
    assert.equal(r.status, 0, (r.stdout || '').split('\n').filter(l => /^not ok|✖|# fail/.test(l)).join('\n'));
    assert.match(r.stdout, /# fail 0|ℹ fail 0/);
});

// م1 (بروفة بوابة البيئة 2026-12-04): «التالي» في الافتتاح ثم أول إطار للحلقة يتأخر (رسم ثقيل) ⇒ كانت آلة الحالات تعدّ الوقوف من لحظة الرسالة
// والصورة متأخرة عنها، فيُقبل «التالي» أثناء الاسم الكبير. يُحاكى التأخر بتعطيل الخيط 2500 مللي بعد بناء المشهد وقبل أول إطار له (مهمة مصغّرة).
test('ن7 (م1): «التالي» في الافتتاح عند 1 و5 و20 ث يبدأ الحلقة الأولى بساعة مشهد صفرية، والضغط أثناء الاسم الكبير يُتجاهل حتى مع تأخر الإطار الأول', async () => {
    const single = payload({ halaqas: [tvHalaqa(REAL[2], 1, 1), tvHalaqa(REAL[1], 2, 2)] });   // الحلقة الأولى بمرشح واحد: الوقوف عند 16000
    const STAND0 = 16000;
    for (const skip of [1000, 5000, 20000]) {
        const h = await openTv();
        try {
            await h.page.evaluate(() => {
                const animate = Element.prototype.animate;
                Element.prototype.animate = function (frames, options) {
                    if (window.__stallNext && options && options.duration === 1e9) {     // ساعة المشهد الجديد: أول حركة فيه
                        window.__stallNext = false;
                        queueMicrotask(() => { window.__stalled = (window.__stalled || 0) + 1; const t = performance.now(); while (performance.now() - t < 2500); });
                    }
                    return animate.call(this, frames, options);
                };
            });
            await h.post(tvSnapshot()); await h.post(single);
            await h.page.waitForFunction(() => window.TvReveal?.current()?.name === 'opening', null, { timeout: 20000 });
            await h.page.waitForTimeout(skip);
            await h.page.evaluate(() => { window.__stallNext = true; });
            const sent = Date.now();
            await h.post({ type: 'revealNext', id: 'r1' });
            await h.page.waitForFunction(() => window.TvReveal.current()?.name === 'h0' && window.TvReveal.current().clock.currentTime > 0, null, { timeout: 20000 });
            const first = await h.page.evaluate(() => window.TvReveal.current().clock.currentTime);
            assert.ok(first < 400, skip + ': ساعة مشهد الحلقة الأولى تبدأ من الصفر (' + first + ')');
            assert.ok(Date.now() - sent > 2000, skip + ": التأخر المُحاكى وقع فعلاً");
            const clock = () => h.page.evaluate(() => window.TvReveal.current().clock.currentTime);
            const until = async ms => { await h.page.waitForFunction(m => window.TvReveal.current().clock.currentTime >= m, ms, { timeout: 30000 }); };
            // أثناء الاسم الكبير (قبل الوقوف المرئي بـ1.2 ث): يُتجاهل.
            await until(STAND0 - 1200);
            await h.post({ type: 'revealNext', id: 'r1' }); await h.page.waitForTimeout(150);
            assert.equal(await h.page.evaluate(() => window.TvReveal.current().name), 'h0', skip + ': «التالي» أثناء الاسم الكبير يُتجاهل (الساعة ' + Math.round(await clock()) + ')');
            // عند الوقوف المرئي: يُقبل.
            await until(STAND0 + 300);
            await h.post({ type: 'revealNext', id: 'r1' });
            await h.page.waitForFunction(() => document.getElementById('reveal').dataset.scene === 'h1', null, { timeout: 5000 });
            assert.deepEqual(h.errors, []);
        } finally { await h.close(); }
    }
});
