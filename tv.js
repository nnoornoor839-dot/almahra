/* شاشة محلية للعرض فقط. */
'use strict';

function riyadhDate(now = new Date()) {
    const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Riyadh', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
    const part = key => parts.find(p => p.type === key).value;
    return `${part('year')}-${part('month')}-${part('day')}`;
}

function prayerPeriods(adhan, dateStr, prayer = {}) {
    const [year, month, day] = dateStr.split('-').map(Number);
    // المكتبة تقرأ أجزاء التاريخ المحلية؛ نعطيها يوم الرياض صراحةً، مهما كانت منطقة الجهاز.
    const times = new adhan.PrayerTimes(new adhan.Coordinates(20.14804, 40.27224), new Date(year, month - 1, day, 12), adhan.CalculationMethod.UmmAlQura());
    const newIsha = prayer.ishaIqamaMinutes != null && prayer.ishaPrayerMinutes != null;
    return [
        { name: 'المغرب', start: +times.maghrib, end: +times.maghrib + (prayer.maghribMinutes ?? 20) * 60000 },
        { name: 'العشاء', start: +times.isha + (newIsha ? prayer.ishaIqamaMinutes ?? 20 : 0) * 60000,
            end: +times.isha + (newIsha ? (prayer.ishaIqamaMinutes ?? 20) + prayer.ishaPrayerMinutes : prayer.ishaMinutes ?? 30) * 60000 }
    ];
}

function activePrayer(periods, now) {
    return periods.find(p => +now >= p.start && +now < p.end)?.name || null;
}

function boardPeriod(periods, now) {
    return +now < periods[0].start ? 'asr' : 'maghrib';
}

function makeSlides(snapshot, period) {
    if (!snapshot) return [];
    const stage = snapshot.stages?.find(s => s.period === period);
    if (!stage) return [];
    const slides = [];
    const board = stage.board || [], pages = Math.ceil(board.length / 20);
    for (let page = 1; page <= pages; page++) slides.push({ kind: 'board',
        title: '🏆 لوحة النقاط — ' + stage.name, page, pages, items: board.slice((page - 1) * 20, page * 20) });
    for (const [kind, title] of [['dayKnights', '⭐ فارس اليوم (مؤقت حتى الحسم)'], ['weekKnights', 'فرسان الحلقات للأسبوع الماضي']]) {
        // إعلان الفرسان معلّق لهذه الفترة: «ترقبوا» مكان شريحة الفرسان، بلا أي اسم، حتى تُكتب علامة «أُعلن».
        if (kind === 'weekKnights' && stage.revealPending) {
            slides.push({ kind: 'revealTeaser', title: 'ترقبوا فرسان الأسبوع', stageName: stage.revealPending.stageName, weekLabel: stage.revealPending.weekLabel });
            continue;
        }
        const items = (stage[kind] || []).filter(item => item.names?.length || kind === 'weekKnights' && item.status);
        if (items.length) slides.push({ kind, title, items });
    }
    const prep = stage.prepWeek || [], prepPages = Math.ceil(prep.length / 20);
    for (let page = 1; page <= prepPages; page++) slides.push({ kind: 'prepWeek',
        title: '🏠 أهل التحضير هذا الأسبوع', page, pages: prepPages, items: prep.slice((page - 1) * 20, page * 20) });
    if (stage.risingStars?.length) slides.push({ kind: 'risingStars', title: '🚀 النجم الصاعد', items: stage.risingStars.slice(0, 3) });
    return slides;
}

// مفاتيح إعلان الفرسان: «التالي» و«السابق»؛ لا شيء والتركيز في حقل.
function revealKeyAction(key, target) {
    if (target && (/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName || '') || target.isContentEditable)) return null;
    if (target && target.tagName === 'BUTTON' && (key === ' ' || key === 'Enter')) return null;
    if (key === ' ' || key === 'PageDown' || /^Arrow/.test(key || '')) return 'next';
    if (key === 'PageUp') return 'prev';
    return null;
}

function createTvState({ now = Date.now, schedule = setTimeout, unschedule = clearTimeout, changed = () => {}, post = () => {} } = {}) {
    let snapshot = null, current = null, timer = null, prayer = null, lastMessage = now();
    let slides = [], slide = 0, period = 'asr', date = null;
    const queue = [], seen = new Set();
    // إعلان الفرسان: المشهد الحالي ولحظة بدئه؛ المؤقتات (الافتتاح 30 ث، مدة الوقوف) هنا على الشاشة نفسها.
    let reveal = null, revealTimer = null;
    const plan = () => typeof TvRevealPlan !== 'undefined' ? TvRevealPlan : require('./tv-reveal.js');
    function stopReveal() {
        if (revealTimer !== null) unschedule(revealTimer);
        revealTimer = null; reveal = null;
    }
    function revealGo(index) {
        if (revealTimer !== null) unschedule(revealTimer);
        revealTimer = null;
        const scene = plan().sceneNames(reveal.payload)[index];
        // at: هوية المشهد ولحظة طلبه؛ from: أساس عدّ الوقوف ومؤقته، يُنقل إلى بدء الصورة الفعلي (revealShown) إن تأخر أول إطار.
        reveal = { ...reveal, index, scene, at: now() };
        reveal.from = reveal.at;
        if (scene === 'finale' && !reveal.done) {
            reveal.done = true;
            post({ type: 'revealDone', id: reveal.id, weekStart: reveal.payload.weekStart, period: reveal.payload.period });
        } else if (scene === 'finale') post({ type: 'revealFinale', id: reveal.id });   // ص2: الختام ثانيةً ⇒ المشرف يعود إلى «إنهاء الإعلان» بلا كتابة
        armReveal();
    }
    function armReveal() {
        if (revealTimer !== null) unschedule(revealTimer);
        revealTimer = null;
        const after = plan().autoAfter(reveal.payload, reveal.scene);
        if (after !== null) {
            const { id, at } = reveal;
            revealTimer = schedule(() => {
                // مؤقت قديم لا ينقل مشهداً بدأ بعده (إعادة الحلقة أو «التالي»).
                if (reveal?.id !== id || reveal.at !== at) return;
                revealTimer = null; revealGo(reveal.index + 1); changed();
            }, Math.max(0, after - (now() - reveal.from)));
        }
    }
    function revealNext() {
        if (!reveal) return;
        if (reveal.scene === 'finale') { stopReveal(); return; }   // الختام يبقى حتى ينهيه المشرف
        if (now() - reveal.from < plan().holdFrom(reveal.payload, reveal.scene)) return;   // أثناء الحركة يُتجاهل
        revealGo(reveal.index + 1);
    }
    function revealPrev() {
        if (!reveal || reveal.index === 0) return;
        if (reveal.scene === 'finale') post({ type: 'revealBack', id: reveal.id });
        revealGo(reveal.index - 1);
    }
    function revealReplay() { if (reveal && /^h\d+$/.test(reveal.scene)) revealGo(reveal.index); }
    function stopCurrent() {
        if (timer !== null) unschedule(timer);
        timer = null; current = null;
    }
    function next() {
        if (current || prayer || !snapshot || !queue.length) return;
        current = queue.shift();
        const id = current.id;
        timer = schedule(() => {
            // مؤقت قديم لا يغلق حدثاً تالياً بعد الإلغاء.
            if (current?.id !== id) return;
            stopCurrent(); next(); changed();
        }, 7000);
    }
    function clear() {
        snapshot = null; slides = []; slide = 0; queue.length = 0; stopCurrent(); stopReveal();
    }
    return {
        receive(message) {
            if (!message || !['snapshot', 'celebrate', 'cancel', 'clear', 'bye', 'revealStart', 'revealNext', 'revealPrev', 'revealReplay', 'revealEnd'].includes(message.type)) return;
            lastMessage = now();
            if (message.type === 'clear' || message.type === 'bye') clear();
            if (message.type === 'snapshot') {
                snapshot = message; slides = makeSlides(message, period); slide = slides.length ? slide % slides.length : 0;
            }
            if (message.type === 'celebrate' && message.id && !seen.has(message.id)) {
                seen.add(message.id);
                if (!prayer && !reveal && snapshot && message.period === period && queue.length < 3) { queue.push(message); next(); }
            }
            if (message.type === 'cancel') {
                seen.add(message.id);
                const index = queue.findIndex(e => e.id === message.id);
                if (index >= 0) queue.splice(index, 1);
                if (current?.id === message.id) { stopCurrent(); next(); }
            }
            // الصلاة أولاً؛ وإعلان فترة أخرى لا يبدأ هنا. البدء يوقف الاحتفال والدوران.
            if (message.type === 'revealStart' && !prayer && message.id && message.period === period && message.halaqas?.length) {
                queue.length = 0; stopCurrent(); stopReveal();
                reveal = { id: message.id, payload: message, done: false }; revealGo(0);
            }
            if (reveal && message.id === reveal.id) {
                if (message.type === 'revealNext') revealNext();
                if (message.type === 'revealPrev') revealPrev();
                if (message.type === 'revealReplay') revealReplay();
                if (message.type === 'revealEnd') stopReveal();
            }
            changed();
        },
        setPeriod(nextPeriod, nextDate) {
            if (nextPeriod === period && nextDate === date) return;
            period = nextPeriod; date = nextDate;
            queue.length = 0; stopCurrent(); stopReveal();
            slides = makeSlides(snapshot, period); slide = 0;
            changed();
        },
        setPrayer(name) {
            if (name === prayer) return;
            prayer = name;
            if (prayer) { queue.length = 0; stopCurrent(); stopReveal(); }
            changed();
        },
        checkConnection() { if (now() - lastMessage >= 90000) { clear(); changed(); } },
        advance() { if (!prayer && !current && !reveal && slides.length) { slide = (slide + 1) % slides.length; changed(); } },
        revealNext() { revealNext(); changed(); },
        revealPrev() { revealPrev(); changed(); },
        revealReplay() { revealReplay(); changed(); },
        // م1: المحرّك يبلّغ لحظة بدء صورة المشهد فعلاً (ساعة المشهد صفر)؛ إن تأخرت عن طلبه يُعدّ الوقوف ومؤقته منها، فلا يُقبل «التالي» قبل الوقوف المرئي.
        revealShown(at, startedAt) {
            if (!reveal || reveal.at !== at || !(startedAt > reveal.from)) return;
            reveal.from = startedAt; armReveal();
        },
        view() { return { snapshot, current, prayer, slides, slide, period, pending: queue.length,
            reveal: reveal && { id: reveal.id, payload: reveal.payload, scene: reveal.scene, index: reveal.index, at: reveal.at } }; }
    };
}

if (typeof module !== 'undefined') module.exports = { riyadhDate, prayerPeriods, activePrayer, boardPeriod, makeSlides, createTvState, revealKeyAction };

if (typeof document !== 'undefined') {
    // قرار المالك 6: أرقام لاتينية في شاشة البرنامج العام كلها.
    const ar = n => String(n).replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
    const el = id => document.getElementById(id);
    const node = (tag, className, text) => {
        const result = document.createElement(tag); result.className = className;
        if (text !== undefined) result.textContent = text;
        return result;
    };
    function icon(kind) {
        const ns = el('tvIcons').namespaceURI;
        const svg = document.createElementNS ? document.createElementNS(ns, 'svg') : node('span', 'icon');
        svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('aria-hidden', 'true');
        const use = document.createElementNS ? document.createElementNS(ns, 'use') : node('span', '');
        use.setAttribute('href', '#icon-' + kind); svg.append(use);
        return svg;
    }
    // لفّ المركّب فقط؛ textContent يبقى اسم اللقطة حرفياً، بلا اختصار جديد.
    function protectName(element) {
        if (!document.createTextNode) return;
        const name = element.textContent, parts = [];
        let from = 0;
        for (const match of name.matchAll(/عبد\s+\S+/g)) {
            parts.push(document.createTextNode(name.slice(from, match.index)), node('span', 'name-word', match[0]));
            from = match.index + match[0].length;
        }
        parts.push(document.createTextNode(name.slice(from))); element.replaceChildren(...parts);
    }
    function fitNames() {
        if (!document.createRange) return;
        const scale = el('tv').getBoundingClientRect().width / 1920;
        document.querySelectorAll('.leader .name').forEach(name => {
            name.classList.remove('fit'); name.style.removeProperty('--fit');
            const range = document.createRange(); range.selectNodeContents(name);
            const width = range.getBoundingClientRect().width / scale, room = name.clientWidth - 10;
            if (!room || width <= room) return;
            const size = Math.max(1, Math.floor(42 * room / width));
            name.style.setProperty('--fit', size + 'px'); name.classList.add('fit');
        });
    }
    function fitScreen() {
        if (typeof window === 'undefined') return;
        const scale = Math.min(window.innerWidth / 1920, window.innerHeight / 1080);
        el('tv').style.transform = `translate(${(window.innerWidth - 1920 * scale) / 2}px, ${(window.innerHeight - 1080 * scale) / 2}px) scale(${scale})`;
        fitNames();
    }
    function burst() {
        const box = el('confetti'); box.replaceChildren();
        if (typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        // الشريط العلوي وطرفا الشاشة فقط، مع استبعاد مستطيلي الاسم والنقاط حتى للاسم الطويل.
        if (document.createRange) {
            const scale = el('tv').getBoundingClientRect().width / 1920, origin = el('tv').getBoundingClientRect().left;
            const rects = ['celeName', 'celeAdded'].map(id => el(id).getBoundingClientRect());
            const left = Math.max(0, Math.min(160, (Math.min(...rects.map(r => r.left)) - origin) / scale - 24));
            const right = Math.min(1920, Math.max(1760, (Math.max(...rects.map(r => r.right)) - origin) / scale + 24));
            box.style.clipPath = `polygon(0 0,100% 0,100% 100%,${right}px 100%,${right}px 150px,${left}px 150px,${left}px 100%,0 100%)`;
        }
        const colors = ['#d9bb5f', '#f5f7f5', '#5fae7f'];
        for (let i = 0; i < 34; i++) {
            const piece = node('span', ''), top = i >= 24, k = i % 12;
            piece.style.left = (top ? 16 + (k * 23) % 68 : i < 12 ? 92 + (k * 3) % 7 : 1 + (k * 3) % 7) + '%';
            piece.style.background = colors[i % colors.length];
            if (piece.style.setProperty) {
                piece.style.setProperty('--dur', (top ? 1.6 + k % 3 * .3 : 2.4 + k % 4 * .25) + 's');
                piece.style.setProperty('--dy', (top ? 110 + k % 4 * 30 : 1120) + 'px');
                piece.style.setProperty('--dx', ((k % 2 ? 1 : -1) * 12) + 'px');
                piece.style.setProperty('--rot', (260 + k % 3 * 90) + 'deg');
                piece.style.setProperty('--delay', (k % 6 * .09) + 's');
            }
            box.append(piece);
        }
    }
    let renderedSnapshot = null, renderedPeriod = null, sections = [], celebrationId = null;
    function render() {
        const view = state.view();
        // إعلان الفرسان أو شريحة «ترقبوا» تأخذ الشاشة كلها (بلا زر)؛ الصلاة أولاً دائماً.
        const teaser = !view.prayer && !view.current && !view.reveal && view.slides[view.slide]?.kind === 'revealTeaser' ? view.slides[view.slide] : null;
        const revealing = !view.prayer && !!(view.reveal || teaser);
        const paused = !!view.prayer || !!view.current || revealing;
        el('content').hidden = paused;
        el('prayer').hidden = !view.prayer;
        el('celebration').hidden = !!view.prayer || !view.current || revealing;
        el('fullscreen').hidden = !!document.fullscreenElement || !!view.prayer || revealing;
        el('reveal').hidden = !revealing;
        el('reveal').setAttribute('data-scene', view.reveal ? view.reveal.scene : teaser ? 'waiting' : '');
        if (typeof TvReveal !== 'undefined') {
            if (view.reveal) { const at = view.reveal.at; TvReveal.scene(view.reveal.payload, view.reveal.scene, at, startedAt => state.revealShown(at, startedAt)); }
            else if (teaser) TvReveal.teaser(teaser);
            else TvReveal.hide();
        }
        if (view.prayer) el('prayerText').textContent = 'حان وقت صلاة ' + view.prayer;
        if (view.current) {
            const event = view.current;
            el('celeName').textContent = event.name;
            protectName(el('celeName'));
            el('celeAdded').textContent = '+ ' + ar(event.added) + ' نقطة';
            el('celeTotal').textContent = 'المجموع: ' + ar(event.total) + ' نقطة';
            const rank = event.rank > 0 && event.rank <= 10 ? event.rank : null;
            el('celeRank').textContent = rank == null ? '' : 'الترتيب: ' + ar(rank);
            el('celeRank').hidden = rank == null;
            el('celePrep').textContent = 'أحسنت تحضير وردك 🏠';
            el('celePrep').hidden = !event.prep;
        }
        if (view.current && !view.prayer && celebrationId !== view.current.id) burst();
        celebrationId = view.prayer ? null : view.current?.id || null;
        if (renderedSnapshot !== view.snapshot || renderedPeriod !== view.period) {
            renderedSnapshot = view.snapshot; renderedPeriod = view.period;
            el('slides').replaceChildren(); el('dots').replaceChildren(); sections = [];
            view.slides.forEach((slide, index) => {
                if (slide.kind === 'revealTeaser') {
                    // «ترقبوا» تُرسم في قسم الإعلان بملء الشاشة؛ هنا موضعها في ترتيب الدوران ونقاطه فقط.
                    const section = node('section', 'slide'); section.setAttribute('aria-label', slide.title);
                    el('slides').append(section); sections.push(section);
                    const dot = node('span', 'dot'); dot.setAttribute('aria-label', 'شريحة ' + (index + 1)); el('dots').append(dot);
                    return;
                }
                const section = node('section', 'slide'), heading = node('div', 'slide-title'), badge = node('span', 'slide-icon');
                badge.append(icon(slide.kind === 'board' ? 'leaders' : slide.kind === 'prepWeek' ? 'weekKnights' : slide.kind)); heading.append(badge, node('h2', '', slide.kind === 'weekKnights' ? slide.title : slide.title.replace(/^\S+\s/u, ''))); section.append(heading);
                const body = node('div', slide.kind === 'board' ? 'board' : 'cards');
                if (slide.kind === 'board') {
                    section.append(node('p', 'board-page', 'صفحة ' + slide.page + ' من ' + slide.pages));
                    // عشرة صفوف في الأيمن أولاً، ثم عشرة في الأيسر، حتى في الصفحة الأخيرة.
                    for (let c = 0; c < 2; c++) {
                        const column = node('div', 'board-column'), header = node('div', 'board-header');
                        header.append(node('span', ''), node('span', '', 'الاسم'), node('span', '', 'نقاط الموسم'), node('span', '', 'هذا الأسبوع'));
                        column.append(header);
                        for (let r = 0; r < 10; r++) {
                            const item = slide.items[c * 10 + r];
                            const row = node('div', 'leader' + (item?.rank > 0 && item.rank <= 3 ? ' top' + item.rank : ''));
                            if (item) {
                                const rank = item.rank > 0 && item.rank <= 10 ? ar(item.rank) : '';
                                const week = node('b', 'week', '+' + ar(item.week)); week.setAttribute('dir', 'ltr');
                                row.append(node('b', 'rank', rank), node('span', 'name', item.name), node('b', 'points', ar(item.points)), week);
                                protectName(row.children[1]);
                            }
                            column.append(row);
                        }
                        body.append(column);
                    }
                } else if (slide.kind === 'prepWeek') {
                    section.append(node('p', 'board-page', 'صفحة ' + slide.page + ' من ' + slide.pages));
                    body.className = 'board prep-week';
                    for (let c = 0; c < 2; c++) {
                        const column = node('div', 'prep-column');
                        for (let r = 0; r < 10; r++) {
                            const row = node('div', 'leader'), item = slide.items[c * 10 + r];
                            if (item) {
                                const label = node('span', 'name', item.name); protectName(label);
                                row.append(label, node('b', 'points', ar(item.points)));
                            }
                            column.append(row);
                        }
                        body.append(column);
                    }
                } else slide.items.forEach(item => {
                    const card = node('div', 'card' + (slide.kind === 'dayKnights' ? ' day-knight' : '')), cardBody = node('div', 'card-body');
                    if (slide.kind === 'risingStars') { if (item.stage) card.append(node('p', 'stage', item.stage)); cardBody.append(node('h3', 'kname', item.name)); }
                    else {
                        card.append(node('p', 'stage', item.stage));
                        if (item.names.length > 1 && item.names.some((_, i) => Number.isFinite(item.points?.[i]))) card.classList.add('tie');
                        item.names.forEach((name, i) => {
                            cardBody.append(node('h3', 'kname', typeof name === 'string' ? name : name.name));
                            if (Number.isFinite(item.points?.[i])) cardBody.append(node('p', 'kpoints', ar(item.points[i]) + ' نقطة'));
                        });
                        if (item.status) cardBody.append(node('p', 'muted', item.status));
                    }
                    Array.from(cardBody.children).filter(child => child.className === 'kname').forEach(protectName);
                    card.append(cardBody);
                    body.append(card);
                });
                section.append(body); el('slides').append(section); sections.push(section);
                const dot = node('span', 'dot'); dot.setAttribute('aria-label', 'شريحة ' + (index + 1)); el('dots').append(dot);
            });
        }
        el('neutral').hidden = view.slides.length > 0;
        el('tvWait').hidden = !waitElapsed || view.snapshot !== null;
        sections.forEach((section, index) => {
            section.classList.toggle('active', index === view.slide);
            section.setAttribute('aria-hidden', String(index !== view.slide));
            el('dots').children[index].classList.toggle('on', index === view.slide);
        });
        const boardDate = view.snapshot?.boardDate;
        el('resultsDate').textContent = boardDate && view.slides.length && boardDate !== riyadhDate()
            ? 'نتائج يوم ' + new Intl.DateTimeFormat('ar-SA', { timeZone: 'Asia/Riyadh', weekday: 'long' }).format(new Date(boardDate + 'T12:00:00+03:00')) + ' ' + ar(boardDate.slice(8) + '-' + boardDate.slice(5, 7)) : '';
        el('resultsDate').hidden = !el('resultsDate').textContent;
        el('tv').classList.toggle('has-date', !!el('resultsDate').textContent);
        fitNames();
    }
    let waitElapsed = false;
    const state = createTvState({ changed: render, post: message => channel?.postMessage(message) });
    setTimeout(() => { waitElapsed = true; render(); }, 35000);
    let prayerKey = '', periods = [], latestPrayer = {}, prayerTimers = [];
    function checkPrayer(firedBoundary) {
        const now = new Date(), prayer = latestPrayer;
        const key = riyadhDate(now) + ':' + (prayer.maghribMinutes ?? 20) + ':' + (prayer.ishaMinutes ?? 30)
            + ':' + (prayer.ishaIqamaMinutes ?? 'legacy') + ':' + (prayer.ishaPrayerMinutes ?? 'legacy');
        if (key !== prayerKey) {
            prayerTimers.forEach(clearTimeout); prayerTimers = [];
            periods = prayerPeriods(adhan, riyadhDate(now), prayer); prayerKey = key;
            for (const boundary of [periods[1].start, periods[1].end]) {
                if (boundary > +now) prayerTimers.push(setTimeout(() => checkPrayer(boundary), boundary - +now + 250));
            }
        }
        if (typeof firedBoundary === 'number' && firedBoundary > +now)
            prayerTimers.push(setTimeout(() => checkPrayer(firedBoundary), firedBoundary - +now + 250));
        state.setPeriod(boardPeriod(periods, now), riyadhDate(now));
        const wasPrayer = state.view().prayer;
        state.setPrayer(activePrayer(periods, now));
        // بدء وقت الصلاة أو انتهاؤه يُبلَّغ للمشرف فوراً (سطر «الشاشة في وقت الصلاة» في لوحة الإعلان).
        if (state.view().prayer !== wasPrayer) hello();
        el('clock').textContent = new Intl.DateTimeFormat('ar-SA-u-nu-latn', { timeZone: 'Asia/Riyadh', hour: 'numeric', minute: '2-digit' }).format(now);
        render();
    }
    const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('almahra-tv') : null;
    if (channel) channel.onmessage = ({ data }) => {
        // افحص الصلاة قبل استقبال الاحتفال حتى لو كان المتصفح قد أخّر المؤقت.
        checkPrayer();
        if (data?.type === 'snapshot') latestPrayer = data.prayer || {};
        state.receive(data); checkPrayer();
    };
    // المصافحة تحمل فترة الشاشة وحال الإعلان، فيعرف المشرف أي إعلان يعرض زره.
    const hello = () => channel?.postMessage({ type: 'hello', period: state.view().period, reveal: !!state.view().reveal, prayer: !!state.view().prayer });
    // قلم العروض يرسل مفاتيحه إلى النافذة التي عليها التركيز؛ هنا مستمع نافذة الشاشة.
    document.addEventListener('keydown', event => {
        if (!state.view().reveal) return;
        const action = revealKeyAction(event.key, event.target);
        if (action) event.preventDefault();
        if (action === 'next') state.revealNext();
        if (action === 'prev') state.revealPrev();
    });
    document.addEventListener('mousedown', event => {
        const reveal = state.view().reveal;
        if (event.button === 0 && reveal && reveal.scene !== 'finale') state.revealNext();
    });
    document.addEventListener('contextmenu', event => {
        if (!state.view().reveal) return;
        event.preventDefault(); state.revealPrev();
    });
    el('fullscreen').onclick = async () => { try { await document.documentElement.requestFullscreen(); } catch (_) { /* يمكن إعادة المحاولة بالزر. */ } };
    document.addEventListener('fullscreenchange', render);
    document.addEventListener('visibilitychange', () => { checkPrayer(); state.checkConnection(); hello(); });
    let idleTimer;
    function wake() {
        el('tv').classList.toggle('idle', false); clearTimeout(idleTimer);
        idleTimer = setTimeout(() => el('tv').classList.toggle('idle', true), 3000);
    }
    document.addEventListener('mousemove', wake); wake();
    if (typeof window !== 'undefined') window.addEventListener('resize', fitScreen);
    document.fonts?.ready.then(fitNames);
    fitScreen();
    checkPrayer(); hello();
    setInterval(checkPrayer, 20000);
    setInterval(() => state.checkConnection(), 1000);
    setInterval(() => state.advance(), 15000);
    // المصافحة الدورية تعيد الربط إذا أُعيد تحميل نافذة المشرف.
    setInterval(hello, 30000);
}
