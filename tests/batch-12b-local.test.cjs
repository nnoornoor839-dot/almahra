// ملحق الدفعة 12 (قسم «ملحق الدفعة 12» في D:/المهره/notes/features/knights/batch-12-card.md): اختبار أحمر قبل البناء — 2026-12-09.
// م1: «ترقبوا» لا تظهر لأسبوع بلا يوم دراسة في أي يوم. م2: حذف الفرع القديم من knightsMessageLines. م3: لا مجلد أدلة في المستودع.
// ما وُسم «(يبقى)» أخضر قبل البناء وبعده. العدّة: tests/helpers/batch-12-harness.cjs (B.admin) وtests/helpers/knights-r2-harness.cjs، بلا تعديل.
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const cp = require('node:child_process');
const B = require('./helpers/batch-12-harness.cjs');

const { WEEK, LABEL, name, source, root } = B;
const tvjs = () => require('../tv.js');
const git = (...args) => cp.execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28 });

// =====================================================================================
// م1) «ترقبوا» بعد أسبوع إجازة كاملة (اللقطة في index.html وشريحة tv.js)
// =====================================================================================
const REVEALED_PREV = { [WEEK + '|asr']: { seconds: 9 }, [WEEK + '|maghrib']: { seconds: 9 } };
const STAGE_NAME = { asr: 'مرحلة وهمية أولى', maghrib: 'مرحلة وهمية ثانية' };
const PENDING_LABEL = '6 – 9 ديسمبر 2026';
const SUN_TUE = ['2026-12-13', '2026-12-14', '2026-12-15'];
const FULL_HOLIDAY = [{ from: '2026-12-06', to: '2026-12-12', name: 'إجازة وهمية', kind: 'official' }];
const PARTIAL_HOLIDAY = [{ from: '2026-12-06', to: '2026-12-07', name: 'إجازة وهمية', kind: 'official' }];
const slidesOf = st => tvjs().makeSlides({ stages: [st] }, st.period);

test('م1-1 إجازة كاملة 6–12 ديسمبر بلا علامة إعلان ⇒ الأحد–الثلاثاء 13–15 ديسمبر: لا revealPending في كل فترة، وشريحة الشاشة ليست «ترقبوا»', () => {
    for (const today of SUN_TUE) {
        const snap = B.admin({ today, revealed: {}, calendar: FULL_HOLIDAY }).snapshot();
        assert.equal(snap.stages.length, 2, today + ': فترتان في اللقطة');
        for (const st of snap.stages) {
            assert.equal(st.revealPending, undefined, today + ' ' + st.period + ': لا revealPending لأسبوع إجازة كاملة');
            assert.ok(!slidesOf(st).some(s => s.kind === 'revealTeaser'), today + ' ' + st.period + ': لا شريحة «ترقبوا»');
        }
    }
    // وإن كان آخر أسبوع دراسي (29 نوفمبر) معلَناً: الشاشة تعرض فرسانه بأسمائهم لا «ترقبوا».
    for (const today of SUN_TUE) {
        for (const st of B.admin({ today, revealed: REVEALED_PREV, calendar: FULL_HOLIDAY }).snapshot().stages) {
            assert.equal(st.revealPending, undefined, today + ' ' + st.period + ' (آخر أسبوع معلَن): لا revealPending');
            const slides = slidesOf(st);
            assert.ok(!slides.some(s => s.kind === 'revealTeaser'), today + ' ' + st.period + ' (آخر أسبوع معلَن): لا «ترقبوا»');
            const knights = slides.find(s => s.kind === 'weekKnights');
            assert.ok(knights, today + ' ' + st.period + ': شريحة فرسان آخر أسبوع معلَن');
            assert.match(JSON.stringify(knights), new RegExp(name(st.period === 'asr' ? 20 : 62)), today + ' ' + st.period + ': اسم الفارس');
        }
    }
});

test('م1-2 (يبقى) الأسبوع نفسه بلا إجازة ⇒ revealPending بعنوان 6 – 9 ديسمبر كما اليوم', () => {
    for (const today of SUN_TUE) {
        for (const st of B.admin({ today, revealed: {} }).snapshot().stages) {
            assert.deepEqual(st.revealPending, { stageName: STAGE_NAME[st.period], weekLabel: PENDING_LABEL }, today + ' ' + st.period);
            assert.ok(slidesOf(st).some(s => s.kind === 'revealTeaser'), today + ' ' + st.period + ': شريحة «ترقبوا»');
        }
    }
});

test('م1-3 إجازة جزئية (6 و7 ديسمبر إجازة، الثلاثاء والأربعاء دراسة) ⇒ revealPending في 13 و14 و15 ديسمبر', () => {
    for (const today of SUN_TUE) {
        for (const st of B.admin({ today, revealed: {}, calendar: PARTIAL_HOLIDAY }).snapshot().stages)
            assert.deepEqual(st.revealPending, { stageName: STAGE_NAME[st.period], weekLabel: PENDING_LABEL }, today + ' ' + st.period);
    }
});

test('م1-4 (يبقى) ج1 وج4 وج7 في tests/batch-12-local.test.cjs خضراء كما هي (تشغيل الاختبارات القائمة نفسها)', () => {
    // NODE_TEST_CONTEXT يُحذف وإلا عدّ node الاستدعاء تداخلاً فتخطّى الملف؛ والمخرج بصيغة tap ليُعدّ.
    const env = { ...process.env }; delete env.NODE_TEST_CONTEXT;
    const r = cp.spawnSync(process.execPath, ['--test', '--test-reporter=tap', '--test-name-pattern=ج1|ج4|ج7', path.join('tests', 'batch-12-local.test.cjs')],
        { cwd: root, encoding: 'utf8', maxBuffer: 1 << 26, env });
    const out = r.stdout + r.stderr;
    const count = k => Number((new RegExp('^# ' + k + ' (\\d+)', 'm').exec(out) || [])[1]);
    assert.equal(count('fail'), 0, 'ج1/ج4/ج7: 0 فاشل\n' + out);
    assert.ok(count('pass') >= 3, 'ج1 وج4 وج7 شُغِّلت فعلاً (pass ≥ 3)\n' + out);
    for (const n of ['ج1 ', 'ج4 ', 'ج7 ']) assert.match(out, new RegExp('^\\s*ok \\d+ - ' + n, 'm'), n + 'نجح');
    assert.equal(r.status, 0, 'رمز الخروج');
});

// =====================================================================================
// م2) knightsMessageLines بلا الفرع القديم
// =====================================================================================
const PREP_ZERO = '🏠 التحضير المنزلي: 0 نقطة';
const OLD_DAY_PREFIX = '🏅 فارس حلقته: ', OLD_PENDING = 'الفرسان يُحسمون الأربعاء';

test('م2-1 knightsMessageLines: المصدر بلا الفرع القديم، والاستدعاء بثلاثة معاملات = بأربعة والرابع 0', async t => {
    await t.test('م2-1أ المصدر لا يحوي arguments.length ولا «🏅 فارس حلقته: » ولا «الفرسان يُحسمون الأربعاء»', () => {
        const src = source('knightsMessageLines', B.read('index.html'));
        assert.ok(!src.includes('arguments.length'), 'لا arguments.length في knightsMessageLines');
        assert.ok(!src.includes("'" + OLD_DAY_PREFIX + "'"), "لا '🏅 فارس حلقته: ' في knightsMessageLines");
        assert.ok(!src.includes("'" + OLD_PENDING + "'"), "لا 'الفرسان يُحسمون الأربعاء' في knightsMessageLines");
    });
    // دالة index.html الحقيقية في عدّة ر2 (بالنص الحالي على القرص، كما تقرؤه الاختبارات القائمة).
    const { harness } = require('./helpers/knights-r2-harness.cjs');
    const h = harness(), row = h.row('a');
    const student = h.list.find(s => row.nominees.some(n => String(n.id) === String(s.id) && n.nominations.length > 0));
    await t.test('م2-1ب أسبوع مجمَّد وطالب مرشَّح: ثلاثة معاملات = أربعة والرابع 0، وفيه سطر التحضير الصفري و«🏅 فارس اليوم: »', () => {
        assert.ok(student, 'شرط المثال: طالب مرشَّح في الصف');
        const three = h.call('knightsMessageLines', student, [row], true);
        const four = h.call('knightsMessageLines', student, [row], true, 0);
        assert.ok(four.includes(PREP_ZERO), 'الاستدعاء بأربعة فيه سطر التحضير الصفري: ' + JSON.stringify(four));
        assert.ok(four.some(l => l.startsWith('🏅 فارس اليوم: ')), 'الاستدعاء بأربعة فيه «🏅 فارس اليوم: »');
        assert.deepEqual(three, four, 'ثلاثة معاملات = أربعة والرابع 0');
        assert.ok(three.includes(PREP_ZERO), 'الاستدعاء بثلاثة فيه سطر التحضير الصفري');
    });
    await t.test('م2-1ج أسبوع غير مجمَّد (weekIsFrozen=false) ⇒ [«🏠 التحضير المنزلي: 0 نقطة»] وحده', () => {
        assert.deepEqual(h.call('knightsMessageLines', student, [row], false), [PREP_ZERO]);
    });
});

// ملفات اختبار الفرسان الثمانية (جرد الملحق) وملفات tests/rules/*.json التي تقرؤها.
// tests/rules/design-expectation-audit.json مستثنى: سجلّ فروق الكود (hunks قبل/بعد) يحوي نص index.html القديم بطبيعته، وليس متوقَّعات رسالة.
const EIGHT = ['tests/helpers/knights-r2-harness.cjs', 'tests/helpers/tv-harness.cjs', 'tests/knights-owner-auto-local.test.cjs', 'tests/knights-r2-local.test.cjs',
    'tests/knights-r2-selection-local.test.cjs', 'tests/knights-r2b-local.test.cjs', 'tests/knights-r2b-review2-local.test.cjs', 'tests/tv-knights-reveal-local.test.cjs'];
const AUDIT_RECORD = 'tests/rules/design-expectation-audit.json';
test('م2-2 لا «🏅 فارس حلقته: » ولا «الفرسان يُحسمون الأربعاء» في ملفات اختبار الفرسان الثمانية ولا في ملفات tests/rules التي تقرؤها', () => {
    const rules = new Set();
    for (const f of EIGHT) {
        const text = B.read(f);
        for (const m of text.matchAll(/rules\/([\w.-]+\.json)/g)) rules.add('tests/rules/' + m[1]);
    }
    rules.delete(AUDIT_RECORD);
    assert.ok(rules.has('tests/rules/knights-answer-key.json') && rules.has('tests/rules/knights-r2-answer-key.json'), 'شرط المثال: مفتاحا الفرسان ضمن المقروء');
    // م2-3: الحقل verbatimAnswerKey (في أي مستوى) نسخة حرفية من وثيقة المالك التاريخية، لا متوقَّع لناتج الدالة؛ يُحذف قبل البحث.
    const dropVerbatim = v => Array.isArray(v) ? v.map(dropVerbatim) : v && typeof v === 'object'
        ? Object.fromEntries(Object.entries(v).filter(([k]) => k !== 'verbatimAnswerKey').map(([k, x]) => [k, dropVerbatim(x)])) : v;
    const hits = [];
    for (const f of [...EIGHT, ...[...rules].sort()]) {
        const text = f.endsWith('.json') ? JSON.stringify(dropVerbatim(JSON.parse(B.read(f)))) : B.read(f);
        for (const needle of [OLD_DAY_PREFIX, OLD_PENDING]) {
            const n = text.split(needle).length - 1;
            if (n) hits.push(f + ' × ' + n + ' «' + needle.trim() + '»');
        }
    }
    assert.deepEqual(hits, [], 'نص الرسالة القديم ما زال في المتوقَّعات');
});

// =====================================================================================
// م3) لا مجلد أدلة داخل المستودع
// =====================================================================================
const EVIDENCE = 'tests/batch-12-build-evidence/';
test('م3-1 tests/batch-12-build-evidence/ غير موجود على القرص ولا في git ولا في addedFiles للفئة 37', () => {
    assert.equal(fs.existsSync(path.join(root, EVIDENCE)), false, 'المجلد غير موجود على القرص');
    const untracked = git('ls-files', '--others', '--exclude-standard').split(/\r?\n/).filter(f => f.startsWith(EVIDENCE));
    assert.deepEqual(untracked, [], 'git ls-files --others --exclude-standard بلا المجلد');
    const diffed = git('diff', '--name-only', B.BASE).split(/\r?\n/).filter(f => f.startsWith(EVIDENCE));
    assert.deepEqual(diffed, [], 'git diff --name-only 8da66c1 بلا المجلد');
    const audit = JSON.parse(fs.readFileSync(path.join(root, AUDIT_RECORD), 'utf8'));
    const added = (audit.batch12?.addedFiles || []).map(r => r.file).filter(f => f.startsWith(EVIDENCE));
    assert.deepEqual(added, [], 'batch12.addedFiles بلا ملف تحت المجلد');
});
