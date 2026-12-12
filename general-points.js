// حساب نقاط التسميع في البرنامج العام من مقدار الأسطر الذي يعيده QuranMeasure.
(function (root) {
    'use strict';
    function generalEntryPoints({ lines, kind, gradeId, settings }) {
        if (!Number.isFinite(lines) || lines < 0) throw new Error('مقدار الأسطر غير صالح');
        const key = kind === 'new' ? 'newMemorization' : kind === 'review' ? 'review' : kind === 'near' ? 'near' : null;
        if (!key) throw new Error('نوع التسميع غير معروف');
        const mult = settings?.kindMult?.[key];
        if (!Number.isFinite(mult) || mult < 0) throw new Error('معامل التسميع غير صالح');
        const grade = settings?.grades?.find(g => g.id === gradeId);
        if (!grade) throw new Error('التقدير غير معروف');
        const gradePercent = grade.percent;
        if (!Number.isInteger(gradePercent) || gradePercent < 0 || gradePercent > 100) throw new Error('نسبة التقدير غير صالحة');
        const raw = lines * mult * (gradePercent / 100);
        if (!Number.isFinite(raw)) throw new Error('النقاط المحسوبة غير صالحة');
        // بقايا جمع كسور الأسطر (14.999999999999996 للصفحة 3) تُزال قبل التقريب إلى عُشر، فتصير 33.75 ← 33.8 كالصفحة 4
        return { points: Math.max(0, Math.round(Math.round(raw * 1e6) / 1e6 * 10) / 10), mult, gradePercent };
    }
    if (typeof module !== 'undefined' && module.exports) module.exports = { generalEntryPoints };
    root.generalEntryPoints = generalEntryPoints;
})(typeof window !== 'undefined' ? window : globalThis);
