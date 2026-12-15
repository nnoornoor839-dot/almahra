'use strict';
const { before, after, test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { initializeTestEnvironment, assertSucceeds } = require('@firebase/rules-unit-testing');
const { doc, setDoc, updateDoc, getDoc, deleteField } = require('firebase/firestore');
const { harness, student, copy, html, QuranMeasure, generalEntryPoints } = require('../helpers/quick-entry-harness.cjs');

const projectId = 'demo-almahra-rules';
const date = '2026-11-01';
let env;
before(async () => {
    assert.equal(process.env.FIRESTORE_EMULATOR_HOST, '127.0.0.1:8080');
    env = await initializeTestEnvironment({ projectId, firestore: { host: '127.0.0.1', port: 8080,
        rules: readFileSync(resolve(__dirname, '../../firestore.rules'), 'utf8') } });
    await env.clearFirestore();
    await env.withSecurityRulesDisabled(async context => {
        await setDoc(doc(context.firestore(), 'users/admin'), { role: 'admin', name: 'مشرف وهمي' });
    });
});
after(async () => { if (env) await env.cleanup(); });

function recording(to, at) {
    const spec = { from: [114, 1], to }, measured = QuranMeasure.measure({ spec });
    const score = generalEntryPoints({ lines: measured.lines, kind: 'new', gradeId: 'good', settings: {
        grades: [{ id: 'good', percent: 100 }, { id: 'repeat', percent: 0 }], kindMult: { newMemorization: 3 }
    } });
    return copy({ kind: 'new', spec, iv: measured.intervals.flat(), grade: 'good', mult: score.mult, points: score.points,
        rep: 1, at, by: 'teacher-1', halaqaId: 'h1', stageId: 'stage1', heardBy: 't1' });
}
function patchFor(s, action, to = null, grade = null) {
    const h = harness(s);
    h.run(html.match(/const dayPoints = .*;/)[0]);
    h.install('supervisorEditHomeprepValue', 'supervisorEditHomeprepMissingMessage', 'supervisorEditBuildPatch');
    h.ctx.args = { date, action, to, grade };
    const built = copy(h.run('supervisorEditBuildPatch(students[0], args.date, "one", args.action, args.to, args.grade)'));
    assert.equal(built.error, undefined);
    return { built, h };
}
function noUndefined(value) {
    assert.notEqual(value, undefined);
    if (value && typeof value === 'object') for (const child of Object.values(value)) noUndefined(child);
}
function firestoreFields(fields) {
    return Object.fromEntries(Object.entries(fields).map(([key, value]) => [key,
        value && value.__almahraDelete === true ? deleteField() : value]));
}

test('ت13 محاكي Firestore: المشرف يحذف ويعدل والسجل في الرقعة نفسها بلا undefined والمعلم لا يرى الزر', async () => {
    const path = id => `programs/general/seasons/s1/students/${id}`;
    const makeStudent = (id, entry) => student({}, { id, sid: `synthetic-${id}`, name: 'طالب وهمي',
        lastSurah: 114, lastAyah: 1, history: { [date]: { attended: true, criteria: { early: 5 },
            criteriaPoints: 5, note: 'وهمي', hijri: 'وهمي', entries: { one: entry } } } });
    const deleteStudent = makeStudent(1, recording([114, 6], 101));
    const editStudent = makeStudent(2, recording([114, 6], 102));
    await env.withSecurityRulesDisabled(async context => {
        await setDoc(doc(context.firestore(), path(1)), copy(deleteStudent));
        await setDoc(doc(context.firestore(), path(2)), copy(editStudent));
    });
    const admin = env.authenticatedContext('admin').firestore();
    for (const [s, action, to, grade] of [[deleteStudent, 'delete', null, null], [editStudent, 'edit', [114, 5], 'repeat']]) {
        const { built, h } = patchFor(s, action, to, grade);
        noUndefined(built.fields);
        h.ctx.generalCardTodayState = () => ({ hasEntries: false, cardState: 'ready', label: 'جاهز' });
        h.ctx.document.body = { classList: { contains: name => name === 'teacher-mode' } };
        h.install('generalStudentsCardHtml');
        assert.doesNotMatch(h.run('generalStudentsCardHtml(students[0])'), /التسجيلات/);
        const ref = doc(admin, path(s.id));
        await assertSucceeds(updateDoc(ref, firestoreFields(built.fields)));
        const saved = (await assertSucceeds(getDoc(ref))).data();
        assert.equal(Object.keys(saved.correctionLog).length, 1);
        const log = Object.values(saved.correctionLog)[0];
        assert.equal(log.action, action); assert.deepEqual(log.before, copy(s.history[date].entries.one));
        assert.equal(saved.history[date].attended, true);
        if (action === 'delete') {
            assert.equal(saved.history[date].entries.one, undefined); assert.equal(log.after, null);
        } else {
            assert.deepEqual(saved.history[date].entries.one.spec.to, to);
            assert.equal(saved.history[date].entries.one.at, 102);
            assert.equal(log.after.editedBy, 'fake-admin');
        }
    }
    const prepEntry = recording([108, 1], 201);
    const reviewSpec = { from: [100, 1], to: [95, 1] }, reviewMeasure = QuranMeasure.measure({ spec: reviewSpec });
    const review = { ...recording([114, 6], 202), kind: 'review', spec: reviewSpec, iv: reviewMeasure.intervals.flat(), points: reviewMeasure.lines };
    const prepStudent = makeStudent(3, prepEntry);
    prepStudent.history[date].entries.review = review;
    prepStudent.history[date].criteria = { violation: -5 };
    prepStudent.history[date].criteriaPoints = -5;
    const prepHarness = harness(prepStudent);
    prepHarness.state.calendar = { termStart: '2026-10-01', termEnd: '2026-12-31', calendar: [], frozenWeeks: {}, revealedWeeks: {}, weekKnightsLog: {} };
    prepHarness.state.settings.stages = [{ id: 'stage1', name: 'متوسط' }];
    prepHarness.state.settings.criteria.push({ id: 'homeprep', name: 'التحضير المنزلي', points: 10, enabled: true, optIn: true });
    prepHarness.run("todayStr = '2026-11-03'");
    prepHarness.run(html.match(/const dayPoints = .*;/)[0]);
    prepHarness.install('supervisorEditWeekLocked', 'getSupervisorEditDays', 'supervisorEditHomeprepValue', 'supervisorEditHomeprepMissingMessage',
        'supervisorEditHomeprepCriterion', 'supervisorEditBuildHomeprepPatch');
    prepHarness.ctx.document.body = { classList: { contains: () => false } };
    const prep = copy(prepHarness.run(`supervisorEditBuildHomeprepPatch(students[0], '${date}', true)`));
    assert.equal(prep.error, undefined); noUndefined(prep.fields);
    await env.withSecurityRulesDisabled(async context => setDoc(doc(context.firestore(), path(3)), copy(prepStudent)));
    const prepRef = doc(admin, path(3));
    await assertSucceeds(updateDoc(prepRef, firestoreFields(prep.fields)));
    const prepSaved = (await assertSucceeds(getDoc(prepRef))).data();
    assert.deepEqual(prepSaved.history[date].criteria, { violation: -5, homeprep: 10 });
    assert.equal(prepSaved.history[date].criteriaPoints, 5);
    assert.equal(Object.values(prepSaved.correctionLog)[0].action, 'homeprep');

    const frontierStudent = makeStudent(4, recording([114, 6], 301));
    const frontierHarness = harness(frontierStudent);
    const frontier = copy(frontierHarness.run('buildGeneralFrontierFixPatch(students[0], false, 113, 3)'));
    assert.equal(frontier.error, undefined); noUndefined(frontier.fields);
    await env.withSecurityRulesDisabled(async context => setDoc(doc(context.firestore(), path(4)), copy(frontierStudent)));
    const frontierRef = doc(admin, path(4));
    await assertSucceeds(updateDoc(frontierRef, firestoreFields(frontier.fields)));
    const frontierSaved = (await assertSucceeds(getDoc(frontierRef))).data();
    assert.deepEqual(frontierSaved.frontierFix.prev, { surah: 114, ayah: 6 });
    assert.equal(frontierSaved.frontierFix.surah, 113);
    assert.equal(frontierSaved.frontierFix.ayah, 3);
    assert.deepEqual(frontierSaved.history, copy(frontierStudent.history));
});
