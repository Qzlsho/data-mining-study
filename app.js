import { chapters, concepts } from './content.js';

const storageKey = 'data-mining-midterm.study.v1';
const number = new Intl.NumberFormat('fa-IR');
const fa = (value) => number.format(value);
const byId = (id) => document.getElementById(id);
const chapterById = new Map(chapters.map((chapter) => [chapter.id, chapter]));
const conceptById = new Map(concepts.map((concept) => [concept.id, concept]));
const questions = concepts.flatMap((concept) => concept.questions.map(
  ([prompt, options, correct, detail], i) => ({ id: concept.id + '-' + i, concept, prompt, options, correct, detail })
));
const cards = concepts.flatMap((concept) => concept.cards.map(
  ([prompt, answer], i) => ({ id: concept.id + '-' + i, concept, prompt, answer })
));
const questionById = new Map(questions.map((question) => [question.id, question]));
const navigation = [
  ['home', 'میز مطالعه', '⌂'],
  ['notes', 'جزوه و خلاصه‌ها', '▤'],
  ['cards', 'فلش‌کارت‌ها', '▱'],
  ['quiz', 'آزمون مفهومی', '✓'],
  ['weak', 'نقاط ضعف', '◎']
];
const chapterIcons = { layers: '◩', chart: '▥', filter: '▽', tree: '⎇' };
let route;
let query = '';
let flash = { position: 0, shown: false, filter: 'all' };
let storageAvailable = true;
const study = readStudy();

function readStudy() {
  const clean = { answers: {}, cards: {}, run: null };
  try {
    const saved = localStorage.getItem(storageKey);
    if (!saved) return clean;
    const value = JSON.parse(saved);
    for (const question of questions) {
      const index = value?.answers?.[question.id];
      if (Number.isInteger(index) && index >= 0 && index < question.options.length) clean.answers[question.id] = index;
    }
    for (const card of cards) {
      const mark = value?.cards?.[card.id];
      if (mark === 'known' || mark === 'review') clean.cards[card.id] = mark;
    }
    const run = value?.run;
    if (run && Array.isArray(run.ids) && run.ids.length && new Set(run.ids).size === run.ids.length
        && run.ids.every((id) => questionById.has(id)) && Array.isArray(run.answers)
        && run.answers.length === run.ids.length && Number.isInteger(run.index)
        && run.index >= 0 && run.index < run.ids.length
        && run.answers.every((index, i) => index === null || (Number.isInteger(index)
          && index >= 0 && index < questionById.get(run.ids[i]).options.length))) {
      clean.run = run;
    }
  } catch (error) {
    if (!(error instanceof SyntaxError)) storageAvailable = false;
  }
  return clean;
}

function persist() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(study));
  } catch {
    storageAvailable = false;
  }
}

function escape(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
}
function symbol(mark) {
  return '<span class="symbol" aria-hidden="true">' + mark + '</span>';
}
function badge(chapter) {
  return '<span class="badge-icon">' + symbol(chapterIcons[chapter.symbol]) + '</span>';
}
function button(label, event, css = 'btn-primary', extra = '') {
  return '<button type="button" class="btn ' + css + '" data-action="' + event + '" ' + extra + '>' + label + '</button>';
}
function link(label, to, css = 'btn-secondary') {
  return '<a class="btn ' + css + '" href="#' + to + '">' + label + '</a>';
}
function meter(value, max, label) {
  return '<progress class="meter" aria-label="' + label + '" value="' + value + '" max="' + max + '"></progress>';
}
function page(title, detail) {
  return '<header class="page-head"><h1>' + title + '</h1><p>' + detail + '</p></header>';
}
function panelEmpty(title, detail, action = '') {
  return '<div class="panel empty"><h2>' + title + '</h2><p>' + detail + '</p>'
    + (action ? '<div class="actions">' + action + '</div>' : '') + '</div>';
}
function notePath(concept) {
  return 'notes/' + concept.chapter + '/' + concept.id;
}
function topicOption(id, label, defaultValue) {
  return '<option value="' + id + '"' + (id === defaultValue ? ' selected' : '') + '>' + label + '</option>';
}
function chapterOptions(selected) {
  return chapters.map((chapter) => topicOption(chapter.id, chapter.title, selected)).join('');
}
function answered(question) {
  return Object.hasOwn(study.answers, question.id);
}
function wrong(question) {
  return answered(question) && study.answers[question.id] !== question.correct;
}
function getRoute() {
  const [view, scope, concept] = location.hash.slice(1).split('/');
  return {
    view: navigation.some(([id]) => id === view) ? view : 'home',
    scope: scope || '',
    concept: chapterById.has(scope) && conceptById.get(concept)?.chapter === scope ? concept : ''
  };
}

function updateChrome() {
  const title = navigation.find(([id]) => id === route.view)[1];
  byId('view-title').textContent = title;
  document.title = title + ' · داده‌کاوی';
  document.querySelectorAll('#navigation a').forEach((anchor) => {
    if (anchor.hash === '#' + route.view) anchor.setAttribute('aria-current', 'page');
    else anchor.removeAttribute('aria-current');
  });
  document.querySelectorAll('#chapter-nav a').forEach((anchor) => {
    if (route.view === 'notes' && anchor.hash === '#notes/' + route.scope) anchor.setAttribute('aria-current', 'location');
    else anchor.removeAttribute('aria-current');
  });
  const n = Object.keys(study.answers).length;
  byId('sidebar-progress').innerHTML = '<div class="side-progress-label"><strong>پوشش بانک سؤال</strong><span>'
    + fa(n) + ' از ' + fa(questions.length) + '</span></div>'
    + meter(n, questions.length, 'تعداد سؤال‌های متمایز پاسخ‌داده‌شده')
    + '<p class="side-progress-note">پیشرفت در این مرورگر ذخیره می‌شود.</p>';
}

function home() {
  const modes = [
    ['cards', 'فلش‌کارت‌ها', 'اول جواب را به یاد بیاور، بعد کارت را برگردان.', '▱'],
    ['quiz', 'آزمون مفهومی', 'با سؤال‌های موقعیتی و توضیح فوری تمرین کن.', '✓'],
    ['weak', 'مرور نقاط ضعف', 'مفهوم‌های دارای پاسخ اشتباه را دوباره تمرین کن.', '◎']
  ];
  return '<section class="hero"><canvas width="460" height="304" class="hero-plot" id="hero-plot" aria-hidden="true"></canvas>'
    + '<div class="hero-inner"><div class="hero-kicker">آمادگی امتحان میان‌ترم</div>'
    + '<h1>مرور مفهومی داده‌کاوی</h1><p>چهار مبحث داده‌کاوی را مرور کن، دانسته‌هایت را بسنج و ببین کدام مفهوم‌ها به تمرین بیشتری نیاز دارند.</p>'
    + '<div class="actions">' + link('مرور جزوه‌ها', 'notes', 'btn-primary') + link('رفتن به آزمون', 'quiz') + '</div></div></section>'
    + '<section class="dashboard-section"><div class="section-head"><h2>تمرین و سنجش</h2></div><div class="mode-grid">'
    + modes.map(([id, title, detail, mark]) => '<a href="#' + id + '" class="mode-card tone-' + id
      + '"><span class="badge-icon">' + symbol(mark) + '</span><div><h3>' + title + '</h3><p>' + detail + '</p></div></a>').join('')
    + '</div></section><section class="dashboard-section"><div class="section-head"><h2>چهار مبحث داده‌کاوی</h2>'
    + '<span>' + fa(concepts.length) + ' مفهوم · ' + fa(questions.length) + ' سؤال</span></div><div class="chapter-grid">'
    + chapters.map((chapter) => {
      const items = questions.filter((question) => question.concept.chapter === chapter.id);
      const n = items.filter(answered).length;
      return '<a href="#notes/' + chapter.id + '" class="chapter-card tone-' + chapter.id + '">' + badge(chapter)
        + '<div><h3>' + chapter.title + '</h3><p>' + chapter.caption + '</p></div>'
        + meter(n, items.length, 'پوشش سؤال‌های ' + chapter.title)
        + '<small>' + fa(n) + ' از ' + fa(items.length) + ' سؤال پاسخ داده شده</small></a>';
    }).join('') + '</div></section>';
}

function drawHero() {
  const canvas = byId('hero-plot');
  const g = canvas.getContext('2d');
  if (!g) return;
  const w = canvas.width;
  const h = canvas.height;
  g.strokeStyle = '#bda2ff24';
  g.lineWidth = 1;
  for (let x = 20; x < w; x += 31) {
    g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke();
  }
  for (let y = 16; y < h; y += 31) {
    g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke();
  }
  g.strokeStyle = '#c9b2f957';
  g.beginPath();
  g.moveTo(38, 38); g.lineTo(38, 259); g.lineTo(407, 259); g.stroke();
  const clusters = [
    [113, 207, 63, 31, '#91e5cb', [[-41,9],[-30,-12],[-20,17],[-12,-5],[-5,7],[8,-13],[17,5],[32,-14],[40,-2],[27,14]]],
    [197, 102, 55, 33, '#c2a8ff', [[-37,-5],[-24,4],[-14,-21],[-12,14],[1,1],[9,-11],[13,18],[24,4],[32,-13]]],
    [320, 164, 64, 34, '#eab5d7', [[-36,10],[-30,-10],[-18,4],[-9,-17],[-3,18],[6,-4],[17,12],[23,-16],[34,2],[43,-8]]]
  ];
  for (const [x, y, rx, ry, color, points] of clusters) {
    g.beginPath(); g.ellipse(x, y, rx, ry, -.26, 0, 2 * Math.PI);
    g.strokeStyle = color + '85'; g.fillStyle = color + '0b';
    g.setLineDash([4, 5]); g.fill(); g.stroke(); g.setLineDash([]);
    for (const [dx, dy] of points) {
      g.beginPath(); g.arc(x + dx, y + dy, 3.2, 0, 2 * Math.PI);
      g.fillStyle = color; g.fill();
    }
  }
}

function notePage() {
  const selected = chapterById.get(route.scope);
  const filters = [['', 'همهٔ مبحث‌ها'], ...chapters.map(({ id, title }) => [id, title])];
  return page('جزوه و خلاصه‌ها', 'مفهوم‌ها را مرور کن و قبل از رفتن به سراغ فلش‌کارت، پرسش یادآوری هر مبحث را جواب بده.')
    + '<div class="filter-row"><label class="field grow" for="query">جست‌وجو در مباحث<input id="query" type="search" placeholder="مثلاً آنتروپی یا جاکارد" value="' + escape(query) + '" autocomplete="off"></label></div>'
    + '<nav class="pills" aria-label="انتخاب جزوه">' + filters.map(([id, label]) => '<a class="pill" href="#notes'
      + (id ? '/' + id : '') + '"' + ((selected?.id || '') === id ? ' aria-current="location"' : '') + '>' + label + '</a>').join('')
    + '</nav><div id="notes-list">' + noteList() + '</div>';
}
function normalize(text) {
  return text.toLowerCase().replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/[\u064b-\u065f]/g, '').replace(/[\s\u200c\u200d-]+/g, '');
}
function noteList() {
  const search = normalize(query.trim());
  const selected = chapterById.get(route.scope);
  const matches = [];
  for (const chapter of (selected ? [selected] : chapters)) {
    const items = concepts.filter((concept) => concept.chapter === chapter.id
      && normalize([chapter.title, concept.title, ...concept.summary, concept.cue].join(' ')).includes(search));
    if (!items.length) continue;
    matches.push('<section class="notes-chapter"><div class="section-head"><h2 class="tone-' + chapter.id + '">' + badge(chapter)
      + chapter.title + '</h2>' + '</div><div class="concept-list">'
      + items.map((concept) => {
        const open = concept.id === route.concept || Boolean(search) || (selected && concept === items[0] && !route.concept);
        return '<details class="concept" id="concept-' + concept.id + '"' + (open ? ' open' : '') + '><summary>'
          + concept.title + '</summary><div class="concept-body">' + concept.summary.map((paragraph) => '<p>' + paragraph + '</p>').join('')
          + '<div class="recall"><strong>از خودت بپرس</strong><p>' + concept.cue + '</p></div><div class="concept-meta">'
          + '<a class="source-link" href="#cards/' + chapter.id + '/' + concept.id
          + '">فلش‌کارت همین مفهوم</a><a class="source-link" href="#quiz/topic/' + concept.id + '">آزمون همین مفهوم</a></div></div></details>';
      }).join('') + '</div></section>');
  }
  return matches.length ? matches.join('') : panelEmpty('مفهومی پیدا نشد', 'عبارت کوتاه‌تر یا نام یک معیار را جست‌وجو کن.');
}

function deck() {
  return cards.filter((card) => (!chapterById.has(route.scope) || card.concept.chapter === route.scope)
    && (!route.concept || card.concept.id === route.concept));
}
function filteredDeck() {
  return flash.filter === 'review' ? deck().filter((card) => study.cards[card.id] === 'review') : deck();
}
const gradeText = { known: 'بلدم', review: 'تمرین بیشتر' };
function cardsPage() {
  const all = deck();
  const items = filteredDeck();
  const current = items[flash.position];
  const mark = current && study.cards[current.id];
  const reviewed = all.filter((card) => study.cards[card.id] === 'review').length;
  const known = all.filter((card) => study.cards[card.id] === 'known').length;
  const aside = '<aside class="panel study-aside"><h2>انتخاب دسته</h2>'
    + '<label class="field">جزوه<select id="card-chapter">' + topicOption('', 'همهٔ مبحث‌ها', route.scope) + chapterOptions(route.scope) + '</select></label>'
    + (route.concept ? '<p>مفهوم انتخاب‌شده: ' + conceptById.get(route.concept).title + '</p><p><a class="source-link" href="#cards/'
      + route.scope + '">همهٔ کارت‌های این جزوه</a></p>' : '')
    + '<label class="field">نمایش کارت‌ها<select id="card-filter">' + topicOption('all', 'همهٔ کارت‌ها', flash.filter)
    + topicOption('review', 'برای تمرین بیشتر', flash.filter) + '</select></label>'
    + '<div class="deck-stats"><div><span>بلدم</span><strong>' + fa(known) + '</strong></div><div><span>تمرین بیشتر</span><strong>' + fa(reviewed) + '</strong></div></div></aside>';
  const content = current
    ? '<div class="panel flash-panel"><div class="session-top"><span class="context">' + current.concept.title
      + '</span><span>کارت ' + fa(flash.position + 1) + ' از ' + fa(items.length) + '</span></div>'
      + meter(flash.position + 1, items.length, 'جایگاه در دستهٔ فلش‌کارت')
      + '<div class="flash-body"><small>پرسش یادآوری</small><h2 tabindex="-1" id="study-prompt">' + current.prompt + '</h2>'
      + (flash.shown
        ? '<div class="flash-answer" tabindex="-1" id="flash-answer"><strong>پاسخ</strong><p>' + current.answer + '</p></div><div class="actions">'
          + button('بلدم', 'card-known', 'btn-subtle', 'aria-pressed="' + (mark === 'known') + '"')
          + button('تمرین بیشتر', 'card-review', 'btn-secondary', 'aria-pressed="' + (mark === 'review') + '"') + '</div>'
        : '<div class="actions">' + button('نمایش پاسخ', 'reveal') + '</div>')
      + '</div><div class="session-controls"><div class="actions">' + button('قبلی', 'card-prev', 'btn-secondary', flash.position === 0 ? 'disabled' : '')
      + button('بعدی', 'card-next', 'btn-secondary', flash.position + 1 === items.length ? 'disabled' : '')
      + '</div><span class="review-flag ' + (mark || '') + '" aria-live="polite">' + (mark ? 'وضعیت: ' + gradeText[mark] : 'هنوز علامت‌گذاری نشده') + '</span></div></div>'
    : panelEmpty('کارتی برای تمرین بیشتر در این دسته نیست', 'پس از دیدن جواب یک کارت، می‌توانی آن را برای تمرین بیشتر علامت بزنی.', button('نمایش همهٔ کارت‌ها', 'all-cards'));
  return page('فلش‌کارت‌ها', 'قبل از نمایش پاسخ، جواب را با زبان خودت بگو. بعد کارت را برای مرور علامت بزن.')
    + '<div class="study-layout"><div class="study-main">' + content + '</div>' + aside + '</div>';
}

function shuffled(values) {
  const result = [...values];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
function quizScope() {
  const scopes = ['all', 'missed', ...chapters.map(({ id }) => id)];
  if (route.scope === 'topic') {
    const id = location.hash.slice(1).split('/')[2];
    if (conceptById.has(id)) return 'topic/' + id;
  }
  return scopes.includes(route.scope) ? route.scope : 'all';
}
function quizPool(scope) {
  if (scope === 'missed') return questions.filter(wrong);
  if (scope.startsWith('topic/')) return questions.filter((q) => q.concept.id === scope.slice(6));
  if (chapterById.has(scope)) return questions.filter((q) => q.concept.chapter === scope);
  return questions;
}
function selectQuestions(scope) {
  if (scope !== 'all') return shuffled(quizPool(scope));
  const groups = chapters.map(({ id }) => {
    const chosen = shuffled(concepts.filter((concept) => concept.chapter === id));
    return chosen.slice(0, 3).map((concept) => {
      const pair = shuffled(questions.filter((question) => question.concept.id === concept.id));
      return pair.find((question) => !answered(question)) ?? pair[0];
    });
  });
  return [0, 1, 2].flatMap((i) => groups.map((group) => group[i]));
}
function scopeTitle(scope) {
  if (scope === 'missed') return 'پاسخ‌های اشتباه اخیر';
  if (scope.startsWith('topic/')) return conceptById.get(scope.slice(6))?.title ?? 'یک مفهوم';
  return chapterById.get(scope)?.title ?? 'ترکیبی از چهار جزوه';
}
function quizPage() {
  const run = study.run;
  const scope = quizScope();
  const forceSetup = ['all', 'missed', 'topic', ...chapters.map(({ id }) => id)].includes(route.scope);
  const header = page('آزمون مفهومی', 'برای هر سؤال یک پاسخ انتخاب کن و همان لحظه دلیل پاسخ را بخوان.');
  if (forceSetup || !run) {
    const target = scope.startsWith('topic/') ? topicOption(scope, scopeTitle(scope), scope) : '';
    const n = scope === 'all' ? 12 : quizPool(scope).length;
    return header + '<section class="panel quiz-setup"><h2>انتخاب محدودهٔ آزمون</h2>'
      + '<label class="field">محدوده<select id="quiz-scope">'
      + topicOption('all', 'آزمون ترکیبی', scope) + chapterOptions(scope) + topicOption('missed', 'پاسخ‌های اشتباه اخیر', scope) + target
      + '</select></label><p id="quiz-count">' + setupText(scope, n) + '</p><div class="actions">'
      + button(run && !run.done ? 'شروع آزمون تازه' : 'شروع آزمون', 'start-quiz', 'btn-primary', n ? '' : 'disabled')
      + (run && !run.done ? link('ادامهٔ آزمون جاری', 'quiz') : '') + '</div></section>';
  }
  if (run.done) {
    const score = run.ids.filter((id, i) => run.answers[i] === questionById.get(id).correct).length;
    return header + '<section class="panel"><div class="session-top"><span class="context">' + scopeTitle(run.scope)
      + '</span><span>آزمون پایان یافت</span></div><h2>نتیجهٔ این آزمون</h2><p class="results-stat">' + fa(score) + ' از '
      + fa(run.ids.length) + ' درست</p><p>در صفحهٔ نقاط ضعف می‌توانی پاسخ‌های اشتباه اخیر هر مفهوم را دوباره تمرین کنی.</p><div class="actions">'
      + link('دیدن نقاط ضعف', 'weak', 'btn-primary') + link('آزمون تازه', 'quiz/all') + '</div></section>';
  }
  const question = questionById.get(run.ids[run.index]);
  const choice = run.answers[run.index];
  const hasChoice = choice !== null;
  const correct = choice === question.correct;
  const letters = ['الف', 'ب', 'ج', 'د'];
  const options = question.options.map((option, i) => {
    const isRight = hasChoice && i === question.correct;
    const isWrong = hasChoice && i === choice && !correct;
    const className = isRight ? ' right' : isWrong ? ' wrong' : '';
    const tag = isRight ? '<span class="sr-only">پاسخ درست</span>' : isWrong ? '<span class="sr-only">پاسخ اشتباه انتخاب‌شده</span>' : '';
    return '<button type="button" class="option' + className + '" data-action="answer" data-choice="' + i
      + '"' + (hasChoice ? ' aria-disabled="true" tabindex="-1"' : '') + '><span class="option-letter" aria-hidden="true">'
      + letters[i] + '</span><span>' + option + tag + '</span></button>';
  }).join('');
  return header + '<div class="study-layout"><div class="study-main"><section class="panel">'
    + '<div class="session-top"><span class="context">' + question.concept.title + '</span><span>سؤال ' + fa(run.index + 1) + ' از ' + fa(run.ids.length) + '</span></div>'
    + meter(run.index + Number(hasChoice), run.ids.length, 'تعداد پاسخ‌های این آزمون')
    + '<h2 class="question-title" id="study-prompt" tabindex="-1">' + question.prompt + '</h2><div class="options" aria-labelledby="study-prompt">' + options + '</div>'
    + (hasChoice ? '<div id="quiz-feedback" tabindex="-1" class="feedback' + (correct ? '' : ' wrong')
      + '"><strong>' + (correct ? 'درست جواب دادی' : 'پاسخ درست: گزینهٔ ' + letters[question.correct]) + '</strong><p>'
      + question.detail + '</p><a class="source-link" href="#' + notePath(question.concept) + '">مرور خلاصهٔ این مفهوم</a></div>'
      + '<div class="actions">' + button(run.index + 1 === run.ids.length ? 'دیدن نتیجه' : 'سؤال بعدی', 'quiz-next') + '</div>' : '')
    + '</section></div><aside class="panel study-aside"><h2>آزمون جاری</h2><p>' + scopeTitle(run.scope) + '</p><p>'
    + fa(run.answers.filter((answer) => answer !== null).length) + ' پاسخ ثبت شده</p><p><a class="source-link" href="#quiz/all">انتخاب آزمون تازه</a></p></aside></div>';
}
function setupText(scope, count) {
  if (scope === 'all') return fa(count) + ' سؤال ترکیبی، سه سؤال از هر جزوه.';
  if (!count) return 'هنوز پاسخ اشتباهی برای تمرین دوباره ثبت نشده است.';
  return fa(count) + ' سؤال از «' + scopeTitle(scope) + '».';
}

function weaknessPage() {
  const rows = concepts.map((concept) => {
    const items = questions.filter((question) => question.concept.id === concept.id);
    return { concept, checked: items.filter(answered).length, misses: items.filter(wrong).length, count: items.length };
  });
  const tried = rows.filter((row) => row.checked);
  const needsReview = rows.filter((row) => row.misses).sort((a, b) => b.misses - a.misses);
  const successful = tried.filter((row) => !row.misses);
  const untested = rows.filter((row) => !row.checked);
  const header = page('نقاط ضعف', 'گزارش از آخرین پاسخ هر سؤال ساخته می‌شود. با پاسخ درست به همان سؤال، علامت اشتباه آن پاک می‌شود.');
  if (!tried.length) return header + panelEmpty('هنوز پاسخی ثبت نشده', 'با یک آزمون ترکیبی یا آزمون یک جزوه شروع کن تا اینجا گزارش بگیری.', link('رفتن به آزمون', 'quiz', 'btn-primary'));
  const box = ({ concept, checked, misses, count }) => {
    const chapter = chapterById.get(concept.chapter);
    return '<article class="panel weak-card"><span class="tag' + (misses ? ' bad' : (checked ? ' good' : '')) + '">' + chapter.title
      + '</span><h3>' + concept.title + '</h3><p>' + fa(checked) + ' از ' + fa(count) + ' سؤال سنجیده شده'
      + (misses ? ' · ' + fa(misses) + ' پاسخ اشتباه اخیر' : '') + '</p><div class="actions">' + link('مرور مفهوم', notePath(concept))
      + link(misses ? 'تمرین دوباره' : 'سنجش مفهوم', 'quiz/topic/' + concept.id, 'btn-subtle') + '</div></article>';
  };
  const group = (title, items) => items.length ? '<section class="weak-group"><div class="section-head"><h2>' + title
    + '</h2><span>' + fa(items.length) + ' مفهوم</span></div><div class="weak-grid">' + items.map(box).join('') + '</div></section>' : '';
  return header + (needsReview.length
    ? '<div class="panel"><h2>تمرین هدفمند</h2><p>' + fa(needsReview.length)
      + ' مفهوم با دست‌کم یک پاسخ اشتباه اخیر داری.</p><div class="actions">' + link('آزمون پاسخ‌های اشتباه', 'quiz/missed', 'btn-primary') + '</div></div>'
    : panelEmpty('پاسخ اشتباه فعالی نداری', 'برای دیدن پوشش هر مفهوم، تعداد سؤال‌های سنجیده‌شده را در کارت‌های زیر ببین.'))
    + group('برای مرور', needsReview) + group('پاسخ‌های ثبت‌شده درست‌اند', successful) + group('هنوز سنجیده نشده', untested);
}

function paint(focus) {
  updateChrome();
  byId('main').innerHTML = ({ home, notes: notePage, cards: cardsPage, quiz: quizPage, weak: weaknessPage })[route.view]()
    + (storageAvailable ? '' : '<p class="storage-notice" role="status">این مرورگر ذخیرهٔ پیشرفت را در دسترس نمی‌گذارد. پیشرفت با بستن یا تازه‌کردن صفحه از دست می‌رود.</p>');
  if (route.view === 'home') drawHero();
  if (focus?.startsWith('action:')) document.querySelector('[data-action="' + focus.slice(7) + '"]')?.focus();
  else if (focus) byId(focus)?.focus();
}
function navigate() {
  const previous = route;
  route = getRoute();
  if (!previous || previous.view !== route.view || previous.scope !== route.scope || previous.concept !== route.concept) {
    query = '';
    flash = { position: 0, shown: false, filter: 'all' };
  }
  paint(previous ? 'main' : undefined);
  const summary = route.view === 'notes' && route.concept ? byId('concept-' + route.concept)?.querySelector('summary') : null;
  if (summary) {
    summary.focus({ preventScroll: true });
    summary.scrollIntoView({ block: 'start' });
  } else {
    window.scrollTo(0, 0);
  }
}

function flashAction(action) {
  if (action === 'all-cards') {
    flash = { position: 0, shown: false, filter: 'all' };
    return paint('study-prompt');
  }
  const items = filteredDeck();
  const current = items[flash.position];
  if (!current) return;
  if (action === 'reveal') {
    flash.shown = true;
    return paint('flash-answer');
  }
  if (action === 'card-next' || action === 'card-prev') {
    const step = action === 'card-next' ? 1 : -1;
    flash.position = Math.min(items.length - 1, Math.max(0, flash.position + step));
    flash.shown = false;
    return paint('study-prompt');
  }
  if (action !== 'card-review' && action !== 'card-known') return;
  const mark = action.slice(5);
  study.cards[current.id] = mark;
  persist();
  if (flash.filter === 'review' && mark === 'known') {
    flash.position = Math.max(0, Math.min(flash.position, filteredDeck().length - 1));
    flash.shown = false;
    return paint(filteredDeck().length ? 'study-prompt' : 'action:all-cards');
  }
  return paint('action:' + action);
}

byId('navigation').innerHTML = navigation.map(([id, label, mark]) => '<a class="nav-link" href="#' + id + '">'
  + symbol(mark) + '<span>' + label + '</span></a>').join('');
byId('chapter-nav').innerHTML = '<p class="side-label">مباحث درس</p>' + chapters.map((chapter) => '<a href="#notes/'
  + chapter.id + '" class="chapter-link tone-' + chapter.id + '">' + symbol(chapterIcons[chapter.symbol]) + chapter.title + '</a>').join('');
byId('skip').addEventListener('click', (event) => {
  event.preventDefault();
  byId('main').focus();
});
byId('main').addEventListener('input', ({ target }) => {
  if (target.id === 'query') {
    query = target.value;
    byId('notes-list').innerHTML = noteList();
  }
});
byId('main').addEventListener('change', ({ target }) => {
  if (target.id === 'card-chapter') location.hash = 'cards' + (target.value ? '/' + target.value : '');
  if (target.id === 'card-filter') {
    flash = { position: 0, shown: false, filter: target.value };
    paint('card-filter');
  }
  if (target.id === 'quiz-scope') location.hash = 'quiz/' + target.value;
});
byId('main').addEventListener('click', (event) => {
  if (!(event.target instanceof Element)) return;
  const control = event.target.closest('button[data-action]');
  if (!control || control.disabled) return;
  const action = control.dataset.action;
  if (route.view === 'cards') return flashAction(action);
  if (route.view !== 'quiz') return;
  if (action === 'start-quiz') {
    const scope = quizScope();
    const ids = selectQuestions(scope).map(({ id }) => id);
    if (!ids.length) return;
    study.run = { ids, scope, index: 0, answers: ids.map(() => null), done: false };
    persist();
    if (route.scope) location.hash = 'quiz';
    else paint('study-prompt');
    return;
  }
  const run = study.run;
  if (!run || run.done) return;
  if (action === 'answer' && run.answers[run.index] === null) {
    const choice = Number(control.dataset.choice);
    run.answers[run.index] = choice;
    study.answers[run.ids[run.index]] = choice;
    persist();
    paint('quiz-feedback');
  }
  if (action === 'quiz-next' && run.answers[run.index] !== null) {
    if (run.index + 1 === run.ids.length) run.done = true;
    else run.index += 1;
    persist();
    paint(run.done ? 'main' : 'study-prompt');
  }
});
window.addEventListener('hashchange', navigate);
navigate();
