const { test } = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { harness, student, copy, source, html, QuranMeasure, generalEntryPoints } = require('./helpers/quick-entry-harness.cjs');

const SUN = '2026-11-01', MON = '2026-11-02', TUE = '2026-11-03';
function recording(kind, from, to, grade = 'good', at = 1, extra = {}) {
    const spec = { from, to }, measured = QuranMeasure.measure({ spec });
    const points = generalEntryPoints({ lines: measured.lines, kind, gradeId: grade, settings: {
        grades: [{ id: 'good', percent: 100 }, { id: 'repeat', percent: 0 }], kindMult: { newMemorization: 3, review: 1, near: 1 }
    } });
    return { kind, spec, grade, iv: measured.intervals.flat(), mult: points.mult, points: points.points,
        rep: 1, at, by: 'original-teacher', halaqaId: 'h1', stageId: 'stage1', heardBy: 't1', ...extra };
}
const first = () => recording('new', [114, 1], [114, 6], 'good', 101);
const later = () => recording('new', [113, 1], [113, 5], 'good', 202);
function fixture(entries = { first: first() }, extra = {}) {
    return student({}, { id: 1, sid: 'fake-sid', lastSurah: 114, lastAyah: 1, history: {
        [SUN]: { attended: true, absence: '', note: 'ملاحظة وهمية', criteria: { early: 5 }, criteriaPoints: 5,
            hijri: 'وهمي', entries }, [MON]: { attended: true, entries: {} }
    }, ...extra });
}
function setup(s = fixture()) {
    const h = harness(s);
    h.state.settings.kindMult.near = 1;
    h.state.calendar = { id: 's1', termStart: '2026-10-01', termEnd: '2026-12-31', calendar: [],
        frozenWeeks: {}, revealedWeeks: {}, weekKnightsLog: {} };
    h.state.serverSeason = copy(h.state.calendar);
    h.state.serverStudents = [copy(s)];
    h.ctx.window.almahraPrograms.getSeasonFromServer = async () => copy(h.state.serverSeason);
    h.ctx.window.almahraPrograms.getStudentsFromServer = async () => copy(h.state.serverStudents);
    h.ctx.document.body = { classList: { contains: () => false } };
    h.run(`todayStr = '${TUE}'`);
    h.run(html.match(/const dayPoints = .*;/)[0]);
    const toolState = html.match(/const supervisorEditState = .*;/);
    assert.ok(toolState, 'أداة «التسجيلات» غائبة: supervisorEditState');
    h.run(toolState[0]);
    h.install('supervisorEditDayLabel', 'renderSupervisorEditDays', 'supervisorEditWeekLocked', 'getSupervisorEditDays',
        'supervisorEditHomeprepValue', 'supervisorEditHomeprepMissingMessage', 'supervisorEditHomeprepCriterion', 'supervisorEditBuildHomeprepPatch', 'supervisorEditBuildPatch',
        'openSupervisorEditModal', 'closeSupervisorEditModal', 'cancelSupervisorEditForm', 'selectSupervisorEditDay',
        'revealSupervisorEditForm', 'startSupervisorEditHomeprep', 'startSupervisorFrontierFix', 'updateSupervisorFrontierAyah',
        'startSupervisorEdit', 'previewSupervisorEdit', 'saveSupervisorEdit');
    h.build = (action = 'delete', to = null, grade = null, id = 'first', date = SUN) => {
        h.ctx.input = { action, to, grade, id, date };
        return copy(h.run('supervisorEditBuildPatch(students[0], input.date, input.id, input.action, input.to, input.grade)'));
    };
    h.apply = fields => { h.ctx.fields = fields; h.run('applyFieldsLocally(students[0], fields)'); };
    h.open = () => h.run('openSupervisorEditModal(1)');
    h.select = date => { h.ctx.editDate = date; h.run('selectSupervisorEditDay(editDate)'); };
    h.start = (action, id = 'first') => { h.ctx.editAction = action; h.ctx.editEntryId = id; h.run('startSupervisorEdit(editAction, editEntryId)'); };
    h.saveEdit = () => h.run('saveSupervisorEdit()');
    return h;
}

test('ت1 زر التسجيلات للمشرف في العام فقط', () => {
    const h = setup();
    h.ctx.generalCardTodayState = () => ({ hasEntries: false, cardState: 'ready', label: 'جاهز' });
    h.install('generalStudentsCardHtml');
    assert.match(h.run('generalStudentsCardHtml(students[0])'), /openSupervisorEditModal\(1\).*التسجيلات/);
    h.ctx.document.body.classList.contains = name => name === 'teacher-mode';
    assert.doesNotMatch(h.run('generalStudentsCardHtml(students[0])'), /التسجيلات/);
});

test('ت2 الأحد والإثنين فقط وعدد التسجيلات يوم الثلاثاء', () => {
    const h = setup(fixture({ first: first() }, { history: {
        [SUN]: { entries: { first: first() } }, [MON]: { entries: { x: later(), y: later() } }
    } }));
    assert.deepEqual(copy(h.run('getSupervisorEditDays(students[0])')), [
        { date: SUN, count: 1 }, { date: MON, count: 2 }
    ]);
    h.open();
    assert.match(h.element('supervisorEditDays').innerHTML, /الأحد.*1/);
    assert.doesNotMatch(h.element('supervisorEditDays').innerHTML, /الثلاثاء/);
});

test('ت3 الأسبوع المحسوم أو المعلن أو ذو صف مقفل بلا أيام', () => {
    const h = setup();
    for (const update of [{ frozenWeeks: { [SUN]: true } }, { revealedWeeks: { [SUN + '|asr']: true } },
        { revealedWeeks: { [SUN + '|maghrib']: true } }, { weekKnightsLog: { row: { weekStart: SUN, lockedAt: 1 } } }]) {
        Object.assign(h.state.calendar, { frozenWeeks: {}, revealedWeeks: {}, weekKnightsLog: {} }, update);
        assert.deepEqual(copy(h.run('getSupervisorEditDays(students[0])')), []);
        h.open();
        assert.match(h.element('supervisorEditDays').innerHTML, /لا أيام قابلة للتصحيح في هذا الأسبوع/);
    }
});

test('ت4 حذف جديد يبقي حقول اليوم ويعيد النقاط والمؤشر ويسجل before كاملا', () => {
    const h = setup();
    const before = copy(h.run('dayPoints(students[0].history["' + SUN + '"])'));
    const built = h.build(); assert.equal(built.error, undefined);
    assert.deepEqual(built.fields[`history.${SUN}.entries.first`], { __almahraDelete: true });
    assert.deepEqual(built.fields[Object.keys(built.fields).find(k => k.startsWith('correctionLog.'))].before, copy(first()));
    h.apply(built.fields);
    const day = h.s.history[SUN];
    for (const key of ['attended', 'absence', 'note', 'criteria', 'criteriaPoints', 'hijri']) assert.ok(Object.hasOwn(day, key), key);
    assert.equal(Object.hasOwn(day.entries, 'first'), false);
    assert.equal(before - h.run('dayPoints(students[0].history["' + SUN + '"])'), first().points);
    assert.equal(h.s.lastDailySurah, undefined);
});

test('ت5 حذف الأحدث يبقي التسجيل الأقدم بايتا بايتا', () => {
    const old = first(), h = setup(fixture({ old, first: later() }));
    const bytes = JSON.stringify(old); h.apply(h.build('delete').fields);
    assert.equal(JSON.stringify(h.s.history[SUN].entries.old), bytes);
});

test('ت6 تعديل نهاية الجديد وتقديره يحفظ المفتاح والختم ويعيد القياس والسجل', () => {
    const h = setup(), to = [114, 5], before = copy(h.s.history[SUN].entries.first);
    const built = h.build('edit', to, 'repeat'), after = built.fields[`history.${SUN}.entries.first`];
    assert.equal(built.error, undefined);
    for (const key of ['at', 'by', 'halaqaId', 'stageId', 'heardBy', 'rep']) assert.deepEqual(after[key], before[key]);
    assert.deepEqual(after.spec.from, before.spec.from); assert.deepEqual(after.spec.to, to);
    const measured = QuranMeasure.measure({ spec: after.spec });
    const points = generalEntryPoints({ lines: measured.lines, kind: 'new', gradeId: 'repeat', settings: h.state.settings });
    assert.deepEqual(after.iv, copy(measured.intervals.flat())); assert.equal(after.points, points.points);
    assert.equal(after.mult, points.mult); assert.equal(after.editedBy, 'fake-admin'); assert.ok(after.editedAt > 0);
    const log = built.fields[Object.keys(built.fields).find(k => k.startsWith('correctionLog.'))];
    assert.deepEqual(log.before, before); assert.deepEqual(log.after, after);
});

test('ت7 جديد أبعد يوم الإثنين يبقي الموضع وتنجح الكتابة', async () => {
    const s = fixture(); s.history[MON].entries.later = later(); const h = setup(s);
    h.open(); h.select(SUN); h.start('delete');
    assert.match(h.element('supervisorEditPreview').innerHTML, /الموضع لا يتغير لأن بعده تسجيل جديد في يوم لاحق/);
    await h.saveEdit(); assert.equal(h.state.writes.length, 1);
});

test('ت8 إلغاء التحضير غير المؤهل ظاهر ويعيد جمع نقاط المعايير', () => {
    const s = fixture(); s.history[SUN].criteria = { early: 5, homeprep: 10 }; s.history[SUN].criteriaPoints = 15;
    const h = setup(s), built = h.build();
    assert.match(built.preview.homeprepLine, /سيُلغى التحضير المنزلي لهذا اليوم \(−10\)/);
    assert.equal(built.fields[`history.${SUN}.criteria`].homeprep, 0);
    assert.equal(built.fields[`history.${SUN}.criteriaPoints`], 5);
});

test('ت9 قريب عابر للسورة أو مراجعة فوق الموضع أو نهاية قبل البداية ترفض بنص محدد بلا كتابة', async () => {
    for (const [id, entry, to, message] of [
        ['near', recording('near', [66, 1], [66, 3]), [65, 1], 'القريب في سورة واحدة فقط'],
        ['first', recording('review', [114, 1], [114, 3]), [113, 1], 'المراجعة تتعدّى موضع الحفظ في ذلك اليوم'],
        ['first', recording('new', [66, 5], [66, 6]), [66, 3], 'آية النهاية يجب أن تكون بعد البداية في ترتيب الحفظ (البداية: التحريم 5)']
    ]) {
        const h = setup(fixture({ [id]: entry })); h.state.settings.features.near = true;
        h.open(); h.select(SUN); h.start('edit', id);
        h.element('supervisorEditToSurah').value = to[0]; h.element('supervisorEditToAyah').value = to[1];
        h.run('previewSupervisorEdit()');
        assert.equal(h.element('supervisorEditError').textContent, message);
        await h.saveEdit(); assert.equal(h.state.writes.length, 0);
    }
});

test('ت10 حسم الأسبوع على الخادم بعد فتح النافذة يمنع الكتابة', async () => {
    const h = setup(); h.open(); h.select(SUN); h.start('delete');
    h.state.serverSeason.frozenWeeks[SUN] = true;
    assert.equal(h.state.calendar.frozenWeeks[SUN], undefined, 'الذاكرة لا تعلم بالحسم');
    await h.saveEdit(); assert.equal(h.state.writes.length, 0);
    assert.match(h.element('supervisorEditError').textContent, /تغيّرت البيانات؛ أعد فتح التسجيلات/);
});

test('ت11 تغيير التسجيل أو حذفه من جهاز آخر يمنع الكتابة', async () => {
    for (const changed of [later(), null]) {
        const h = setup(); h.open(); h.select(SUN); h.start('delete');
        if (changed) h.state.serverStudents[0].history[SUN].entries.first = changed;
        else delete h.state.serverStudents[0].history[SUN].entries.first;
        await h.saveEdit(); assert.equal(h.state.writes.length, 0);
        assert.match(h.element('supervisorEditError').textContent, /تغيّرت البيانات؛ أعد فتح التسجيلات/);
    }
});

test('ت12 نقاط الأسبوع وإحصاء اليوم بعد التصحيح لا يقرآن سجل التصحيح', () => {
    for (const action of ['delete', 'edit']) {
        const h = setup(), built = action === 'delete' ? h.build() : h.build('edit', [114, 5], 'repeat');
        h.apply(built.fields);
        const day = h.s.history[SUN], entries = Object.values(day.entries);
        const hand = entries.reduce((n, e) => n + e.points, 0);
        assert.equal(h.run('dayStats(students[0].history["' + SUN + '"]).points'), hand);
        assert.equal(h.run('dayPoints(students[0].history["' + SUN + '"])'), Math.max(0, hand + day.criteriaPoints));
        assert.ok(Object.keys(h.s.correctionLog).length === 1);
        assert.equal(h.run('dayPoints(students[0].history["' + SUN + '"]) + dayPoints(students[0].history["' + MON + '"])'),
            Math.max(0, hand + day.criteriaPoints));
    }
});

test('ت15 اليوم المختار أخضر وعنوانه ظاهر باسمه، والعنوان مخفي قبل الاختيار وعند خلو الأيام', () => {
    const h = setup(); h.open();
    assert.equal(h.element('supervisorEditEntriesTitle').classList.contains('hidden'), true);
    h.select(SUN);
    assert.equal(h.element('supervisorEditEntriesTitle').classList.contains('hidden'), false);
    assert.equal(h.element('supervisorEditEntriesTitle').textContent, 'تسجيلات الأحد 1 نوفمبر');
    assert.match(h.element('supervisorEditDays').innerHTML, /bg-emerald-700 text-white/);
    h.state.calendar.frozenWeeks[SUN] = true; h.open();
    assert.equal(h.element('supervisorEditEntriesTitle').classList.contains('hidden'), true);
});

test('ت16 عنوان المعاينة يسمي التسجيل واليوم، والسطر المختار ذهبي وكريمي', () => {
    for (const action of ['delete', 'edit']) {
        const h = setup(); h.open(); h.select(SUN); h.start(action);
        const label = h.run('generalUndoLabel(students[0].history["' + SUN + '"].entries.first)').replace(/ \(النقاط:.*\)$/, '');
        assert.equal(h.element('supervisorEditFormTitle').textContent,
            `${action === 'delete' ? 'حذف' : 'تعديل'}: ${label} · الأحد 1 نوفمبر`);
        assert.match(h.element('supervisorEditEntries').innerHTML, /border-\[#c9b14b\].*bg-\[#fff9e6\]/);
    }
});

test('ت17 نصا التأكيد ولونا الحذف والتعديل', () => {
    for (const [action, label, color] of [['delete', 'تأكيد الحذف', 'bg-red-700'], ['edit', 'حفظ التعديل', 'bg-emerald-700']]) {
        const h = setup(); h.open(); h.select(SUN); h.start(action);
        assert.equal(h.element('supervisorEditSave').textContent, label);
        assert.equal(h.element('supervisorEditSave').classList.contains(color), true);
    }
});

test('ت18 خطأ التعديل يخفي المعاينة ويعطل التأكيد بمظهر باهت', () => {
    const h = setup(); h.open(); h.select(SUN); h.start('edit');
    h.element('supervisorEditToAyah').value = '0'; h.run('previewSupervisorEdit()');
    assert.equal(h.element('supervisorEditPreview').classList.contains('hidden'), true);
    assert.equal(h.element('supervisorEditSave').disabled, true);
    assert.equal(h.element('supervisorEditSave').classList.contains('opacity-40'), true);
});

test('ت19 تغير البيانات يترك رسالة لم يحفظ وإغلاق وحده حتى إعادة الفتح', async () => {
    const h = setup(); h.open(); h.select(SUN); h.start('delete');
    h.state.serverStudents[0].history[SUN].entries.first = later();
    await h.saveEdit();
    assert.equal(h.element('supervisorEditError').textContent, 'لم يُحفظ. تغيّرت البيانات؛ أعد فتح التسجيلات');
    assert.equal(h.element('supervisorEditPreview').classList.contains('hidden'), true);
    assert.equal(h.element('supervisorEditSave').classList.contains('hidden'), true);
    assert.equal(h.element('supervisorEditCancel').classList.contains('hidden'), true);
    assert.equal(h.element('supervisorEditClose').classList.contains('hidden'), false);
    h.open(); assert.equal(h.element('supervisorEditClose').classList.contains('hidden'), true);
});

test('ت20 الأيام بلا تسجيلات تختفي ورسالة الخلو تظهر إن لم يبق يوم', () => {
    const h = setup(fixture({}, { history: { [SUN]: { entries: {} }, [MON]: { entries: {} } } }));
    assert.deepEqual(copy(h.run('getSupervisorEditDays(students[0])')), []);
    h.open(); assert.equal(h.element('supervisorEditDays').innerHTML.includes('لا أيام قابلة للتصحيح في هذا الأسبوع'), true);
    assert.equal(h.element('supervisorEditEntriesTitle').classList.contains('hidden'), true);
});

test('ت21 صيغة اليوم باسم الشهر الميلادي وأرقام غربية وعدد التسجيلات', () => {
    const h = setup(); h.open();
    assert.match(h.element('supervisorEditDays').innerHTML, /الأحد 1 نوفمبر · التسجيلات: 1/);
    assert.doesNotMatch(h.element('supervisorEditDays').innerHTML, /01-11|١/);
});

test('ت22 هوية النموذج: تركيز أخضر ومعاينة واحدة ذهبية وتعليق صحيح', () => {
    const block = html.slice(html.indexOf('id="supervisorEditModal"'), html.indexOf('id="generalAbsenceModal"'));
    assert.match(block, /id="supervisorEditToAyah"[^>]*focus:border-emerald-700/);
    assert.match(block, /id="supervisorEditPreview"[^>]*bg-\[#fff9e6\][^>]*border-\[#c9b14b\]/);
    assert.doesNotMatch(block, /amber|#f59e0b/);
    assert.match(html.slice(html.indexOf('id="supervisorEditModal"') - 70, html.indexOf('id="supervisorEditModal"')), /نافذة التسجيلات/);
});

test('ت23 إرشاد اختيار اليوم يظهر قبل الاختيار ويختفي بعده وعند خلو الأيام', () => {
    const h = setup(); h.open();
    const block = html.slice(html.indexOf('id="supervisorEditModal"'), html.indexOf('id="generalAbsenceModal"'));
    assert.match(block, /id="supervisorEditDayHint"[^>]*>اختر يوماً لعرض تسجيلاته<\/p>/);
    const hint = h.element('supervisorEditDayHint');
    assert.equal(hint.classList.contains('hidden'), false);
    h.select(SUN);
    assert.equal(hint.classList.contains('hidden'), true);
    const empty = setup(fixture({}, { history: { [SUN]: { entries: {} }, [MON]: { entries: {} } } }));
    empty.open();
    assert.equal(empty.element('supervisorEditDayHint').classList.contains('hidden'), true);
});

function eligibleSetup(extra = {}) {
    const s = fixture({ first: recording('new', [114, 1], [108, 1], 'good', 101),
        review: recording('review', [100, 1], [95, 1], 'good', 102) }, extra);
    s.history[SUN].criteria = { violation: -5 };
    s.history[SUN].criteriaPoints = -5;
    const h = setup(s);
    h.state.settings.stages = [{ id: 'stage1', name: 'متوسط' }];
    h.state.settings.criteria.push({ id: 'homeprep', name: 'التحضير المنزلي', points: 10, enabled: true, optIn: true });
    return h;
}

test('ت28 رأس الموضع والأقسام المرتبة والفراغات والتحضير', () => {
    const h = eligibleSetup(); h.state.settings.features.near = true; h.open(); h.select(SUN);
    const block = html.slice(html.indexOf('id="supervisorEditModal"'), html.indexOf('id="generalAbsenceModal"'));
    assert.match(block, /id="supervisorEditCurrentFrontier"/);
    assert.match(h.element('supervisorEditCurrentFrontier').textContent, /الموضع الآن:/);
    assert.match(block, /id="supervisorEditFrontierSection"/);
    const rows = h.element('supervisorEditEntries').innerHTML;
    assert.ok(rows.indexOf('الجديد') < rows.indexOf('القريب') && rows.indexOf('القريب') < rows.indexOf('المراجعة') && rows.indexOf('المراجعة') < rows.indexOf('التحضير المنزلي'), rows);
    assert.match(rows, /القريب[\s\S]*لا تسجيل/);
});

test('ت29 قسم تصحيح الموضع يعمل ولو لا أيام قابلة للتصحيح', () => {
    const h = setup(); h.state.calendar.frozenWeeks[SUN] = true; h.open();
    assert.match(h.element('supervisorEditDays').innerHTML, /لا أيام قابلة للتصحيح/);
    assert.equal(h.element('supervisorEditFrontierSection').classList.contains('hidden'), false);
    h.run('startSupervisorFrontierFix()');
    assert.equal(h.element('supervisorEditForm').classList.contains('hidden'), false);
    h.run('cancelSupervisorEditForm()');
    assert.equal(h.element('supervisorEditForm').classList.contains('hidden'), true);
});

test('ت30 تصحيح الموضع من النافذة يكتب الرقعة نفسها دون تاريخ أو نقاط', async () => {
    const h = setup(); h.open(); h.run('startSupervisorFrontierFix()');
    h.element('supervisorEditFrontierSurah').value = 113; h.element('supervisorEditFrontierAyah').value = 3;
    h.run('previewSupervisorEdit()');
    assert.match(h.element('supervisorEditPreview').innerHTML, /لا يغيّر النقاط/);
    await h.saveEdit();
    assert.equal(h.state.writes.length, 1);
    const fields = h.state.writes[0].fields;
    assert.deepEqual(Object.keys(fields).sort(), Object.keys(h.run('pinBaseFields(students[0])')).concat('frontierFix').sort());
    assert.deepEqual(fields.frontierFix.prev, { surah: 114, ayah: 6 });
    assert.equal(fields.frontierFix.surah, 113); assert.equal(fields.frontierFix.ayah, 3);
    assert.equal(fields.frontierFix.by, 'fake-admin'); assert.ok(fields.frontierFix.at > 0);
    assert.equal(h.state.prompts.length, 0);
});

test('ت31 الموضع غير الصحيح أو المطابق يرفض بلا كتابة', async () => {
    for (const [surah, ayah] of [[115, 1], [114, 6]]) {
        const h = setup(); h.open(); h.run('startSupervisorFrontierFix()');
        h.element('supervisorEditFrontierSurah').value = surah; h.element('supervisorEditFrontierAyah').value = ayah;
        h.run('previewSupervisorEdit()'); await h.saveEdit();
        assert.match(h.element('supervisorEditError').textContent, /موضعاً صحيحاً|مطابق/);
        assert.equal(h.state.writes.length, 0);
    }
});

test('ت32 احتساب تحضير مؤهل يحفظ المعايير ونقاط اليوم والسجل', async () => {
    const h = eligibleSetup(); h.open(); h.select(SUN); h.run('startSupervisorEditHomeprep()');
    assert.match(h.element('supervisorEditPreview').innerHTML, /نقاط التحضير: 0 ← 10/);
    await h.saveEdit(); assert.equal(h.state.writes.length, 1);
    const f = h.state.writes[0].fields;
    assert.deepEqual(f[`history.${SUN}.criteria`], { violation: -5, homeprep: 10 });
    assert.equal(f[`history.${SUN}.criteriaPoints`], 5);
    const log = f[Object.keys(f).find(k => k.startsWith('correctionLog.'))];
    assert.equal(log.action, 'homeprep'); assert.equal(log.entryId, null);
    assert.equal(log.homeprepBefore, 0); assert.equal(log.homeprepAfter, 10);
});

test('ت33 تقدير مراجعة دون جيد يمنع احتساب التحضير', async () => {
    const h = eligibleSetup(); h.s.history[SUN].entries.review.grade = 'repeat'; h.state.serverStudents[0] = copy(h.s);
    h.open(); h.select(SUN); h.run('startSupervisorEditHomeprep()'); await h.saveEdit();
    assert.equal(h.element('supervisorEditError').textContent, h.run('homePrepRejectionMessage(getProgramSettings())'));
    assert.equal(h.state.writes.length, 0);
});

test('ت34 نقص حد المرحلة يمنع احتساب التحضير', async () => {
    const h = eligibleSetup(); h.s.history[SUN].entries.first = recording('new', [114, 1], [113, 5]); h.state.serverStudents[0] = copy(h.s);
    h.open(); h.select(SUN); h.run('startSupervisorEditHomeprep()'); await h.saveEdit();
    assert.match(h.element('supervisorEditError').textContent, /الجديد 15 سطراً/);
    assert.equal(h.state.writes.length, 0);
});

test('ت35 توقف الجديد يحكم بتاريخ اليوم المختار في الاتجاهين', () => {
    const h = eligibleSetup({ newPaused: [{ from: SUN, to: MON }] });
    h.s.history[SUN].entries.first = recording('new', [114, 1], [113, 5]);
    assert.deepEqual(copy(h.run(`homePrepMissing(students[0], Object.values(students[0].history['${SUN}'].entries), getProgramSettings(), '${SUN}')`)), []);
    const h2 = eligibleSetup({ newPaused: [{ from: MON, to: null }] });
    h2.s.history[SUN].entries.first = recording('new', [114, 1], [113, 5]);
    assert.match(copy(h2.run(`homePrepMissing(students[0], Object.values(students[0].history['${SUN}'].entries), getProgramSettings(), '${SUN}')`)).join(' '), /الجديد 15/);
});

test('ت36 تقصير الجديد دون حد المرحلة يلغي التحضير في المعاينة والرقعة', () => {
    const h = eligibleSetup(); h.s.history[SUN].criteria.homeprep = 10; h.s.history[SUN].criteriaPoints = 5;
    const built = h.build('edit', [113, 5], 'good');
    assert.match(built.preview.homeprepLine, /سيُلغى التحضير المنزلي/);
    assert.equal(built.fields[`history.${SUN}.criteria`].homeprep, 0);
    assert.equal(built.fields[`history.${SUN}.criteriaPoints`], -5);
});

test('ت37 تصحيح يدوي أحدث يفسر ثبات الموضع قبل التسجيلات اللاحقة', () => {
    const s = fixture(); s.history[MON].entries.later = later(); s.frontierFix = { surah: 112, ayah: 1, at: 500, by: 'fake-admin', prev: { surah: 114, ayah: 1 } };
    const h = setup(s), built = h.build();
    assert.equal(built.preview.sameLaterLine, 'الموضع لا يتغير: صُحّح يدوياً بعد هذا التسجيل');
    assert.equal(Number(built.preview.dayBefore) - Number(built.preview.dayAfter), first().points);
});

test('ت38 تغير معيار اليوم على الخادم يمنع حفظ التحضير', async () => {
    const h = eligibleSetup(); h.open(); h.select(SUN); h.run('startSupervisorEditHomeprep()');
    h.state.serverStudents[0].history[SUN].criteria.violation = -2;
    await h.saveEdit();
    assert.match(h.element('supervisorEditError').textContent, /تغيّرت البيانات؛ أعد فتح التسجيلات/);
    assert.equal(h.state.writes.length, 0);
});

test('ت39 حارس: سلوك homePrepMissing بلا تاريخ وصفحة المعلم والتراجع والإدخال والإعدادات باق', () => {
    const h = eligibleSetup({ newPaused: [{ from: MON, to: null }] });
    const oldHtml = execFileSync('git', ['show', '33bc1a9:index.html'], { cwd: __dirname + '/..', encoding: 'utf8', maxBuffer: 8 << 20 });
    h.run(source('homePrepMissing', oldHtml).replace('function homePrepMissing(', 'function oldHomePrepMissing('));
    const stages = ['ابتدائي', 'متوسط', 'ثانوي', 'تمهيدي', 'حلقة خاصة'];
    const pauses = [undefined, null, [], 'متوقف', [null], [{ from: MON, to: null }],
        [{ from: SUN, to: null }], [{ from: MON, to: TUE }], [{ from: SUN, to: MON }],
        [{ from: SUN, to: TUE }, { from: MON, to: null }], [{ from: SUN, to: null }, null],
        [{ from: MON, to: null }, { from: SUN, to: MON }]];
    const news = [null, recording('new', [114, 1], [114, 3]), recording('new', [114, 1], [113, 5])];
    const reviews = [null, recording('review', [100, 1], [100, 3]), recording('review', [100, 1], [95, 1])];
    let compared = 0;
    for (const stage of stages) for (const pause of pauses) for (const newEntry of news) for (const review of reviews) for (const grade of ['good', 'repeat']) {
        h.state.settings.stages = [{ id: 'stage1', name: stage }];
        h.s.newPaused = pause;
        h.ctx.sampleEntries = [newEntry, review && { ...review, grade }].filter(Boolean);
        for (const args of ['students[0], sampleEntries', 'students[0], sampleEntries, getProgramSettings()',
            'students[0], sampleEntries, getProgramSettings(), undefined', 'students[0], sampleEntries, getProgramSettings(), null']) {
            assert.deepEqual(copy(h.run(`homePrepMissing(${args})`)), copy(h.run(`oldHomePrepMissing(${args})`)), `${stage} ${JSON.stringify(pause)} ${args}`);
        }
        compared++;
    }
    assert.equal(compared, 1080);
    for (const name of ['undoLastGeneralEntry', 'saveGeneralQuickEntry', 'saveGeneralFrontierFix']) assert.ok(source(name));
    assert.match(html, /function renderTeacherHome\(/);
});

test('ت40 الأعداد ذات الإشارة في النافذة معزولة باتجاه يساري', () => {
    const h = eligibleSetup(); h.s.history[SUN].criteria.homeprep = 10;
    h.open(); h.select(SUN);
    assert.match(h.element('supervisorEditEntries').innerHTML, /محتسب \(<bdi dir="ltr">\+10<\/bdi>\)/);
    h.start('delete', 'first');
    assert.match(h.element('supervisorEditPreview').innerHTML, /سيُلغى التحضير المنزلي لهذا اليوم \(<bdi dir="ltr">−10<\/bdi>\)/);
});

test('ت41 النموذج يلحق بالسطر المختار أو قسم التحضير أو قسم الموضع', () => {
    const h = eligibleSetup(); h.open(); h.select(SUN);
    for (const action of ['delete', 'edit']) {
        h.start(action, 'first');
        assert.equal(h.element('supervisorEditForm').parentNode?.id, 'supervisorEditRow0');
    }
    h.run('startSupervisorEditHomeprep()');
    assert.equal(h.element('supervisorEditForm').parentNode?.id, 'supervisorEditHomeprepSection');
    h.run('startSupervisorFrontierFix()');
    assert.equal(h.element('supervisorEditForm').parentNode?.id, 'supervisorEditFrontierSection');
});

test('ت42 توضيح الموضع ظاهر والزر مخفي عند فتح نموذجه وتركيز حقليه أخضر', () => {
    const h = setup(); h.open();
    const block = html.slice(html.indexOf('id="supervisorEditModal"'), html.indexOf('id="generalAbsenceModal"'));
    assert.match(block, /يغيّر موضع الطالب فقط ولا يغيّر نقاطه/);
    for (const id of ['supervisorEditFrontierSurah', 'supervisorEditFrontierAyah'])
        assert.match(block, new RegExp(`id="${id}"[^>]*class="[^"]*supervisor-edit-field`));
    h.run('startSupervisorFrontierFix()');
    assert.equal(h.element('supervisorEditFrontierButton').classList.contains('hidden'), true);
    assert.equal(h.element('supervisorEditFormTitle').classList.contains('hidden'), true);
});

test('ت43 رسالة دون الحد تذكر المسجل والحد حرفياً للجديد والمراجعة', () => {
    const h = eligibleSetup();
    h.s.history[SUN].entries.first = recording('new', [114, 1], [113, 5]);
    assert.equal(h.run(`supervisorEditHomeprepValue(students[0], '${SUN}', Object.values(students[0].history['${SUN}'].entries), getProgramSettings(), 10, true).error`),
        'التحضير المنزلي يحتاج الجديد 15 سطراً، والمسجّل 7 أسطر');
    h.s.history[SUN].entries.first = recording('new', [114, 1], [108, 1]);
    delete h.s.history[SUN].entries.review;
    assert.equal(h.run(`supervisorEditHomeprepValue(students[0], '${SUN}', Object.values(students[0].history['${SUN}'].entries), getProgramSettings(), 10, true).error`),
        'التحضير المنزلي يحتاج المراجعة وجهين، والمسجّل 0 أوجه');
});

test('ت44 معاينة حذف أقدم من تصحيح الموضع تعرض تفسيراً واحداً', () => {
    const s = fixture(); s.frontierFix = { surah: 112, ayah: 1, at: 500, by: 'fake-admin', prev: { surah: 114, ayah: 1 } };
    const h = setup(s); h.open(); h.select(SUN); h.start('delete');
    const preview = h.element('supervisorEditPreview').innerHTML;
    assert.match(preview, /الموضع لا يتغير: صُحّح يدوياً بعد هذا التسجيل/);
    assert.doesNotMatch(preview, /الموضع: [^<]* ← [^<]*/);
});

test('ت45 سهم قائمة السورة داخل حقلها وأعلى نموذج الموضع 16 بكسل، في النافذة وحدها', () => {
    const rules = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].flatMap(m => [...m[1].replace(/\/\*[\s\S]*?\*\//g, '')
        .matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(r => ({ selector: r[1].trim().replace(/\s+/g, ' '), body: r[2] })));
    const prop = (body, name) => body.match(new RegExp(`(?:^|[;\\s])${name}\\s*:\\s*([^;]+)`))?.[1].trim();
    const inModal = selector => selector.split(',').every(s => /^\s*#supervisorEdit(?:Modal|FrontierFields)\b/.test(s));
    const toggle = rules.filter(r => inModal(r.selector) && /\.sp-toggle\s*$/.test(r.selector)).map(r => r.body).join(';');
    assert.ok(toggle, 'قاعدة سهم قائمة السورة في النافذة غائبة');
    assert.equal(prop(toggle, 'position'), 'absolute');
    assert.match(prop(toggle, 'inset-inline-end') || prop(toggle, 'left') || '', /^0(?:px)?$/);
    assert.match(prop(toggle, 'top') || '', /^0(?:px)?$/);
    assert.ok(/^0(?:px)?$/.test(prop(toggle, 'bottom') || '') || prop(toggle, 'height') === '100%', 'السهم بارتفاع الحقل كله');
    assert.match(prop(toggle, 'border') || '', /^(?:0|none)/);
    assert.match(prop(toggle, 'background') || prop(toggle, 'background-color') || '', /^transparent\b/);
    const width = Number(prop(toggle, 'width')?.match(/^(\d+)px$/)?.[1]);
    assert.ok(width > 0, 'عرض السهم بالبكسل');
    const search = rules.filter(r => inModal(r.selector) && /\.sp-search\s*$/.test(r.selector)).map(r => r.body).join(';');
    const pad = Number((prop(search, 'padding-inline-end') || prop(search, 'padding-left') || '').match(/^(\d+)px$/)?.[1]);
    assert.ok(pad >= width, `نص الحقل لا يقع تحت السهم: حشو ${pad} وعرض السهم ${width}`);
    // لوحة الإعدادات ونموذج الإدخال: قواعد sp-toggle خارج النافذة كما هي، وقائمتاهما خارج النافذة.
    const outside = rules.filter(r => /\.sp-toggle\b/.test(r.selector) && !inModal(r.selector)).map(r => r.selector + '{' + r.body.trim() + '}');
    assert.deepEqual(outside, [
        'body.teacher-mode #generalQuickSection .sp-wrap > .sp-toggle{position:absolute; inset-inline-end:0; top:0; width:44px; height:48px; border:0; background:transparent; color:var(--ink-2);}',
        'body.teacher-mode #generalQuickSection .sp-wrap > .sp-toggle svg{width:20px; height:20px; margin:auto;}',
        '.sp-wrap > .sp-toggle{flex: 0 0 36px; width: 36px; min-height: 42px; border: 1px solid var(--general-line, var(--qe-line, #cbd5e1)); border-radius: 9px; background: var(--general-surface, #fff); color: var(--general-muted, #64748b); font-size: 16px; line-height: 1;}',
        '.sp-wrap > .sp-toggle:disabled, .sp-wrap > .sp-search:disabled{opacity: .55;}'
    ]);
    const block = html.slice(html.indexOf('id="supervisorEditModal"'), html.indexOf('id="generalAbsenceModal"'));
    assert.match(block, /id="supervisorEditFrontierSurah"/);
    assert.doesNotMatch(block, /id="frontierFixSurah"|id="quick_/);
    // أعلى نموذج الموضع: حشو النموذج + هامش space-y-3 على حقول الموضع بعد العنوان المخفي بالفئة (لا بالسمة hidden).
    const form = block.match(/<section id="supervisorEditForm" class="([^"]*)"/)?.[1].split(/\s+/) || [];
    const padTop = form.includes('p-4') ? 16 : form.includes('p-5') ? 20 : NaN;
    const fields = rules.filter(r => inModal(r.selector) && /#supervisorEditFrontierFields\s*$/.test(r.selector)).map(r => r.body).join(';');
    const margin = /^0(?:px)?(?:\s*!important)?$/.test(prop(fields, 'margin-top') || '') ? 0 : form.includes('space-y-3') ? 12 : 0;
    assert.ok(padTop + margin <= 16, `حشو أعلى نموذج الموضع ${padTop + margin} بكسل`);
    const h = setup(); h.open(); h.run('startSupervisorFrontierFix()');
    assert.equal(h.element('supervisorEditFormTitle').classList.contains('hidden'), true);
    assert.equal(h.element('supervisorEditFrontierFields').classList.contains('hidden'), false);
});

test('ت24 رسالة اتجاه الحفظ الجديدة حرفياً', () => {
    const h = setup(fixture({ first: recording('new', [66, 5], [66, 6]) }));
    assert.equal(h.build('edit', [66, 3], 'good').error,
        'آية النهاية يجب أن تكون بعد البداية في ترتيب الحفظ (البداية: التحريم 5)');
});

test('ت25 حقول التعديل الثلاثة لها قاعدة تركيز فعلية بإطار أخضر أسمك', () => {
    const block = html.slice(html.indexOf('id="supervisorEditModal"'), html.indexOf('id="generalAbsenceModal"'));
    for (const id of ['supervisorEditToSurah', 'supervisorEditToAyah', 'supervisorEditGrade'])
        assert.match(block, new RegExp(`id="${id}"[^>]*class="[^"]*supervisor-edit-field`));
    const css = html.match(/#supervisorEditEditFields \.supervisor-edit-field:focus\s*\{([^}]*)\}/)?.[1];
    assert.ok(css, 'قاعدة التركيز ضمن CSS الصفحة');
    assert.match(css, /border(?:-width)?\s*:\s*2px\s*;/);
    assert.match(css, /border-color\s*:\s*#(?:047857|059669|10b981)\s*;/i);
    assert.match(css, /outline\s*:\s*none\s*;/);
});

test('ت26 هامش سفلي فعلي في مساحة تمرير النافذة لكل حالات النموذج', () => {
    const block = html.slice(html.indexOf('id="supervisorEditModal"'), html.indexOf('id="generalAbsenceModal"'));
    assert.match(block, /class="[^"]*supervisor-edit-scroll[^"]*overflow-y-auto/);
    const css = html.match(/#supervisorEditModal \.supervisor-edit-scroll\s*\{([^}]*)\}/)?.[1];
    assert.ok(css, 'قاعدة هامش النافذة ضمن CSS الصفحة');
    assert.match(css, /padding-bottom\s*:\s*(?:32px|2rem)\s*;/);
    assert.match(block, /id="supervisorEditForm"/);
});

test('ت27 يظهر النموذج المفتوح كاملاً في مساحة التمرير فوراً', () => {
    const entries = { first: first(), middle: recording('near', [113, 1], [113, 5], 'good', 202),
        last: recording('review', [112, 1], [112, 4], 'good', 303) };
    for (const [action, id, top, height] of [
        ['edit', 'first', 380, 330], ['delete', 'middle', 570, 250],
        ['homeprep', null, 790, 230], ['frontier', null, 980, 300]
    ]) {
        const h = setup(fixture(entries));
        h.state.settings.features.near = true;
        h.state.settings.criteria.push({ id: 'homeprep', name: 'التحضير المنزلي', points: 10, enabled: true });
        h.open(); h.select(SUN);
        const scroll = h.element('supervisorEditScroll'), form = h.element('supervisorEditForm');
        h.ctx.document.querySelector = selector => selector === '#supervisorEditModal .supervisor-edit-scroll' ? scroll : null;
        scroll.scrollHeight = 1500; scroll.clientHeight = 600; scroll.scrollTop = 0;
        scroll.getBoundingClientRect = () => ({ top: 100, bottom: 700, height: 600 });
        form.getBoundingClientRect = () => ({ top: 100 + top - scroll.scrollTop,
            bottom: 100 + top + height - scroll.scrollTop, height });
        if (action === 'homeprep') h.run('startSupervisorEditHomeprep()');
        else if (action === 'frontier') h.run('startSupervisorFrontierFix()');
        else h.start(action, id);
        const visible = scroll.getBoundingClientRect(), opened = form.getBoundingClientRect();
        assert.ok(opened.top >= visible.top + 16, `${action}: أعلى النموذج ${opened.top}`);
        assert.ok(opened.bottom <= visible.bottom - 16, `${action}: أسفل النموذج ${opened.bottom}`);
    }
});
