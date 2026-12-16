'use strict';
// «متابعة إدخال المعلمين» (البطاقة: notes/features/teacher-entry-followup-card.md، أمثلة القبول م1 إلى م18).
// بلا شبكة ولا كتابة: الدوال تُستخرج من index.html كما هي وتُشغَّل في vm بالطريقة نفسها في home-local وsupervisor-edit-local.
// الحساب يمر بـ getSchoolDayInfo وgetAttendanceState وgeneralAttendanceStart وgeneralTodaySummary الحقيقية.
// الحارس الوحيد الذي ينجح قبل البناء: م18 (بصمات الملفات المحمية). م13 وم16 فحص ساكن، وقياسهما الحقيقي لوكيل التصوير.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const copy = value => JSON.parse(JSON.stringify(value));
const FEMININE_LINE = 'const TEACHER_FOLLOWUP_FEMININE = false; // البنات: true';
// الجولة 3: نص الدليل بصيغتيه [المذكر، المؤنث] حرفياً كما في أمر fix3.
const HELP3 = ['لكل حلقة في كل يوم دراسي: هل أُدخلت حال كل طالب (سمّع، أو غاب، أو حضر بلا تسميع)، ومن بقي. «اكتمل» تعني أن لكل طالب حالاً في ذلك اليوم، لا أن الجميع سمّعوا. والجدول لا يقيس من أدخل ولا متى. ويوم الإجازة يظهر «إجازة» إذا أُضيف في التقويم الدراسي.',
    'لكل حلقة في كل يوم دراسي: هل أُدخلت حال كل طالبة (سمّعت، أو غابت، أو حضرت بلا تسميع)، ومن بقيت. «اكتمل» تعني أن لكل طالبة حالاً في ذلك اليوم، لا أن الجميع سمّعن. والجدول لا يقيس من أدخل ولا متى. ويوم الإجازة يظهر «إجازة» إذا أُضيف في التقويم الدراسي.'];

function source(name, text = html) {
    const start = text.search(new RegExp(`(?:async )?function ${name}\\(`));
    assert.ok(start >= 0, 'الدالة غير موجودة: ' + name);
    for (let end = text.indexOf('}', start); end >= 0; end = text.indexOf('}', end + 1)) {
        const candidate = text.slice(start, end + 1);
        try { new vm.Script(`(${candidate})`); return candidate; } catch {}
    }
    throw Error(name);
}
function between(startMark, endMark) {
    const start = html.indexOf(startMark), end = html.indexOf(endMark, start);
    assert.ok(start >= 0 && end > start, 'المقطع غير موجود: ' + startMark);
    return html.slice(start, end);
}

// ===== بيانات أمثلة القبول (القسم 12): 5 حلقات بأعداد 18 و20 و16 و18 و20، اليوم الثلاثاء 2026-12-15 =====
const TODAY = '2026-12-15';
const IDS = ['a', 'b', 'c', 'd', 'e'], NAMES = ['أ', 'ب', 'ج', 'د', 'هـ'], COUNTS = [18, 20, 16, 18, 20];
const PAST_DATES = ['2026-12-01', '2026-12-02', '2026-12-06', '2026-12-07', '2026-12-08', '2026-12-09', '2026-12-13', '2026-12-14'];
const at = (date, hhmm) => Date.parse(`${date}T${hhmm}:00+03:00`);
function settings() {
    return { workingDays: [0, 1, 2, 3], stages: [], grades: [{ id: 'excellent', name: 'ممتاز' }, { id: 'good', name: 'جيد' }],
        teachers: IDS.map((id, i) => ({ id: 't' + id, name: 'معلم ' + NAMES[i] })),
        halaqas: IDS.map((id, i) => ({ id, name: NAMES[i], teacherId: 't' + id, active: true })) };
}
function season() {
    return { id: 'season-1', termStart: '2026-12-01', termEnd: '2027-01-28', calendar: [], frozenWeeks: { '2026-11-29': true, '2026-12-06': true } };
}
// م1: الأحد مكتمل؛ الإثنين أ بقي 2؛ الثلاثاء: أ لم تبدأ، ب سُجّل 8 (سمّع 7 وغاب 1)، ج بقي 4، د وهـ مكتملتان.
// والأسبوع السابق المحسوم (م7): ج بقي 1 يوم الأربعاء 9-12.
function fixture() {
    const list = [];
    IDS.forEach((halaqaId, h) => {
        for (let i = 0; i < COUNTS[h]; i++) {
            const history = {};
            for (const date of PAST_DATES) history[date] = { attended: true };
            list.push({ id: list.length + 1, name: `${NAMES[h]} طالب ${String(i + 1).padStart(2, '0')}`, halaqaId, history });
        }
    });
    const of = id => list.filter(s => s.halaqaId === id);
    of('a').slice(-2).forEach(s => { delete s.history['2026-12-14']; });
    of('b').slice(0, 8).forEach((s, i) => {
        s.history[TODAY] = i === 7 ? { attended: false, absence: 'excused' }
            : { attended: true, entries: { e1: { kind: 'new', grade: 'excellent', spec: { from: [78, 1], to: [78, 20] }, at: at(TODAY, i === 3 ? '21:40' : '19:05') },
                e2: { kind: 'review', grade: 'good', spec: { from: [80, 1], to: [80, 42] }, at: at(TODAY, '19:00') } } };
    });
    of('c').slice(0, 12).forEach(s => { s.history[TODAY] = { attended: true }; });
    [...of('d'), ...of('e')].forEach(s => { s.history[TODAY] = { attended: true }; });
    delete of('c')[0].history['2026-12-09'];
    return list;
}

// الجولة 1 (fix1): خيارات الحزام: feminine يقلب ثابت التأنيث في نص vm وحده لا في الملف (ب3)،
// وtz يجعل المنطقة الافتراضية لـ Intl.DateTimeFormat منطقة أخرى غير الرياض (ب6-ج).
function harness(list = fixture(), today = TODAY, { feminine = false, tz = '' } = {}) {
    const state = { program: 'general', archived: false, season: season(), settings: settings(), navigation: [], writes: [], selected: [], toasts: [] };
    const elements = new Map();
    const element = id => {
        if (!elements.has(id)) elements.set(id, { id, style: {}, dataset: {}, innerHTML: '', textContent: '', title: '', contains: () => true, querySelectorAll: () => [] });
        return elements.get(id);
    };
    const IntlZone = !tz ? Intl : Object.assign(Object.create(Intl), {
        DateTimeFormat: function DateTimeFormat(locale, options) { return new Intl.DateTimeFormat(locale, { timeZone: tz, ...options }); } });
    const reads = new Set(['getCurrentProgramId', 'isCurrentSeasonArchived', 'getSettings', 'getCurrentSeason', 'getCurrentSeasonId', 'getCurrentProgram']);
    // كل دالة غير القراءة في مخزن البرامج تُسجَّل كتابةً؛ م17 يتطلب أن تبقى القائمة فارغة.
    const programs = new Proxy({
        getCurrentProgramId: () => state.program, isCurrentSeasonArchived: () => state.archived, getSettings: () => state.settings,
        getCurrentSeason: () => state.season, getCurrentSeasonId: () => state.season.id, getCurrentProgram: () => ({ id: state.program, settings: state.settings })
    }, { get: (target, key) => reads.has(key) ? target[key] : (...args) => { state.writes.push(String(key)); return { success: true }; } });
    const ctx = vm.createContext({ console, Date, Intl: IntlZone, Map, Set, Number, String, Object, Array, JSON, Math, Promise, encodeURIComponent,
        document: { getElementById: element, querySelectorAll: () => [] },
        window: { almahraPrograms: programs, addEventListener() {}, almahraData: { isReady: () => true } },
        // ب1: ما يحتاجه checkWeekKnightsOnLoad الحقيقية؛ ensureWeekKnightsFrozen بديل يكتب الحال المحلية كما تكتبها الأصلية.
        measureReady: () => true, canWriteView: () => true, showToast: (...args) => state.toasts.push(args),
        getProgramSettings: () => state.settings,
        goHome: id => state.navigation.push(id),
        renderStudentsGrid: () => state.selected.push('render'),
        saveData: () => state.writes.push('saveData'), openGeneralAbsenceModal: () => state.writes.push('openGeneralAbsenceModal'),
        // أجزاء الرئيسية الأخرى خارج هذا القسم (لها اختباراتها في home-local).
        getFollowupAbsentees: () => [], generalStalledMemorization: () => [], generalRecitationSupport: () => [],
        getGeneralSchoolDates: () => [], generalHomeFollowupCard: () => '', renderGeneralPerformance() {},
        quranMeta: { surahs: { references: Array.from({ length: 114 }, (_, i) => ({ name: { 77: 'سورة النبإ', 79: 'سورة النازعات' }[i] || 'سورة ' + (i + 1) })) } },
        fixtures: list });
    const run = code => vm.runInContext(code, ctx);
    run(`let students = fixtures, todayStr = '${today}'; const weekKnightsState = new Map();
        let generalStudentsHalaqa = ''; let generalHomeExpanded = { context: '', stalled: false, support: false };
        const ALL_DAY_NAMES = ['الأحد','الإثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];`);
    // let بدل const ليعدّ ب4 استدعاءاتها (أصل كل اسم سورة في أي سطر «ما سُمّع»)؛ النص نفسه بلا تغيير آخر.
    run(html.match(/const teacherDisplaySurah = .*;/)[0].replace('const ', 'let '));
    run(html.match(/const teacherNearSurah = .*;/)[0]);
    for (const name of ['isGeneralProgram', 'getStudentHalaqa', 'escapeHTML', 'schoolCivilDate', 'formatDateLocal', 'getWeekStartDate',
        'addDaysToDateStr', 'isSeasonCalendarComplete', 'isWorkingDay', 'getSchoolDayInfo', 'getAttendanceState', 'generalAttendanceStart',
        'generalTodaySummary', 'generalTodayCardHtml', 'renderGeneralHome', 'knightsStoredSeason', 'selectGeneralStudentsHalaqa',
        'teacherRangeLabel', 'teacherSavedEntryLabel', 'teacherFollowupWeekModel', 'countLabel', 'checkWeekKnightsOnLoad'])
        run(source(name));
    // بديل الحسم: يكتب الحال المحلية weekKnightsState كما تكتبها ensureWeekKnightsFrozen بعد نجاحها (السطر weekKnightsState.set(seasonId, season)).
    run(`async function ensureWeekKnightsFrozen() {
        const season = window.almahraPrograms.getCurrentSeason();
        if (fixtures.freezeFails) return { ok: false, error: 'تعذّر' };
        weekKnightsState.set(season.id, { ...season, frozenWeeks: { ...season.frozenWeeks, ...(fixtures.freezeWeek ? { [fixtures.freezeWeek]: true } : {}) } });
        return { ok: true };
    }`);
    const region = between('let teacherFollowupView', 'function teacherFollowupHalaqaWord(');
    if (feminine) assert.ok(region.includes(FEMININE_LINE), 'ثابت التأنيث في سطر مستقل: ' + FEMININE_LINE);
    run(feminine ? region.replace(FEMININE_LINE, FEMININE_LINE.replace('= false;', '= true;')) : region);
    for (const name of ['teacherFollowupHalaqaWord', 'teacherFollowupReminderText', 'teacherFollowupCellHtml', 'teacherFollowupDetailHtml',
        'teacherFollowupHtml', 'teacherFollowupStudentStart', 'teacherFollowupModelNow', 'teacherFollowupRender', 'teacherFollowupAction'])
        run(source(name));
    const content = () => element('teacherFollowupContent').innerHTML;
    return { state, list, ctx, run, element, content,
        model: () => copy(run('teacherFollowupModelNow()')),
        render: () => { run('renderGeneralHome()'); return content(); },
        act: data => { run(`teacherFollowupAction(${JSON.stringify(data)})`); return content(); },
        summary: () => copy(run('generalTodaySummary(students, todayStr, getProgramSettings(), getSchoolDayInfo(todayStr), getAttendanceState, generalAttendanceStart)')) };
}
const rowOf = (model, id) => model.rows.find(r => r.id === id);
const cellOf = (model, id, date) => rowOf(model, id).cells.find(c => c.date === date);
// خانة من العرض المولَّد: الزر أو العنصر داخل عمود اليوم المطلوب لصف الحلقة.
function cellMarkup(markup, halaqaId, date) {
    const match = markup.match(new RegExp(`<(button|span) [^>]*class="gef-cell[^"]*"[^>]*data-halaqa="${halaqaId}" data-date="${date}"[^>]*>[\\s\\S]*?</\\1>`));
    assert.ok(match, `خانة ${halaqaId} ${date}`);
    return match[0];
}
const detailOf = markup => (markup.match(/<tr class="gef-detail-row">[\s\S]*?<\/tr>/g) || []);
const text = markup => markup.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').replace(/ ([،:)]|$)/g, '$1').replace(/\( /g, '(').trim();

test('م1: خانات الثلاثاء «لم تبدأ» و«باقي 12» و«باقي 4» و«اكتمل» و«اكتمل»، والإثنين للحلقة أ «باقي 2» أغمق، والأربعاء شرطات', () => {
    const h = harness(), m = h.model();
    assert.deepEqual(m.days.map(d => d.date), ['2026-12-13', '2026-12-14', '2026-12-15', '2026-12-16']);
    assert.deepEqual(IDS.map(id => cellOf(m, id, TODAY).kind), ['none', 'left', 'left', 'ok', 'ok']);
    assert.deepEqual(IDS.map(id => cellOf(m, id, TODAY).left), [18, 12, 4, 0, 0]);
    assert.ok(IDS.every(id => cellOf(m, id, '2026-12-13').kind === 'ok'));
    assert.deepEqual([cellOf(m, 'a', '2026-12-14').kind, cellOf(m, 'a', '2026-12-14').left], ['left', 2]);
    assert.ok(IDS.every(id => cellOf(m, id, '2026-12-16').kind === 'future'));
    const markup = h.render();
    assert.match(cellMarkup(markup, 'a', TODAY), /gef-none-today[\s\S]*لم تبدأ/);
    assert.match(cellMarkup(markup, 'b', TODAY), /class="gef-cell gef-left"[\s\S]*باقي 12/);
    assert.match(cellMarkup(markup, 'c', TODAY), /باقي 4/);
    for (const id of ['d', 'e']) assert.match(cellMarkup(markup, id, TODAY), /gef-ok[\s\S]*✓<\/span> اكتمل/);
    assert.match(cellMarkup(markup, 'a', '2026-12-14'), /class="gef-cell gef-past"[\s\S]*باقي 2/);
    assert.equal((markup.match(/<span class="gef-cell gef-future" aria-label="لم يأتِ">—<\/span>/g) || []).length, 5);
});

test('م2: سطر الحال «باقي 34 طالباً في 3 حلقات» و«باقي طالبان في حلقة واحدة» (ب7-4) وسطر الحسم، ويطابق generalTodaySummary الحقيقية (34 و92)', () => {
    const h = harness(), m = h.model(), summary = h.summary();
    assert.equal(m.status.today, 'اليوم: باقي 34 طالباً في 3 حلقات');
    assert.equal(m.status.past, 'من أيام سابقة: باقي طالبان في حلقة واحدة');
    assert.equal(m.status.freeze, 'يُحسم الفرسان نهائياً بعد يوم الأربعاء');
    const todayLeft = m.rows.reduce((n, r) => n + r.cells[m.todayIndex].left, 0), todayTotal = m.rows.reduce((n, r) => n + r.cells[m.todayIndex].total, 0);
    assert.equal(todayLeft, summary.unrecorded); assert.equal(todayTotal, summary.total);
    assert.deepEqual([summary.unrecorded, summary.total], [34, 92]);
    const status = text(h.render().match(/<div class="gef-status">[\s\S]*?<\/div>/)[0]);
    assert.equal(status, 'اليوم: باقي 34 طالباً في 3 حلقات من أيام سابقة: باقي طالبان في حلقة واحدة يُحسم الفرسان نهائياً بعد يوم الأربعاء');
});

test('م3: ترتيب الصفوف أ ثم ب ثم ج ثم د ثم هـ؛ والناقص يوم الأحد فقط يأتي بعد ناقص اليوم وقبل المكتمل', () => {
    assert.deepEqual(harness().model().rows.map(r => r.id), IDS);
    const list = fixture();
    delete list.find(s => s.halaqaId === 'd').history['2026-12-13'];
    assert.deepEqual(harness(list).model().rows.map(r => r.id), ['a', 'b', 'c', 'd', 'e']);
    // هـ ناقصة الأحد فقط ⇒ تتقدم على د المكتملة رغم ترتيب الحلقات.
    const other = fixture();
    delete other.find(s => s.halaqaId === 'e').history['2026-12-13'];
    assert.deepEqual(harness(other).model().rows.map(r => r.id), ['a', 'b', 'c', 'e', 'd']);
    // الأكثر باقياً اليوم أولاً: ج تُكمل 11 فيبقى لها 15 فتتقدم على ب (12).
    const more = fixture();
    more.filter(s => s.halaqaId === 'c').slice(1, 12).forEach(s => { delete s.history[TODAY]; });
    assert.deepEqual(harness(more).model().rows.map(r => r.id), ['a', 'c', 'b', 'd', 'e']);
});

test('م4: خانة اليوم للحلقة ب تفتح التفصيل تحت صفها بملخصه و12 اسماً وزر التذكير في أعلاه و«عرض ما سُمّع (7)» مطوي، والخانة الأخرى تغلق الأولى', () => {
    const h = harness();
    h.render();
    const markup = h.act({ gef: 'cell', halaqa: 'b', date: TODAY });
    const details = detailOf(markup);
    assert.equal(details.length, 1);
    assert.ok(markup.indexOf(details[0]) > markup.indexOf('data-halaqa="b" data-date="2026-12-16"'), 'التفصيل تحت صف ب');
    assert.ok(markup.indexOf(details[0]) < markup.indexOf('data-halaqa="c" data-date="2026-12-13"'), 'وقبل صف ج');
    const detail = details[0];
    assert.match(text(detail), /^ب · الثلاثاء 15-12 إغلاق ×/);
    assert.match(text(detail), /سُجّل 8 من 20 \(سمّع 7، غاب 1\) · آخر إدخال 21:40/);
    assert.equal((detail.match(/class="gef-chip"/g) || []).length, 12);
    assert.match(detail, /لم يُسجَّل بعد \(12\)/);
    assert.ok(detail.indexOf('gef-remind') < detail.indexOf('gef-chips'), 'زر التذكير في الأعلى');
    assert.match(detail, /aria-expanded="false">عرض ما سُمّع \(7\)/);
    assert.doesNotMatch(detail, /class="gef-heard"/);
    assert.match(cellMarkup(markup, 'b', TODAY), /gef-open[\s\S]*aria-expanded="true"/);
    const opened = h.act({ gef: 'heard' });
    assert.match(detailOf(opened)[0], /<ul class="gef-heard">/);
    assert.match(detailOf(opened)[0], /<li><div class="gef-heard-name">ب طالب 01<\/div><div><b>الجديد:<\/b> النبأ 1 إلى 20، ممتاز<\/div><div><b>المراجعة:<\/b> النازعات 1 إلى 42، جيد<\/div><\/li>/);
    h.run('quranMeta = null');   // قبل تحميل خريطة المصحف: لا انهيار، والأسماء تبقى بلا أسطر
    assert.match(detailOf(h.render())[0], /<li><div class="gef-heard-name">ب طالب 01<\/div><\/li>/);
    const other = h.act({ gef: 'cell', halaqa: 'c', date: TODAY });
    assert.equal(detailOf(other).length, 1);
    assert.match(text(detailOf(other)[0]), /^ج · الثلاثاء 15-12/);
    assert.equal(detailOf(h.act({ gef: 'cell', halaqa: 'c', date: TODAY })).length, 0, 'ضغطها ثانية يطويه');
    h.act({ gef: 'cell', halaqa: 'c', date: TODAY });
    assert.equal(detailOf(h.act({ gef: 'close' })).length, 0, '«إغلاق ×» يطويه');
});

test('م5: زر التذكير رابط واتساب بلا رقم، نصه فيه الحلقة واليوم والتاريخ والأسماء الاثنا عشر، ولا يستدعي أي حفظ', () => {
    const h = harness();
    h.render();
    const detail = detailOf(h.act({ gef: 'cell', halaqa: 'b', date: TODAY }))[0];
    const href = detail.match(/<a class="gef-remind" href="([^"]+)">رسالة تذكير للمعلم<\/a>/)[1];
    assert.match(href, /^whatsapp:\/\/send\?text=/);
    assert.doesNotMatch(href, /phone=/);
    const message = decodeURIComponent(href.split('text=')[1]);
    const missing = h.list.filter(s => s.halaqaId === 'b').slice(8).map(s => s.name);
    assert.equal(message, ['السلام عليكم ورحمة الله وبركاته', 'بقي تسجيل 12 من طلاب حلقة ب لليوم الثلاثاء 15-12:', ...missing,
        'نأمل إكمال التسجيل قبل نهاية اليوم.', 'جزاكم الله خيراً'].join('\n'));
    const none = detailOf(h.act({ gef: 'cell', halaqa: 'a', date: TODAY }))[0];
    assert.equal(decodeURIComponent(none.match(/text=([^"]+)"/)[1]).split('\n')[1], 'لم يُسجَّل اليوم الثلاثاء 15-12 لحلقة أ بعد.');
    assert.deepEqual(h.state.writes, []);
});

test('م6: خانة الإثنين للحلقة أ: اسمان وسطر «المعلم لا يسجّل يوماً فائتاً…» وزر ينقل إلى الإنجاز والتحضير والحلقة أ مختارة، بلا زر تذكير', () => {
    const h = harness();
    h.render();
    const detail = detailOf(h.act({ gef: 'cell', halaqa: 'a', date: '2026-12-14' }))[0];
    assert.equal((detail.match(/class="gef-chip"/g) || []).length, 2);
    assert.match(text(detail), /المعلم لا يسجّل يوماً فائتاً\. تسجّله أنت من الإنجاز والتحضير بتاريخ الإثنين 14-12 افتح الإنجاز والتحضير ←/, 'ب7-8: السطر يسمّي يوم الخانة وتاريخها');
    assert.match(detail, /data-gef="go" data-halaqa="a">افتح الإنجاز والتحضير ←<\/button>/);
    assert.doesNotMatch(detail, /gef-remind|رسالة تذكير/);
    h.act({ gef: 'go', halaqa: 'a' });
    assert.deepEqual(h.state.navigation, ['page-students']);
    assert.equal(h.run('generalStudentsHalaqa'), 'a');
    assert.deepEqual(h.state.selected, ['render'], 'الاختيار عبر selectGeneralStudentsHalaqa نفسها');
    assert.deepEqual(h.state.writes, []);
});

test('م7: السهم السابق يعرض أسبوع 6-12 إلى 9-12 المحسوم («تم حسم هذا الأسبوع»، ب7-2) بشكل هادئ وتفصيل بلا زر ولا سطر تسجيل، والتالي يعود ثم يتعطل', () => {
    const h = harness();
    h.render();
    const markup = h.act({ gef: 'week', step: '-7' });
    const m = h.model();
    assert.equal(m.weekStart, '2026-12-06'); assert.equal(m.settled, true);
    assert.match(text(markup.match(/<span class="gef-week">[\s\S]*?<\/span>(?=<button)/)[0]), /^الأسبوع السابق: 6-12 إلى 9-12$/);
    assert.match(markup, /<div class="gef-status gef-status-done">تم حسم هذا الأسبوع<\/div>/);
    assert.doesNotMatch(markup, /اليوم:|من أيام سابقة|يُحسم الفرسان/);
    assert.match(cellMarkup(markup, 'c', '2026-12-09'), /class="gef-cell gef-left"[\s\S]*باقي 1/);
    assert.doesNotMatch(markup, /gef-past"|gef-none-past|gef-none-today|gef-today/);
    const detail = detailOf(h.act({ gef: 'cell', halaqa: 'c', date: '2026-12-09' }))[0];
    assert.doesNotMatch(detail, /gef-remind|gef-past-action|الإنجاز والتحضير/);
    assert.match(detail, /لم يُسجَّل بعد \(1\)/);
    const back = h.act({ gef: 'week', step: '7' });
    assert.equal(h.model().weekStart, '2026-12-13');
    assert.match(back, /data-step="7" aria-label="الأسبوع التالي" disabled>/);
    h.act({ gef: 'week', step: '7' });
    assert.equal(h.model().weekStart, '2026-12-13', 'لا يتجاوز الأسبوع الجاري');
});

test('م8: السابق يتعطل عند أسبوع بداية الفصل، وأيام ذلك الأسبوع قبل بداية الفصل لا تظهر أعمدة', () => {
    const h = harness();
    h.render(); h.act({ gef: 'week', step: '-7' });
    const markup = h.act({ gef: 'week', step: '-7' });
    const m = h.model();
    assert.equal(m.weekStart, '2026-11-29');
    assert.deepEqual(m.days.map(d => d.date), ['2026-12-01', '2026-12-02']);
    assert.equal(m.canPrevious, false);
    assert.match(markup, /data-step="-7" aria-label="الأسبوع السابق" disabled>/);
    assert.equal((markup.match(/<th scope="col">/g) || []).length, 2);
    assert.match(text(markup.match(/<span class="gef-week">[\s\S]*?<\/span>(?=<button)/)[0]), /^أسبوع: 1-12 إلى 2-12$/);
    h.act({ gef: 'week', step: '-7' });
    assert.equal(h.model().weekStart, '2026-11-29');
});

test('م9: يوم إجازة من التقويم داخل الأسبوع عموده «إجازة» غير قابل للضغط ولا يدخل في أي عدّ؛ والإجازة في عطلة أسبوعية لا تظهر', () => {
    const h = harness();
    h.state.season.calendar.push({ from: '2026-12-14', to: '2026-12-14', name: 'إجازة وهمية' }, { from: '2026-12-17', to: '2026-12-17', name: 'خميس' });
    const m = h.model(), markup = h.render();
    assert.deepEqual(m.days.map(d => [d.date, d.kind]), [['2026-12-13', 'school'], ['2026-12-14', 'holiday'], [TODAY, 'school'], ['2026-12-16', 'school']]);
    assert.ok(m.rows.every(r => r.cells[1].kind === 'holiday' && r.cells[1].total === 0 && r.cells[1].left === 0));
    assert.equal(m.status.past, '');
    assert.equal(m.status.today, 'اليوم: باقي 34 طالباً في 3 حلقات');
    assert.equal((markup.match(/<span class="gef-cell gef-holiday">إجازة<\/span>/g) || []).length, 5);
    assert.doesNotMatch(markup, /data-date="2026-12-14"/);
    assert.doesNotMatch(markup, /2026-12-17|17-12/);
});

test('م10: طالب أول يوم له في السجل هو الإثنين لا يُحسب يوم الأحد في المقام ولا في الباقي', () => {
    const list = fixture();
    list.push({ id: 999, name: 'د طالب جديد', halaqaId: 'd', history: { '2026-12-14': { attended: true }, [TODAY]: { attended: true } } });
    const m = harness(list).model();
    assert.deepEqual([cellOf(m, 'd', '2026-12-13').total, cellOf(m, 'd', '2026-12-13').left, cellOf(m, 'd', '2026-12-13').kind], [18, 0, 'ok']);
    assert.equal(cellOf(m, 'd', '2026-12-14').total, 19);
    assert.equal(rowOf(m, 'd').pastLeft, 0);
});

test('م11: صباح الأربعاء بلا تسجيل: خانات اليوم «لم تبدأ» بلا تعبئة وسطر «لم يبدأ التسجيل بعد»، والحلقة الفائتة كلها بالتعبئة القوية', () => {
    const h = harness(fixture(), '2026-12-16'), m = h.model(), markup = h.render();
    assert.equal(m.status.today, 'اليوم: لم يبدأ التسجيل بعد');
    assert.ok(IDS.every(id => cellOf(m, id, '2026-12-16').kind === 'none'));
    for (const id of IDS) assert.match(cellMarkup(markup, id, '2026-12-16'), /class="gef-cell gef-none-today"/);
    assert.equal(cellOf(m, 'a', TODAY).kind, 'none');
    assert.match(cellMarkup(markup, 'a', TODAY), /class="gef-cell gef-none-past"/);
    assert.match(cellMarkup(markup, 'b', TODAY), /class="gef-cell gef-past"/);
    assert.equal(m.status.past, 'من أيام سابقة: باقي 34 طالباً في 3 حلقات');   // fix3b: طلاب مختلفون (أ 18 وب 12 وج 4)؛ كان 36 خانة
    assert.deepEqual(m.rows.map(r => r.id), IDS, 'كل الحلقات «لم تبدأ» اليوم؛ الأكثر فائتاً أولاً ثم ترتيب الحلقات');
});

test('م12: حفظ تسجيل لطالب يغيّر الخانة وسطر الحال عند إعادة رسم الرئيسية بلا إعادة تحميل', () => {
    const h = harness();
    let markup = h.render();
    h.act({ gef: 'cell', halaqa: 'b', date: TODAY });
    const student = h.list.find(s => s.halaqaId === 'b' && !s.history[TODAY]);
    student.history[TODAY] = { attended: true };   // ما يتركه الحفظ في الذاكرة ثم updateAllUIs ← renderHomeDashboard ← renderGeneralHome
    markup = h.render();
    assert.match(cellMarkup(markup, 'b', TODAY), /باقي 11/);
    assert.match(markup, /اليوم: <b>باقي 33 طالباً في 3 حلقات<\/b>/);
    assert.match(text(detailOf(markup)[0]), /سُجّل 9 من 20 \(سمّع 7، غاب 1، حضر بلا تسميع 1\)/, 'التفصيل المفتوح يبقى ويتحدّث');
    assert.match(h.element('generalTodayCard').innerHTML, />33<\/b><span>لم يُسجَّل/);
    assert.match(source('updateAllUIs'), /renderHomeDashboard\(\)/);
    assert.match(source('renderHomeDashboard'), /renderGeneralHome\(\)/);
    assert.match(source('renderGeneralHome'), /teacherFollowupRender\(\)/);
});

test('م13 (ساكن؛ القياس الحقيقي على 1280 و390 لوكيل التصوير): قائمة الحضور في غلاف يتمرر حول fieldset، والحفظ ما زال يعطّل fieldset', () => {
    const modal = between('<div id="generalAbsenceModal"', '<!-- نافذة إعدادات مواقيت البومودورو -->');
    assert.match(modal, /<div class="gef-absence-scroll[^"]*"><fieldset id="generalAbsenceRows" class="p-5 space-y-3 min-w-0"><\/fieldset><\/div>/);
    assert.match(modal, /flex flex-col max-h-\[90vh\] overflow-hidden/);
    assert.match(html, /\.gef-absence-scroll \{ flex:1 1 auto; min-height:0; overflow-y:auto; \}/);
    assert.doesNotMatch(modal, /<fieldset[^>]*overflow-y-auto/);
    const save = source('saveGeneralAbsence');
    assert.match(save, /\['generalAbsenceDate', 'generalAbsenceHalaqa', 'generalAbsenceRows'\]\.map\(id => document\.getElementById\(id\)\)/);
    assert.match(save, /\.disabled = /);
});

test('م14: بطاقة «اليوم حتى الآن» بلا أزرار أيام فائتة، وأرقامها وزر «أكمل التسجيل» كما كانت', () => {
    const h = harness();
    h.render();
    const card = h.element('generalTodayCard').innerHTML;
    assert.doesNotMatch(card, /gh-past-day|data-past-index|والإثنين/);
    assert.match(card, />57<\/b><span>حضر<\/span><\/div><small>من 92/);
    assert.match(card, />1<\/b><span>غاب<\/span><\/div><small>بعذر 1 · بغير 0/);
    assert.match(card, />34<\/b><span>لم يُسجَّل<\/span>/);
    assert.match(card, /onclick="goHome\('page-students'\)"[\s\S]*أكمل التسجيل ←/);
    assert.doesNotMatch(source('renderGeneralHome'), /getGeneralUnrecordedDays|data-past-index|pastDays/);
    assert.doesNotMatch(source('generalTodayCardHtml'), /gh-past-day|pastDays/);
    assert.match(source('openGeneralAbsenceModal'), /generalAbsenceModal/, 'النافذة ودوالها باقية');
});

test('م15: الموسم المؤرشف أو التقويم غير المكتمل يخفي القسم', () => {
    const h = harness();
    h.render();
    assert.equal(h.element('teacherFollowupSection').style.display, '');
    h.state.archived = true; h.render();
    assert.equal(h.element('teacherFollowupSection').style.display, 'none'); assert.equal(h.content(), '');
    h.state.archived = false; delete h.state.season.calendar; h.render();
    assert.equal(h.element('teacherFollowupSection').style.display, 'none'); assert.equal(h.content(), '');
    assert.equal(h.element('generalTodayCard').style.display, 'none', 'بالشروط نفسها التي تظهر بها البطاقة');
    const section = between('<section id="teacherFollowupSection"', '<section aria-labelledby="generalFollowupTitle">');
    assert.ok(html.indexOf('<section id="generalTodayCard"') < html.indexOf(section), 'تحت بطاقة اليوم');
    assert.match(html, /body\.program-general #teacherFollowupSection \{ order:2;/);
    // ب3: العنوان ونص الدليل يُملآن من الخريطة عند الرسم؛ لا نص مذكر ثابت في HTML.
    assert.match(section, /<h2 id="teacherFollowupTitle" class="gh-section-title"><span id="teacherFollowupTitleText"><\/span> <span id="teacherFollowupHelp" class="general-help" title="">؟<\/span><\/h2>/);
    h.state.archived = false; h.state.season = season(); h.render();
    assert.equal(h.element('teacherFollowupTitleText').textContent, 'متابعة إدخال المعلمين');
    assert.equal(h.element('teacherFollowupHelp').title, HELP3[0]);
});

test('م16 (ساكن؛ القياس الحقيقي على 390 لوكيل التصوير): الجدول ثابت التخطيط، والخانة 44 فأكثر، ولا خط دون 13', () => {
    const css = between('<style id="teacherFollowupStyles">', '</style>');
    assert.match(css, /\.gef-table \{[^}]*table-layout:fixed/);
    const media = css.slice(css.indexOf('@media (max-width:600px)'));
    assert.ok(media.length > 20, 'قاعدة الجوال');
    assert.match(css, /\.gef-cell \{[^}]*min-height:44px/);
    assert.match(media, /\.gef-cell \{[^}]*min-height:52px/);
    assert.match(media, /th\.gef-name-head \{ width:84px;/);
    for (const [, size] of css.matchAll(/font(?:-size)?:\s*(?:\d+\s+)?(\d+)px/g)) assert.ok(Number(size) >= 13, 'خط ' + size);
    for (const rule of ['.gef-arrow {', '.gef-detail-close {', '.gef-heard-toggle {', '.gef-secondary {', '.gef-remind {'])
        assert.match(css.slice(css.indexOf(rule)), /^[^}]*(?:min-)?height:44px/, rule);
});

test('م17: القسم كله لا يكتب: لا saveData ولا دالة كتابة من مخزن البرامج، ولا يفتح نافذة تسجيل', () => {
    const segment = between('function teacherFollowupWeekModel(', '// END teacher-followup section');
    assert.doesNotMatch(segment, /saveData|setDoc|updateDoc|deleteDoc|writeBatch|runTransaction|almahraPrograms\.(?!getCurrentSeason\b|getCurrentSeasonId\b|isCurrentSeasonArchived\b)\w+|openGeneralAbsenceModal|saveGeneral|almahraData/);
    const h = harness();
    h.render();
    for (const data of [{ gef: 'cell', halaqa: 'b', date: TODAY }, { gef: 'heard' }, { gef: 'cell', halaqa: 'a', date: '2026-12-14' }, { gef: 'go', halaqa: 'a' },
        { gef: 'close' }, { gef: 'week', step: '-7' }, { gef: 'week', step: '7' }]) h.act(data);
    assert.deepEqual(h.state.writes, []);
    assert.deepEqual(copy(h.list), copy(harness().list), 'بيانات الطلاب بلا تغيير');
});

test('م18 (حارس): بصمات الملفات المحمية الستة كما في supervisor-edit-card.md القسم 3', () => {
    const expected = { 'firestore.rules': 'a9243fc5', 'general-points.js': 'fd997544', 'programs-store.js': '32553e67',
        'tv.js': '6fec8cd6', 'data-store.js': '39ea7ae8', 'auth.js': '24ec1111' };
    for (const [file, prefix] of Object.entries(expected))
        assert.ok(crypto.createHash('sha256').update(fs.readFileSync(path.join(root, file))).digest('hex').startsWith(prefix), file);
});

// =====================================================================================
// الجولة 1 (fix1، 2026-12-15): بنود المراجع المستقل ع1 إلى ع5 ومراجع الواجهة ب7. كل بند احمرّ على f80667a قبل إصلاحه.
// =====================================================================================
const statusText = markup => text((markup.match(/<div class="gef-status[^"]*">[\s\S]*?<\/div>/) || [''])[0]);
// حلقات صغيرة لصياغة العدد: k حلقة، في كل حلقة left طالباً بلا حال اليوم وطالب مسجَّل.
function smallSettings(k) {
    const ids = Array.from({ length: k }, (_, i) => 'h' + (i + 1));
    return { workingDays: [0, 1, 2, 3], stages: [], grades: [], teachers: ids.map(id => ({ id: 't' + id, name: 'معلم ' + id })),
        halaqas: ids.map(id => ({ id, name: 'حلقة ' + id, teacherId: 't' + id, active: true })) };
}
function smallFixture(k, left) {
    const list = [];
    for (let h = 1; h <= k; h++) for (let i = 0; i <= left; i++) {
        const history = Object.fromEntries(PAST_DATES.map(date => [date, { attended: true }]));
        if (i === 0) history[TODAY] = { attended: true };
        list.push({ id: list.length + 1, name: `طالب ${h}-${i}`, halaqaId: 'h' + h, history });
    }
    return list;
}
function smallHarness(k, left, options) {
    const h = harness(smallFixture(k, left), TODAY, options);
    h.state.settings = smallSettings(k);
    return h;
}

test('ب1 (ع1): أسبوع غير محسوم يُرسم، ثم ينجح الحسم ⇒ القسم يعرض «تم حسم هذا الأسبوع» بلا أي ضغطة، وبلا سطر تسجيل ولا زر', async () => {
    const list = fixture();
    list.freezeWeek = '2026-12-13';
    const h = harness(list, '2026-12-17');   // صباح الخميس: أول فتح بعد الأربعاء
    h.state.season.frozenWeeks = { '2026-11-29': true, '2026-12-06': true };
    h.render();
    let markup = h.act({ gef: 'cell', halaqa: 'a', date: '2026-12-14' });
    assert.match(markup, /يُحسم الفرسان نهائياً بعد يوم الأربعاء/, 'قبل الحسم: الأسبوع مفتوح');
    assert.match(markup, /gef-past-action/, 'قبل الحسم: سطر التسجيل وزره ظاهران');
    // كما في موضعي الاستدعاء في الصفحة: checkWeekKnightsOnLoad().then(teacherFollowupAfterFreeze)
    await h.run('checkWeekKnightsOnLoad().then(typeof teacherFollowupAfterFreeze === "function" ? teacherFollowupAfterFreeze : () => {})');
    markup = h.content();
    assert.equal(statusText(markup), 'تم حسم هذا الأسبوع', 'بعد الحسم بلا ضغطة');
    assert.doesNotMatch(markup, /يُحسم الفرسان|من أيام سابقة|gef-past-action|data-gef="go"|الإنجاز والتحضير|gef-past"|gef-none-past/);
    assert.equal(detailOf(markup).length, 1, 'الخانة المفتوحة تبقى مفتوحة، بلا سطر تسجيل ولا زر');
    // لم يتغير شيء بالحسم ⇒ لا إعادة رسم (أضيق استدعاء).
    h.element('teacherFollowupContent').innerHTML = 'بلا إعادة رسم';
    await h.run('checkWeekKnightsOnLoad().then(typeof teacherFollowupAfterFreeze === "function" ? teacherFollowupAfterFreeze : () => {})');
    assert.equal(h.content(), 'بلا إعادة رسم');
    // فشل الحسم ⇒ لا إعادة رسم، والرسالة كما هي.
    list.freezeFails = true;
    await h.run('checkWeekKnightsOnLoad().then(typeof teacherFollowupAfterFreeze === "function" ? teacherFollowupAfterFreeze : () => {})');
    assert.equal(h.content(), 'بلا إعادة رسم');
    assert.equal(h.state.toasts.length, 1);
    // كل استدعاء لـ checkWeekKnightsOnLoad في الصفحة (خارج تعريفها) يتبعه teacherFollowupAfterFreeze، والدالة نفسها بلا تغيير.
    const calls = [...html.matchAll(/(?<!function )checkWeekKnightsOnLoad\(\)[^;\n]*/g)].map(m => m[0]);
    assert.equal(calls.length, 2, calls.join(' | '));
    for (const call of calls) assert.equal(call, 'checkWeekKnightsOnLoad().then(teacherFollowupAfterFreeze)');
    assert.doesNotMatch(source('checkWeekKnightsOnLoad'), /teacherFollowup|render/);
});

test('ب2 (ع2): صياغة عدد الطلاب في سطر «اليوم»: 1 و2 و3 و10 و11 و34', () => {
    const today = (k, left) => smallHarness(k, left).model().status.today;
    assert.equal(today(1, 1), 'اليوم: باقي طالب واحد في حلقة واحدة');
    assert.equal(today(1, 2), 'اليوم: باقي طالبان في حلقة واحدة');
    assert.equal(today(1, 3), 'اليوم: باقي 3 طلاب في حلقة واحدة');
    assert.equal(today(1, 10), 'اليوم: باقي 10 طلاب في حلقة واحدة');
    assert.equal(today(1, 11), 'اليوم: باقي 11 طالباً في حلقة واحدة');
    assert.equal(harness().model().status.today, 'اليوم: باقي 34 طالباً في 3 حلقات', 'م2 كما هو');
    assert.match(smallHarness(1, 2).render(), /اليوم: <b>باقي طالبان في حلقة واحدة<\/b>/);
});

test('ب7-4: سطر «من أيام سابقة» يأخذ الاسم المعدود، وعدد الحلقات: واحدة وحلقتين و3 حلقات و11 حلقة', () => {
    assert.equal(harness().model().status.past, 'من أيام سابقة: باقي طالبان في حلقة واحدة');
    assert.equal(harness(fixture(), '2026-12-16').model().status.past, 'من أيام سابقة: باقي 34 طالباً في 3 حلقات');   // fix3b: كان 36 خانة
    const past = (k, left) => { const h = smallHarness(k, left, {}); h.run(`todayStr = '2026-12-16'`); return h.model().status.past; };
    assert.equal(past(1, 1), 'من أيام سابقة: باقي طالب واحد في حلقة واحدة');
    assert.equal(past(2, 1), 'من أيام سابقة: باقي طالبان في حلقتين');
    assert.equal(past(3, 1), 'من أيام سابقة: باقي 3 طلاب في 3 حلقات');
    assert.equal(past(11, 1), 'من أيام سابقة: باقي 11 طالباً في 11 حلقة');
    assert.equal(smallHarness(11, 1).model().status.today, 'اليوم: باقي 11 طالباً في 11 حلقة');
    assert.equal(smallHarness(2, 3).model().status.today, 'اليوم: باقي 6 طلاب في حلقتين');
});

test('ب3: نصوص القسم من خريطة واحدة بمفتاح تأنيث واحد؛ م2 وم4 وم5 وم6 بالصيغتين (الثابت يُقلب في vm لا في الملف)', () => {
    assert.equal(html.split(FEMININE_LINE).length - 1, 1, 'الثابت في سطر مستقل مرة واحدة، مذكر عند البنين');
    assert.match(html, new RegExp('\\n\\s*' + FEMININE_LINE.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\n'));
    const forms = {
        masculine: { title: 'متابعة إدخال المعلمين', today: 'اليوم: باقي 34 طالباً في 3 حلقات', past: 'من أيام سابقة: باقي طالبان في حلقة واحدة',
            meta: 'سُجّل 8 من 20 (سمّع 7، غاب 1) · آخر إدخال 21:40', missing: 'لم يُسجَّل بعد (12)', remind: 'رسالة تذكير للمعلم',
            message: 'بقي تسجيل 12 من طلاب حلقة ب لليوم الثلاثاء 15-12:', none: 'لم يُسجَّل أحد من 18',
            pastLine: 'المعلم لا يسجّل يوماً فائتاً. تسجّله أنت من الإنجاز والتحضير بتاريخ الإثنين 14-12', go: 'افتح الإنجاز والتحضير ←',
            teacher: 'معلم غير موجود', one: 'اليوم: باقي طالب واحد في حلقة واحدة', two: 'اليوم: باقي طالبان في حلقة واحدة',
            three: 'اليوم: باقي 3 طلاب في حلقة واحدة', twelve: 'اليوم: باقي 12 طالباً في حلقة واحدة', presentOnly: '(سمّع 7، غاب 1، حضر بلا تسميع 1)' },
        feminine: { title: 'متابعة إدخال المعلمات', today: 'اليوم: باقي 34 طالبة في 3 حلقات', past: 'من أيام سابقة: باقي طالبتان في حلقة واحدة',
            meta: 'سُجّلت 8 من 20 (سمّعت 7، غابت 1) · آخر إدخال 21:40', missing: 'لم تُسجَّل بعد (12)', remind: 'رسالة تذكير للمعلمة',
            message: 'بقي تسجيل 12 من طالبات حلقة ب لليوم الثلاثاء 15-12:', none: 'لم تُسجَّل أي طالبة من 18',
            pastLine: 'المعلمة لا تسجّل يوماً فائتاً. تسجّلينه أنتِ من الإنجاز والتحضير بتاريخ الإثنين 14-12', go: 'افتحي الإنجاز والتحضير ←',
            teacher: 'معلمة غير موجودة', one: 'اليوم: باقي طالبة واحدة في حلقة واحدة', two: 'اليوم: باقي طالبتان في حلقة واحدة',
            three: 'اليوم: باقي 3 طالبات في حلقة واحدة', twelve: 'اليوم: باقي 12 طالبة في حلقة واحدة', presentOnly: '(سمّعت 7، غابت 1، حضرت بلا تسميع 1)' } };
    for (const [form, want] of Object.entries(forms)) {
        const feminine = form === 'feminine', h = harness(fixture(), TODAY, { feminine });
        // م2
        const markup = h.render();
        assert.equal(h.element('teacherFollowupTitleText').textContent, want.title, form + ' العنوان');
        assert.equal(statusText(markup), `${want.today} ${want.past} يُحسم الفرسان نهائياً بعد يوم الأربعاء`, form + ' م2');
        // م4
        const detail = detailOf(h.act({ gef: 'cell', halaqa: 'b', date: TODAY }))[0];
        assert.match(text(detail), new RegExp('^ب · الثلاثاء 15-12 إغلاق × ' + want.meta.replace(/[()]/g, '\\$&') + ' ' + want.remind + ' ' + want.missing.replace(/[()]/g, '\\$&')), form + ' م4');
        // م5
        const href = detail.match(/<a class="gef-remind" href="([^"]+)">/)[1];
        assert.equal(decodeURIComponent(href.split('text=')[1]).split('\n')[1], want.message, form + ' م5');
        const none = detailOf(h.act({ gef: 'cell', halaqa: 'a', date: TODAY }))[0];
        assert.match(text(none), new RegExp('^أ · الثلاثاء 15-12 إغلاق × ' + want.none + ' ' + want.remind), form + ' ب7-5');
        assert.equal(decodeURIComponent(none.match(/text=([^"]+)"/)[1]).split('\n')[1], 'لم يُسجَّل اليوم الثلاثاء 15-12 لحلقة أ بعد.', form + ' م5 لم تبدأ');
        // م6
        const past = detailOf(h.act({ gef: 'cell', halaqa: 'a', date: '2026-12-14' }))[0];
        assert.match(text(past), new RegExp(want.pastLine + ' ' + want.go + '$'), form + ' م6');
        // المعلم غير الموجود، وصياغة العدد، و«حاضر بلا تسميع»
        h.state.settings.teachers = h.state.settings.teachers.filter(t => t.id !== 'ta');
        assert.match(h.render(), new RegExp(`<div class="gef-teacher">${want.teacher}</div>`), form + ' المعلم غير الموجود');
        assert.equal(smallHarness(1, 1, { feminine }).model().status.today, want.one);
        assert.equal(smallHarness(1, 2, { feminine }).model().status.today, want.two);
        assert.equal(smallHarness(1, 3, { feminine }).model().status.today, want.three);
        assert.equal(smallHarness(1, 12, { feminine }).model().status.today, want.twelve);
        const more = fixture();
        more.find(s => s.halaqaId === 'b' && !s.history[TODAY]).history[TODAY] = { attended: true };
        const h2 = harness(more, TODAY, { feminine }); h2.render();
        assert.ok(text(detailOf(h2.act({ gef: 'cell', halaqa: 'b', date: TODAY }))[0]).includes(want.presentOnly), form + ' حاضر بلا تسميع');
    }
    // ما يعود على الحلقة أو اليوم لا يتغير بالتأنيث.
    const m = harness(fixture(), TODAY).render(), f = harness(fixture(), TODAY, { feminine: true }).render();
    for (const word of ['لم تبدأ', 'اكتمل', 'باقي 12', 'الثلاثاء', 'الحلقة']) assert.ok(m.includes(word) && f.includes(word), word);
});

test('ب3 (ساكن): لا نص عربي للقسم خارج الخريطة فيه «معلم» أو «طالب» أو «افتح»، والعنوان في HTML لا نص فيه', () => {
    const segment = between('function teacherFollowupWeekModel(', '// END teacher-followup section');
    const start = segment.indexOf('const TEACHER_FOLLOWUP_TEXT = {'), end = segment.indexOf('// END teacher-followup text');
    assert.ok(start > 0 && end > start, 'الخريطة الواحدة داخل دوال القسم');
    // تُنزع التعليقات وحدها (// بعد غير «:» كي لا يُنزع ما بعد whatsapp://)، ثم لا يبقى أي حرف من الكلمات الثلاث خارج الخريطة.
    const outside = (segment.slice(0, start) + segment.slice(end)).split('\n').map(line => line.replace(/(^|[^:])\/\/.*$/, '$1')).join('\n');
    for (const line of outside.split('\n')) assert.doesNotMatch(line, /معلم|طالب|افتح/, 'نص خارج الخريطة: ' + line.trim());
    const section = between('<section id="teacherFollowupSection"', '<section aria-labelledby="generalFollowupTitle">');
    assert.doesNotMatch(section.replace(/<[^>]+>/g, ''), /[ء-ي]{2,}/, 'لا نص عربي ثابت في HTML القسم');
    assert.equal((segment.match(/const TEACHER_FOLLOWUP_TEXT = \{/g) || []).length, 1);
});

test('ب4 (ع3): بداية الطالب تُحسب مرة لكل طالب في الحلقات الفعّالة، وأسطر «ما سُمّع» لا تُبنى إلا للخانة المفتوحة', () => {
    const list = fixture();
    list.push({ id: 900, name: 'طالب حلقة غير فعّالة', halaqaId: 'z', history: { [TODAY]: { attended: true } } },
        { id: 901, name: 'طالب بلا حلقة', halaqaId: '', history: {} });
    const h = harness(list);
    h.state.settings.halaqas.push({ id: 'z', name: 'ز', teacherId: 'ta', active: false });
    h.run(`var __starts = 0, __surahs = 0;
        generalAttendanceStart = (f => s => { __starts++; return f(s); })(generalAttendanceStart);
        teacherDisplaySurah = (f => n => { __surahs++; return f(n); })(teacherDisplaySurah);`);
    const before = h.render();
    h.run('__starts = 0; __surahs = 0; teacherFollowupRender()');
    assert.equal(h.run('__starts'), 92, 'startForStudent مرة لكل طالب محسوب (5 حلقات فعّالة: 92)');
    assert.equal(h.run('__surahs'), 0, 'بلا خانة مفتوحة: لا سطر «ما سُمّع» يُبنى');
    assert.equal(h.content(), before, 'الرسم نفسه');
    h.act({ gef: 'cell', halaqa: 'b', date: TODAY });
    h.run('__surahs = 0'); h.act({ gef: 'heard' });
    assert.equal(h.run('__surahs'), 14, 'عند فتح «ما سُمّع»: 7 طلاب × سطران');
    h.run('__surahs = 0'); h.act({ gef: 'cell', halaqa: 'a', date: '2026-12-14' });
    assert.equal(h.run('__surahs'), 0, 'خانة بلا «ما سُمّع» مفتوح: لا بناء');
});

test('ب5 (ع4): أسبوع بلا يوم دراسي واحد: سطر «لا أيام دراسية في هذا الأسبوع» مكان الجدول، بلا سطر حسم ولا «اليوم»، والسابق يوصل إلى آخر أسبوع دراسي', () => {
    const h = harness(fixture(), '2026-12-30');
    h.state.season.termEnd = '2026-12-23';
    const markup = h.render(), m = h.model();
    assert.deepEqual(m.days.filter(d => d.kind === 'school'), []);
    assert.match(markup, /<div class="gef-weekbar">/);
    assert.equal(statusText(markup), 'لا أيام دراسية في هذا الأسبوع');
    assert.doesNotMatch(markup, /gef-table|يُحسم الفرسان|اليوم:|من أيام سابقة|حسم هذا الأسبوع/);
    assert.match(markup, /data-step="-7" aria-label="الأسبوع السابق">/, 'السهم السابق يعمل');
    const back = h.act({ gef: 'week', step: '-7' });
    assert.equal(h.model().weekStart, '2026-12-20');
    assert.deepEqual(h.model().days.map(d => d.date), ['2026-12-20', '2026-12-21', '2026-12-22', '2026-12-23']);
    assert.match(back, /<table class="gef-table">/);
    assert.match(text(back.match(/<span class="gef-week">[\s\S]*?<\/span>(?=<button)/)[0]), /^الأسبوع السابق: 20-12 إلى 23-12$/);
    // ضابط: أسبوع فيه أيام دراسية يبقى كما كان.
    assert.match(harness().render(), /<table class="gef-table">/);
});

test('ب6-أ (ع5): بين من عندهم ناقص فائت فقط، الأكثر فائتاً أولاً ولو خالف ترتيب الحلقات', () => {
    const list = fixture();
    delete list.find(s => s.halaqaId === 'd').history['2026-12-13'];
    list.filter(s => s.halaqaId === 'e').slice(0, 3).forEach(s => { delete s.history['2026-12-13']; });
    const m = harness(list).model();
    assert.deepEqual(m.rows.map(r => [r.id, r.pastLeft]).slice(3), [['e', 3], ['d', 1]]);
    assert.deepEqual(m.rows.map(r => r.id), ['a', 'b', 'c', 'e', 'd']);
});

test('ب6-ب (ع5): حلقتان مكتملتان اليوم وثلاث لم تبدأ ⇒ «اليوم: باقي 54 طالباً في 3 حلقات» لا «لم يبدأ»', () => {
    const list = fixture();
    list.filter(s => ['b', 'c'].includes(s.halaqaId)).forEach(s => { delete s.history[TODAY]; });
    const m = harness(list).model();
    assert.deepEqual(IDS.map(id => cellOf(m, id, TODAY).kind), ['none', 'none', 'none', 'ok', 'ok']);
    assert.equal(m.status.today, 'اليوم: باقي 54 طالباً في 3 حلقات');
});

test('ب6-ج (ع5): «آخر إدخال» بتوقيت الرياض أياً كانت منطقة الجهاز (21:40 تبقى 21:40)', () => {
    for (const tz of ['America/Los_Angeles', 'Pacific/Kiritimati', 'Europe/London']) {
        const h = harness(fixture(), TODAY, { tz });
        assert.notEqual(h.run(`new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(${at(TODAY, '21:40')}))`), '21:40', 'ضابط: المنطقة الافتراضية ليست الرياض');
        h.render();
        assert.match(text(detailOf(h.act({ gef: 'cell', halaqa: 'b', date: TODAY }))[0]), /· آخر إدخال 21:40/, tz);
    }
});

test('ب7-1: سطور «ما سُمّع» بصيغة المخطط: «الجديد: النبأ 10 إلى 19، جيد جداً»، والمدى عبر سورتين، وبلا تقدير، و«النبأ» في الأنواع الثلاثة؛ وteacherSavedEntryLabel لصفحة المعلم كما هي', () => {
    const list = fixture();
    const student = list.find(s => s.halaqaId === 'd');
    student.history[TODAY] = { attended: true, entries: {
        e1: { kind: 'new', grade: 'vgood', spec: { from: [78, 10], to: [78, 19] }, at: at(TODAY, '18:00') },
        e2: { kind: 'near', grade: 'excellent', spec: { from: [78, 30], to: [80, 5] }, at: at(TODAY, '18:01') },
        e3: { kind: 'review', spec: { from: [78, 1], to: [78, 40] }, at: at(TODAY, '18:02') } } };
    const h = harness(list);
    h.state.settings.grades.push({ id: 'vgood', name: 'جيد جداً' });
    h.render(); h.act({ gef: 'cell', halaqa: 'd', date: TODAY });
    const li = detailOf(h.act({ gef: 'heard' }))[0].match(/<li><div class="gef-heard-name">د طالب 01<\/div>[\s\S]*?<\/li>/)[0];
    assert.equal(li, '<li><div class="gef-heard-name">د طالب 01</div><div><b>الجديد:</b> النبأ 10 إلى 19، جيد جداً</div>'
        + '<div><b>القريب:</b> النبأ 30 إلى النازعات 5، ممتاز</div><div><b>المراجعة:</b> النبأ 1 إلى 40</div></li>');
    assert.doesNotMatch(h.content(), /النبإ|–/);
    // صفحة المعلم: الدالة القديمة بلا تغيير.
    assert.equal(h.run(`teacherSavedEntryLabel(${JSON.stringify(student.history[TODAY].entries.e1)})`), 'جديد النبإ 10–19 (جيد جداً)');
    assert.equal(h.run(`teacherSavedEntryLabel(${JSON.stringify(student.history[TODAY].entries.e2)})`), 'قريب النبأ 30 إلى النازعات 5 (ممتاز)');
    assert.match(source('teacherFollowupEntryHtml'), /teacherNearSurah\(/, 'اسم السورة عبر تصحيح القريب نفسه');
});

test('ب7-2: «تم حسم هذا الأسبوع» بدل «حُسم هذا الأسبوع»، بالصنف نفسه؛ وسطر «يُحسم الفرسان…» كما هو', () => {
    const h = harness();
    assert.match(h.render(), /<p class="gef-freeze">يُحسم الفرسان نهائياً بعد يوم الأربعاء<\/p>/);
    const markup = h.act({ gef: 'week', step: '-7' });
    assert.match(markup, /<div class="gef-status gef-status-done">تم حسم هذا الأسبوع<\/div>/);
    assert.doesNotMatch(markup, />حُسم هذا الأسبوع/);
});

test('ب7-3: «إجازة» بلون النص الثانوي بلا شفافية، بخط 13 عريض، بلا إطار ولا تعبئة، وغير قابلة للضغط', () => {
    const css = between('<style id="teacherFollowupStyles">', '</style>');
    const rule = css.match(/\.gef-cell\.gef-holiday \{[^}]*\}/)[0];
    assert.equal(rule, '.gef-cell.gef-holiday { color:var(--general-muted); font-size:13px; font-weight:700; }');
    assert.doesNotMatch(css, /gef-holiday[^{]*\{[^}]*(opacity|background|border)/);
    const h = harness();
    h.state.season.calendar.push({ from: '2026-12-14', to: '2026-12-14', name: 'إجازة وهمية' });
    assert.equal((h.render().match(/<span class="gef-cell gef-holiday">إجازة<\/span>/g) || []).length, 5);
});

test('ب7-5: ملخص التفصيل بلا أصفار: «لم يُسجَّل أحد من 18» بلا قوسين، وتُحذف العدّادات الصفرية', () => {
    const h = harness();
    h.render();
    const none = detailOf(h.act({ gef: 'cell', halaqa: 'a', date: TODAY }))[0];
    assert.match(none, /<div class="gef-detail-meta">لم يُسجَّل أحد من <b>18<\/b><\/div>/);
    const bMeta = detailOf(h.act({ gef: 'cell', halaqa: 'b', date: TODAY }))[0];
    assert.match(text(bMeta), /سُجّل 8 من 20 \(سمّع 7، غاب 1\) · آخر إدخال 21:40/);
    assert.match(bMeta, /<div class="gef-detail-meta">سُجّل <b>8<\/b> من <b>20<\/b> \(سمّع <b>7<\/b>، غاب <b>1<\/b>\) · آخر إدخال <b>21:40<\/b><\/div>/, 'العدد عريض بعد الفعل');
    assert.match(text(detailOf(h.act({ gef: 'cell', halaqa: 'a', date: '2026-12-14' }))[0]), /سُجّل 16 من 18 \(حضر بلا تسميع 16\)(?! ·)/);
    h.act({ gef: 'week', step: '-7' });
    assert.match(text(detailOf(h.act({ gef: 'cell', halaqa: 'c', date: '2026-12-09' }))[0]), /سُجّل 15 من 16 \(حضر بلا تسميع 15\)/);
    for (const meta of h.content().match(/<div class="gef-detail-meta">[\s\S]*?<\/div>/g)) assert.doesNotMatch(text(meta), /(^|[ (])0([ ،)]|$)/);
    // سمّعوا كلهم ⇒ عدّاد واحد
    const all = fixture();
    all.filter(s => s.halaqaId === 'e').forEach(s => { s.history[TODAY] = { attended: true, entries: { e1: { kind: 'new', grade: 'good', spec: { from: [78, 1], to: [78, 5] }, at: at(TODAY, '17:00') } } }; });
    const h2 = harness(all); h2.render();
    assert.match(text(detailOf(h2.act({ gef: 'cell', halaqa: 'e', date: TODAY }))[0]), /سُجّل 20 من 20 \(سمّع 20\) · آخر إدخال 17:00/);
});

test('ب7-6: على الجوال (حتى 600) تُخفى علامة ✓ من «اكتمل» ويبقى النص والتعبئة والسهم بلا تصغير', () => {
    const css = between('<style id="teacherFollowupStyles">', '</style>');
    const media = css.slice(css.indexOf('@media (max-width:600px)'));
    assert.match(media, /\.gef-cell\.gef-ok \.gef-check \{ display:none; \}/);
    assert.doesNotMatch(css.slice(0, css.indexOf('@media (max-width:600px)')), /gef-check \{[^}]*display:none/, 'الحاسوب يبقي العلامة');
    assert.match(media, /\.gef-cell \{ min-height:52px; font-size:13px;/, 'لا تصغير للخط ولا للخانة');
    assert.match(cellMarkup(harness().render(), 'd', TODAY), /<span class="gef-check">✓<\/span> اكتمل<\/span><svg class="gef-chev"/);
});

test('ب7-7: قائمة نافذة «حضور وغياب الحلقة» بشريط تمرير ظاهر دائماً بعرض 6 بأخضر الصفحة، بـ CSS فقط', () => {
    const css = between('<style id="teacherFollowupStyles">', '</style>');
    assert.match(css, /\.gef-absence-scroll::-webkit-scrollbar \{ width:6px; \}/);
    assert.match(css, /\.gef-absence-scroll::-webkit-scrollbar-thumb \{ background:var\(--green-700\); border-radius:3px; \}/);
    assert.match(css, /\.gef-absence-scroll::-webkit-scrollbar-track \{ background:var\(--green-50\); \}/);
    assert.match(css, /@supports not selector\(::-webkit-scrollbar\) \{ \.gef-absence-scroll \{ scrollbar-width:thin; scrollbar-color:var\(--green-700\) var\(--green-50\); \} \}/);
    assert.match(css, /\.gef-absence-scroll \{ flex:1 1 auto; min-height:0; overflow-y:auto; \}/, 'التمرير كما هو');
    const modal = between('<div id="generalAbsenceModal"', '<!-- نافذة إعدادات مواقيت البومودورو -->');
    assert.doesNotMatch(modal, /onscroll|shadow-inner/);
    assert.doesNotMatch(html, /gef-absence-scroll['"]?\)?\.addEventListener|querySelector\('\.gef-absence-scroll'\)/, 'لا JavaScript');
});

// =====================================================================================
// الجولة 2 (fix2، 2026-12-16): البطاقة القسم 14 بتعديل المدير — بداية الطالب في القسم وحده = الأقدم من:
// (أ) الأحدث من joinedOn وبداية الفصل، و(ب) أول يوم في سجله إن كان له سجل. وبلا joinedOn أو بقيمة غير صالحة الشكل كما كانت (generalAttendanceStart).
// أمثلة م19 إلى م24، وم25 حالة موقع البنات الحي (حلقة من 21 طالبة)، وم26 وم27 من تعديل المدير.
// كلها على الأسبوع 13-12 إلى 16-12، وبداية الفصل 13-12، واليوم الأربعاء 16-12 ما لم يُذكر غير ذلك.
// =====================================================================================
const WED = '2026-12-16', PAST3 = ['2026-12-13', '2026-12-14', '2026-12-15'];
const pupil = (name, halaqaId, joinedOn, history = {}) => ({ id: name, name, halaqaId, ...(joinedOn ? { joinedOn } : {}), history });
const fullHistory = (dates = PAST3) => Object.fromEntries(dates.map(date => [date, { attended: true }]));
function joinedHarness(list, { termStart = '2026-12-13', today = WED, halaqas = 1, feminine = false } = {}) {
    const h = harness(list, today, { feminine });
    h.state.settings = smallSettings(halaqas);
    if (termStart === undefined) delete h.state.season.termStart; else h.state.season.termStart = termStart;
    return h;
}
// الدالة التي يمرّرها القسم إلى teacherFollowupWeekModel نفسها (startForStudent)، تُلتقط من موضع الاستدعاء الحقيقي.
function passedStart(h) {
    h.run(`var __passedStart = null;
        teacherFollowupWeekModel = (f => args => { __passedStart = args.startForStudent; return f(args); })(teacherFollowupWeekModel);`);
    return student => { h.run('teacherFollowupModelNow()'); h.ctx.__student = student; return h.run('__passedStart(__student)'); };
}
const kinds = (m, id) => rowOf(m, id).cells.map(c => [c.date, c.kind, c.total, c.left]);

test('م19: حلقة من 24 بلا أي سجل وjoinedOn 10-12 ⇒ الأحد والإثنين والثلاثاء «لم تبدأ» (24 و24)، وتدخل سطر «من أيام سابقة»، وخانة اليوم «لم تبدأ»', () => {
    const list = Array.from({ length: 24 }, (_, i) => pupil(`طالب ${String(i + 1).padStart(2, '0')}`, 'h1', '2026-12-10'));
    const h = joinedHarness(list), m = h.model();
    assert.deepEqual(kinds(m, 'h1'), [['2026-12-13', 'none', 24, 24], ['2026-12-14', 'none', 24, 24], ['2026-12-15', 'none', 24, 24], [WED, 'none', 24, 24]]);
    assert.equal(rowOf(m, 'h1').pastLeft, 72);
    assert.equal(m.status.past, 'من أيام سابقة: باقي 24 طالباً في حلقة واحدة');   // fix3b: 24 طالباً مختلفاً؛ pastLeft يبقى 72 خانة
    assert.equal(m.status.today, 'اليوم: لم يبدأ التسجيل بعد');
    const markup = h.render();
    for (const date of PAST3) assert.match(cellMarkup(markup, 'h1', date), /class="gef-cell gef-none-past"[\s\S]*بلا إدخال/, date);
    assert.match(cellMarkup(markup, 'h1', WED), /class="gef-cell gef-none-today"[\s\S]*لم تبدأ/);
    assert.doesNotMatch(markup, /gef-empty|لا طلاب/, 'لا خانة «لا طلاب» لحلقة فيها طلاب');
});

test('م20: طالب joinedOn 14-12 بلا سجل ⇒ لا يُعدّ في خانة الأحد، ويُعدّ من الإثنين', () => {
    const list = [pupil('طالب ثابت', 'h1', '2026-12-10', fullHistory()), pupil('طالب جديد', 'h1', '2026-12-14')];
    const m = joinedHarness(list).model();
    assert.deepEqual(kinds(m, 'h1'), [['2026-12-13', 'ok', 1, 0], ['2026-12-14', 'left', 2, 1], ['2026-12-15', 'left', 2, 1], [WED, 'none', 2, 2]]);
    assert.deepEqual(cellOf(m, 'h1', '2026-12-14').missing, ['طالب جديد']);
    assert.equal(rowOf(m, 'h1').pastLeft, 2);
});

test('م21: طالب أول تسجيل له الثلاثاء وjoinedOn 10-12 ⇒ يُعدّ ناقصاً في خانتي الأحد والإثنين', () => {
    const list = [pupil('طالب ثابت', 'h1', '2026-12-10', fullHistory()),
        pupil('طالب متأخر', 'h1', '2026-12-10', { '2026-12-15': { attended: true, entries: { e1: { kind: 'new', grade: 'excellent', spec: { from: [78, 1], to: [78, 5] }, at: at('2026-12-15', '18:00') } } } })];
    const m = joinedHarness(list).model();
    assert.deepEqual(kinds(m, 'h1'), [['2026-12-13', 'left', 2, 1], ['2026-12-14', 'left', 2, 1], ['2026-12-15', 'ok', 2, 0], [WED, 'none', 2, 2]]);
    for (const date of ['2026-12-13', '2026-12-14']) assert.deepEqual(cellOf(m, 'h1', date).missing, ['طالب متأخر'], date);
    assert.equal(rowOf(m, 'h1').pastLeft, 2);
    assert.equal(m.status.past, 'من أيام سابقة: باقي طالب واحد في حلقة واحدة');   // fix3b: الطالب المتأخر وحده في خانتين؛ كان «طالبان»
});

test('م22: طالب بلا joinedOn ⇒ بدايته كما كانت: أول يوم في سجله، أو اليوم بلا سجل', () => {
    const list = [pupil('طالب ثابت', 'h1', '2026-12-10', fullHistory()),
        pupil('طالب بلا انضمام بسجل', 'h1', '', fullHistory(['2026-12-14', '2026-12-15'])), pupil('طالب بلا انضمام ولا سجل', 'h1', '')];
    const h = joinedHarness(list), m = h.model();
    assert.deepEqual(kinds(m, 'h1'), [['2026-12-13', 'ok', 1, 0], ['2026-12-14', 'ok', 2, 0], ['2026-12-15', 'ok', 2, 0], [WED, 'none', 3, 3]]);
    const start = passedStart(h);
    for (const student of list.slice(1)) {
        h.ctx.__student = student;
        assert.equal(start(student), h.run('generalAttendanceStart(__student)'), student.name);
    }
    assert.deepEqual(list.slice(1).map(start), ['2026-12-14', WED]);
});

test('م23: عمود اليوم يساوي generalTodaySummary الحقيقية لكل حلقة وللمجموع (حلقة بلا سجل، وطالب بدأ تسجيله متأخراً، وغائب، وبلا joinedOn)، الثلاثاء والأربعاء', () => {
    const list = [
        ...Array.from({ length: 6 }, (_, i) => pupil(`أ ${i + 1}`, 'h1', '2026-12-10')),
        pupil('ب متأخر', 'h2', '2026-12-10', { '2026-12-15': { attended: true, entries: { e1: { kind: 'new', grade: 'good', spec: { from: [78, 1], to: [78, 3] }, at: at('2026-12-15', '17:00') } } } }),
        pupil('ب ثابت', 'h2', '2026-12-10', fullHistory()),
        pupil('ب غائب', 'h2', '2026-12-10', { ...fullHistory(['2026-12-13', '2026-12-14']), '2026-12-15': { attended: false, absence: 'unexcused' } }),
        pupil('ب بلا انضمام بسجل', 'h2', '', fullHistory(['2026-12-14'])),
        pupil('ب بلا انضمام ولا سجل', 'h2', ''),
        ...Array.from({ length: 3 }, (_, i) => pupil(`ج ${i + 1}`, 'h3', '2026-12-14', fullHistory(['2026-12-14'])))];
    for (const today of ['2026-12-15', WED]) {
        const h = joinedHarness(copy(list), { today, halaqas: 3 }), m = h.model();
        const summaryOf = id => copy(h.run(`generalTodaySummary(students.filter(s => ${id ? `s.halaqaId === '${id}'` : 'true'}), todayStr, getProgramSettings(), getSchoolDayInfo(todayStr), getAttendanceState, generalAttendanceStart)`));
        const cells = m.rows.map(r => r.cells[m.todayIndex]);
        for (const row of m.rows) {
            const cell = row.cells[m.todayIndex], s = summaryOf(row.id);
            assert.deepEqual([cell.total, cell.left, cell.absent, cell.recorded - cell.absent], [s.total, s.unrecorded, s.absent, s.present], today + ' ' + row.id);
        }
        const all = summaryOf('');
        assert.deepEqual([cells.reduce((n, c) => n + c.total, 0), cells.reduce((n, c) => n + c.left, 0)], [all.total, all.unrecorded], today);
        // الثلاثاء: أ 6 من 6، ب 2 من 5 (بلا انضمام بسجل، وبلا انضمام ولا سجل)، ج 3 من 3. الأربعاء: لا تسجيل لأحد.
        assert.deepEqual([all.total, all.unrecorded], today === WED ? [14, 14] : [14, 11], today);
    }
});

test('م24: joinedOn قبل بداية الفصل ⇒ العدّ من بداية الفصل لا قبلها؛ وبداية الفصل الفارغة أو الغائبة لا يُقارَن بها', () => {
    const h = joinedHarness([]), start = passedStart(h);
    assert.equal(start(pupil('قبل الفصل', 'h1', '2026-12-10')), '2026-12-13');
    assert.equal(start(pupil('قبل الفصل بسجل لاحق', 'h1', '2026-12-10', fullHistory(['2026-12-15']))), '2026-12-13', 'السجل لا يؤخّر البداية');
    assert.equal(start(pupil('بعد بداية الفصل', 'h1', '2026-12-14')), '2026-12-14', 'الأحدث لا الأقدم');
    assert.equal(start(pupil('يوم بداية الفصل', 'h1', '2026-12-13')), '2026-12-13');
    h.state.season.termStart = '';
    assert.equal(start(pupil('فصل فارغ', 'h1', '2026-12-10')), '2026-12-10');
    delete h.state.season.termStart;
    assert.equal(start(pupil('فصل غائب', 'h1', '2026-12-10')), '2026-12-10');
    // في الجدول: بداية الفصل الإثنين 14-12 ⇒ لا عمود للأحد، والطالب يُعدّ من الإثنين.
    const m = joinedHarness([pupil('طالب', 'h1', '2026-12-10')], { termStart: '2026-12-14' }).model();
    assert.deepEqual(kinds(m, 'h1'), [['2026-12-14', 'none', 1, 1], ['2026-12-15', 'none', 1, 1], [WED, 'none', 1, 1]]);
});

test('م25 (موقع البنات الحي، حلقة من 21): اثنتان غائبتان الإثنين فقط والباقيات بلا سجل ⇒ الأحد «لم تبدأ» 21، والإثنين «باقي 19» لا «اكتمل»، والثلاثاء «لم تبدأ» من 21 وتفصيله 21 اسماً', () => {
    const list = Array.from({ length: 21 }, (_, i) => pupil(`طالبة ${String(i + 1).padStart(2, '0')}`, 'h1', '2026-12-10',
        i < 2 ? { '2026-12-14': { attended: false, absence: 'excused' } } : {}));
    const h = joinedHarness(list, { feminine: true }), m = h.model();
    assert.deepEqual(kinds(m, 'h1'), [['2026-12-13', 'none', 21, 21], ['2026-12-14', 'left', 21, 19], ['2026-12-15', 'none', 21, 21], [WED, 'none', 21, 21]]);
    assert.equal(m.status.past, 'من أيام سابقة: باقي 21 طالبة في حلقة واحدة');   // fix3b: 21 طالبة مختلفة؛ كان 61 خانة (21+19+21)
    let markup = h.render();
    assert.match(cellMarkup(markup, 'h1', '2026-12-13'), /class="gef-cell gef-none-past"[\s\S]*بلا إدخال/);
    assert.match(cellMarkup(markup, 'h1', '2026-12-14'), /class="gef-cell gef-past"[\s\S]*باقي 19/);
    assert.doesNotMatch(cellMarkup(markup, 'h1', '2026-12-14'), /اكتمل/);
    assert.match(cellMarkup(markup, 'h1', '2026-12-15'), /class="gef-cell gef-none-past"[\s\S]*بلا إدخال/);
    const tuesday = detailOf(h.act({ gef: 'cell', halaqa: 'h1', date: '2026-12-15' }))[0];
    assert.match(tuesday, /<div class="gef-detail-meta">لم تُسجَّل أي طالبة من <b>21<\/b><\/div>/);
    assert.match(tuesday, /لم تُسجَّل بعد \(21\)/);
    assert.equal((tuesday.match(/class="gef-chip"/g) || []).length, 21);
    const monday = detailOf(h.act({ gef: 'cell', halaqa: 'h1', date: '2026-12-14' }))[0];
    assert.match(text(monday), /سُجّلت 2 من 21 \(غابت 2\)/);
    assert.equal((monday.match(/class="gef-chip"/g) || []).length, 19);
});

test('م26: طالبة joinedOn 14-12 ولها سجل حضور يوم 13-12 ⇒ تُعدّ يوم 13-12 (لا يُتخطّى يوم مسجَّل فعلاً)', () => {
    const list = [pupil('طالبة سُجّلت قبل انضمامها', 'h1', '2026-12-14', { '2026-12-13': { attended: true } })];
    const h = joinedHarness(list), m = h.model();
    assert.deepEqual(kinds(m, 'h1'), [['2026-12-13', 'ok', 1, 0], ['2026-12-14', 'none', 1, 1], ['2026-12-15', 'none', 1, 1], [WED, 'none', 1, 1]]);
    const start = passedStart(h);
    assert.equal(start(list[0]), '2026-12-13');
    // السجل الأقدم من بداية الفصل الأحدث يغلب أيضاً، والسجل الأحدث لا يؤخّر البداية.
    assert.equal(start(pupil('سجل قبل الفصل', 'h1', '2026-12-10', { '2026-12-11': { attended: true } })), '2026-12-11');
    assert.equal(start(pupil('سجل بعد الانضمام', 'h1', '2026-12-14', { '2026-12-15': { attended: true } })), '2026-12-14');
    // مفتاح سجل غير تاريخ لا يُعدّ سجلاً.
    assert.equal(start(pupil('مفتاح غير تاريخ', 'h1', '2026-12-14', { notes: { attended: true } })), '2026-12-14');
});

test('م27: joinedOn بقيمة غير صالحة الشكل ⇒ البداية كما كانت (generalAttendanceStart)', () => {
    const h = joinedHarness([]), start = passedStart(h);
    for (const joinedOn of ['10-12-2026', '2026/12/10', '2026-12-1', 'abc', 20261210, '2026-02-30', { at: 1 }])
        for (const history of [{}, { '2026-12-14': { attended: true } }]) {
            const student = { id: 'x', name: 'x', halaqaId: 'h1', joinedOn, history };
            h.ctx.__student = student;
            assert.equal(start(student), h.run('generalAttendanceStart(__student)'), JSON.stringify([joinedOn, Object.keys(history)]));
        }
    const m = joinedHarness([pupil('طالب ثابت', 'h1', '2026-12-10', fullHistory()), { id: 'y', name: 'تاريخ مقلوب', halaqaId: 'h1', joinedOn: '10-12-2026', history: {} }]).model();
    assert.deepEqual(kinds(m, 'h1'), [['2026-12-13', 'ok', 1, 0], ['2026-12-14', 'ok', 1, 0], ['2026-12-15', 'ok', 1, 0], [WED, 'none', 2, 2]]);
});

// =====================================================================================
// الجولة 3 (fix3، 2026-12-16): تسميات الأيام الماضية ونص الدليل. الجدول «جدول متابعة»: لا يقيس من أدخل ولا متى.
// ت3-1 إلى ت3-5 بدوال العرض الحقيقية في vm.
// =====================================================================================
const FORMS3 = [['masculine', false, 'لا طلاب'], ['feminine', true, 'لا طالبات']];

test('ت3-1: خانة none في يوم ماضٍ ⇒ «بلا إدخال» والمنطوق كذلك، وفي اليوم ⇒ «لم تبدأ»؛ بالصيغتين', () => {
    for (const [form, feminine] of FORMS3) {
        const h = harness(fixture(), WED, { feminine }), m = h.model(), markup = h.render();
        assert.equal(cellOf(m, 'a', TODAY).kind, 'none', form + ' ضابط: خانة أ الثلاثاء none');
        const past = cellMarkup(markup, 'a', TODAY);
        assert.match(past, /class="gef-cell gef-none-past"/, form);
        assert.match(past, /aria-label="أ · الثلاثاء: بلا إدخال"><span>بلا إدخال<\/span>/, form + ' الماضي');
        assert.doesNotMatch(past, /لم تبدأ/, form + ' الماضي');
        for (const id of IDS) {
            const today = cellMarkup(markup, id, WED);
            assert.match(today, new RegExp(`class="gef-cell gef-none-today"[^>]*aria-label="${NAMES[IDS.indexOf(id)]} · الأربعاء: لم تبدأ"><span>لم تبدأ</span>`), form + ' اليوم ' + id);
            assert.doesNotMatch(today, /بلا إدخال/, form + ' اليوم ' + id);
        }
    }
});

test('ت3-2: خانة none في أسبوع محسوم ⇒ «بلا إدخال» والمنطوق كذلك', () => {
    const list = fixture();
    list.filter(s => s.halaqaId === 'a').forEach(s => { delete s.history['2026-12-09']; });
    const h = harness(list);
    h.render();
    const markup = h.act({ gef: 'week', step: '-7' });
    assert.equal(h.model().settled, true);
    assert.equal(cellOf(h.model(), 'a', '2026-12-09').kind, 'none');
    const cell = cellMarkup(markup, 'a', '2026-12-09');
    assert.match(cell, /aria-label="أ · الأربعاء: بلا إدخال"><span>بلا إدخال<\/span>/);
    assert.doesNotMatch(markup, /لم تبدأ/);
});

test('ت3-3: خانة empty ⇒ نص ظاهر «لا طلاب» / «لا طالبات» لا «—»، وخانة future ⇒ «—» كما هي', () => {
    for (const [form, feminine, word] of FORMS3) {
        const h = joinedHarness([pupil('طالب جديد', 'h1', '2026-12-14')], { today: TODAY, feminine }), m = h.model();
        assert.deepEqual(kinds(m, 'h1').map(c => c[1]), ['empty', 'none', 'none', 'future'], form);
        const markup = h.render();
        assert.deepEqual(markup.match(/<span class="gef-cell gef-empty">[^<]*<\/span>/g), [`<span class="gef-cell gef-empty">${word}</span>`], form);
        assert.deepEqual(markup.match(/<span class="gef-cell gef-future"[^>]*>[^<]*<\/span>/g), ['<span class="gef-cell gef-future" aria-label="لم يأتِ">—</span>'], form);
        assert.equal((markup.match(/>—</g) || []).length, 1, form + ' «—» للخانة future وحدها');
    }
});

test('ت3-4: نص الدليل (help) بالصيغتين حرفياً', () => {
    for (const [form, feminine] of FORMS3) {
        const h = harness(fixture(), TODAY, { feminine });
        h.render();
        assert.equal(h.element('teacherFollowupHelp').title, HELP3[feminine ? 1 : 0], form);
    }
});

test('ت3-5 (ساكن): صنف «لا طلاب» الجديد بألوان القسم القائمة، بلا أحمر ولا أسود، ومستقل عن شكل «—»', () => {
    const css = between('<style id="teacherFollowupStyles">', '</style>');
    const rules = css.match(/[^}]*\.gef-empty[^{]*\{[^}]*\}/g) || [];
    assert.equal(rules.length, 1, 'قاعدة واحدة');
    const body = rules[0].slice(rules[0].indexOf('{') + 1, -1);
    assert.match(body, /color:/);
    for (const [, value] of body.matchAll(/(?:color|background|border)[^:]*:([^;]+)/g))
        for (const token of value.trim().split(/\s+/)) assert.match(token, /^var\(--(?:general|green|gold)-[a-z0-9-]+\)$/, 'لون من درجات القسم: ' + token);
    assert.doesNotMatch(body, /red|black|#|rgb|hsl|--red|--black/i);
    assert.doesNotMatch(rules[0], /gef-future/, 'مستقل عن شكل «—»');
    assert.doesNotMatch(css.match(/\.gef-cell\.gef-future \{[^}]*\}/)[0], /gef-empty/);
});

// الجولة 3-ب (fix3b): سطر «من أيام سابقة» يعدّ الطلاب المختلفين (pastStudents) لا خانات (طالب × يوم) الناقصة (pastLeft).
// pastLeft باقٍ كما هو للترتيب.
const statusLine = markup => text(markup.match(/<div class="gef-status">[\s\S]*?<\/div>/)[0]);

test('ت3-6: حلقة من 3، يومان ماضيان بلا إدخال والثالث سُجّل في أحدهما ⇒ 5 خانات ناقصة و«باقي 3 طلاب في حلقة واحدة»؛ بالصيغتين', () => {
    for (const [form, feminine, line] of [['masculine', false, 'من أيام سابقة: باقي 3 طلاب في حلقة واحدة'], ['feminine', true, 'من أيام سابقة: باقي 3 طالبات في حلقة واحدة']]) {
        const list = [pupil('طالب 1', 'h1', '2026-12-10'), pupil('طالب 2', 'h1', '2026-12-10'), pupil('طالب 3', 'h1', '2026-12-10', fullHistory(['2026-12-15']))];
        const h = joinedHarness(list, { termStart: '2026-12-14', feminine }), m = h.model();
        assert.deepEqual(kinds(m, 'h1'), [['2026-12-14', 'none', 3, 3], ['2026-12-15', 'left', 3, 2], [WED, 'none', 3, 3]], form);
        assert.equal(rowOf(m, 'h1').pastLeft, 5, form + ' الخانات الناقصة كما هي');
        assert.equal(m.status.past, line, form);
        assert.match(statusLine(h.render()), new RegExp(line), form + ' في العرض');
        assert.equal(rowOf(m, 'h1').pastStudents, 3, form + ' الطلاب المختلفون');
    }
});

test('ت3-7: حلقتان: طالبان ناقصان في 3 أيام (6 خانات) وطالب ناقص في يوم واحد ⇒ «باقي 3 طلاب في حلقتين»، والترتيب على pastLeft كما هو', () => {
    const list = [pupil('أ 1', 'h1', '2026-12-10'), pupil('أ 2', 'h1', '2026-12-10'),
        pupil('ب 1', 'h2', '2026-12-10', fullHistory(['2026-12-13', '2026-12-14'])), pupil('ب 2', 'h2', '2026-12-10', fullHistory())];
    const h = joinedHarness(list, { halaqas: 2 }), m = h.model();
    assert.deepEqual(m.rows.map(r => [r.id, r.pastLeft]), [['h1', 6], ['h2', 1]], 'الترتيب على pastLeft كما هو');
    assert.equal(m.status.past, 'من أيام سابقة: باقي 3 طلاب في حلقتين');
    assert.match(statusLine(h.render()), /من أيام سابقة: باقي 3 طلاب في حلقتين/);
    assert.deepEqual(m.rows.map(r => [r.id, r.pastStudents]), [['h1', 2], ['h2', 1]]);
});
