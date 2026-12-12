'use strict';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const N = require('./helpers/near-harness.cjs');

let browser;
before(async () => { browser = await N.launch(); });
after(async () => { await browser?.close(); });

test('إصلاح 2: حفظ إعدادات العام من المشرف يبقي kindMult.near = 1', async () => {
    const h = await N.H.openPage(browser, { user: N.H.ADMIN_USER, seed: { settingsExtra: N.settingsExtra(true) }, width: 1280 });
    try {
        await h.page.waitForFunction(() => window.almahraPrograms?.getCurrentProgram()?.type === 'general');
        await h.page.evaluate(() => { goHome('page-settings'); openSettingsSection('setPanelProgram'); });
        assert.equal(await h.page.locator('#psMultNew').count(), 1);
        await h.page.evaluate(async () => { await saveProgramSettings(); });
        const saved = await h.doc('programs/general');
        assert.equal(saved.settings.kindMult.near, 1, JSON.stringify(saved.settings.kindMult));
        assert.deepEqual(h.errors, [], 'لا أخطاء صفحة عند الحفظ');
    } finally { await h.close(); }
});
