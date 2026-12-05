const h = (t, a = {}, ...k) => {
  const e = document.createElement(t);
  for (const [x, v] of Object.entries(a)) {
    if (x.startsWith('on')) e.addEventListener(x.slice(2), v);
    else if (x === 'class') e.className = v; else if (v === true) e.setAttribute(x, ''); else if (v !== false) e.setAttribute(x, v);
  }
  e.append(...k.flat(Infinity).filter(c => c != null && c !== false)); return e;
};
const api = async (url, method = 'GET', body) => {
  const r = await fetch('/api' + url, { method, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (localStorage.token || '') }, body: body && JSON.stringify(body) });
  const d = await r.json().catch(() => ({}));
  if (r.status === 401 && localStorage.token) logout();
  if (!r.ok) throw new Error(d.error || 'Request failed');
  return d;
};
const root = document.getElementById('app');
let me = null, view = 'dashboard';
const show = (...n) => { root.replaceChildren(...n); };
const go = async v => { view = v; await render(); };
const logout = () => { localStorage.removeItem('token'); me = null; render(); };

const NAV = [['dashboard', 'Dashboard'], ['profile', 'My Profile'], ['assessments', 'Assessment and Evaluation'], ['career', 'Career Suggest'], ['skills', 'Skill Evaluation'], ['gap', 'Gap Analysis']];
const shell = (title, sub, ...content) => h('div', { class: 'app' },
  h('aside', {}, h('div', { class: 'logo' }, h('i', {}, 'M'), 'MindMatch AI'),
    NAV.map(([id, label]) => h('button', { class: 'nav' + (({ test: 'assessments' }[view] || view) === id ? ' on' : ''), onclick: () => go(id) }, label)),
    h('div', { class: 'sp' }), h('button', { class: 'nav lo', onclick: logout }, 'Logout')),
  h('main', {}, h('div', { class: 'top' }, h('div', {}, h('h1', {}, title), h('p', { class: 'mu' }, sub)),
    h('div', { class: 'who' }, h('span', { class: 'pill' }, me.name), h('div', { class: 'av' }, me.name[0].toUpperCase()))), ...content));
const bars = r => Object.keys(r.traits).map(k =>
  h('div', { class: 'm' }, h('span', {}, r.labels[k]), h('div', { class: 'bar' }, h('i', { style: `width:${r.traits[k]}%;background:var(--ac)` })), h('b', {}, r.traits[k] + '%')));

/* ---------- 01 Login / sign up ---------- */
function loginView() {
  let mode = 'login';
  const err = h('p', { class: 'err', role: 'alert' });
  const name = h('input', { class: 'in', id: 'n', autocomplete: 'name' }), email = h('input', { class: 'in', id: 'e', type: 'email', autocomplete: 'email', required: true }),
    pw = h('input', { class: 'in', id: 'p', type: 'password', autocomplete: 'current-password', required: true });
  const nameBox = h('div', { class: 'fld', style: 'display:none' }, h('label', { for: 'n' }, 'Full name'), name);
  const tabLogin = h('button', { type: 'button', class: 'btn', onclick: () => set('login') }, 'Log in');
  const tabSign = h('button', { type: 'button', class: 'btn g', onclick: () => set('signup') }, 'Sign up');
  const submit = h('button', { class: 'btn', type: 'submit' }, 'Log In');
  const set = m => { mode = m; err.textContent = ''; nameBox.style.display = m === 'signup' ? '' : 'none';
    tabLogin.className = 'btn' + (m === 'login' ? '' : ' g'); tabSign.className = 'btn' + (m === 'signup' ? '' : ' g');
    submit.textContent = m === 'login' ? 'Log In' : 'Create account'; pw.autocomplete = m === 'login' ? 'current-password' : 'new-password'; };
  const form = h('form', { onsubmit: async ev => {
    ev.preventDefault(); err.textContent = ''; submit.disabled = true;
    try {
      const d = await api(mode === 'login' ? '/login' : '/register', 'POST', { name: name.value, email: email.value, password: pw.value });
      localStorage.token = d.token; view = 'dashboard'; await render();
    } catch (e) { err.textContent = e.message; } finally { submit.disabled = false; } } },
    h('div', { class: 'tabs' }, tabLogin, tabSign), nameBox,
    h('div', { class: 'fld' }, h('label', { for: 'e' }, 'Email'), email),
    h('div', { class: 'fld' }, h('label', { for: 'p' }, 'Password'), pw, h('span', { class: 'mu', style: 'font-weight:400;font-size:13px' }, 'At least 8 characters when signing up.')),
    err, submit);
  show(h('div', { class: 'hero' },
    h('div', { class: 'l' }, h('div', { class: 'logo' }, h('i', {}, 'M'), 'MindMatch AI'),
      h('h1', {}, 'Know yourself.', h('br'), h('span', { style: 'color:var(--ac)' }, 'Close your skill gaps.')),
      h('p', { class: 'mu', style: 'font-size:18px;max-width:480px' }, 'Discover the career that fits your interests and personality, then follow a plan to get there.')),
    h('div', { class: 'r' }, h('div', { class: 'card', style: 'width:100%;max-width:400px' }, h('h2', { style: 'margin-bottom:14px' }, 'Welcome'), form))));
}

/* ---------- 02 Dashboard ---------- */
const TESTS = { interest: ['Interest Test', 'Find out which activities and fields you enjoy most.'], personality: ['Personality Test', 'Understand how you think, work and relate to others.'], strengths: ['Strengths and Learning Style', 'Discover what you are good at and how you learn best.'] };
const LEVELS = ['None', 'Beginner', 'Intermediate', 'Advanced'];
const STATUS_BD = { completed: 'ok', 'in progress': 'wn', 'not started': 'n' };
const cap = t => t.charAt(0).toUpperCase() + t.slice(1);
let curTest = 'personality';
const none = t => h('p', { class: 'mu' }, t || 'Not taken yet.');
const card = (t, ...c) => h('div', { class: 'card' }, h('h2', { style: 'margin-bottom:8px' }, t), ...c);
const chips = (arr, cls) => h('div', { class: 'row', style: 'justify-content:flex-start;gap:8px' }, arr.map(x => h('span', { class: 'bd ' + cls }, x)));
const startTest = t => { curTest = t; go('test'); };
const keyClick = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.target.click(); } };
const methodTag = m => h('span', { class: 'bd ' + (m === 'ai' ? '' : 'n') }, m === 'ai' ? 'AI suggestion' : 'Rule-based result');

function dashboardView() {
  const a = me.assessments, ss = me.skillSummary || { rated: 0, total: 0, readiness: null };
  const stat = (bg, label, val) => h('div', { class: 'stat', style: `background:var(--${bg})` }, h('span', { class: 'mu' }, label), h('b', {}, val));
  const todo = Object.entries(TESTS).map(([t, [title]]) => h('div', { class: 'row' }, h('span', {}, title + ' ', h('span', { class: 'bd ' + STATUS_BD[me.status[t]] }, cap(me.status[t]))),
    h('button', { class: 'btn g', onclick: () => (a[t] ? go('assessments') : startTest(t)) }, a[t] ? 'View' : me.status[t] === 'in progress' ? 'Continue' : 'Start')));
  show(shell('Welcome, ' + me.name.split(' ')[0], 'Here is where you are on your journey',
    h('div', { class: 'grid' }, stat('p1', 'Top interest', a.interest ? a.interest.top : 'Not taken yet'), stat('p2', 'Personality type', a.personality ? a.personality.type : 'Not taken yet'),
      stat('p3', 'Target career', me.career || 'Not chosen yet'), stat('p4', 'Career readiness', ss.rated ? ss.readiness + '%' : 'Not evaluated')),
    h('div', { class: 'card col' }, h('div', { class: 'row' }, h('h2', {}, 'Assessment status'), h('span', { class: 'bd ' + STATUS_BD[me.overall] }, cap(me.overall))), todo),
    h('div', { class: 'grid' }, card('Interest profile', a.interest ? bars(a.interest) : none()), card('Personality traits', a.personality ? bars(a.personality) : none())),
    h('div', { class: 'card col' }, h('h2', {}, 'Next steps'),
      h('div', { class: 'row' }, h('span', {}, me.career ? 'Career goal: ' + me.career : 'Find and choose your career goal'), h('button', { class: 'btn g', onclick: () => go('career') }, me.career ? 'Change' : 'Choose')),
      h('div', { class: 'row' }, h('span', {}, ss.rated ? `Skills rated: ${ss.rated} of ${ss.total}` : 'Evaluate your skills'), h('button', { class: 'btn g', onclick: () => go('skills') }, ss.rated ? 'Update' : 'Start')),
      h('div', { class: 'row' }, h('span', {}, 'Check your skill gaps'), h('button', { class: 'btn g', onclick: () => go('gap') }, 'Open')))));
}

/* ---------- 03 Assessments ---------- */
function assessmentsView() {
  show(shell('Assessment and Evaluation', 'Answer honestly. There are no right or wrong answers.',
    Object.entries(TESTS).map(([t, [title, text]]) => {
      const n = (me.progress || {})[t] || 0, tot = (me.totals || {})[t], st = me.status[t];
      return h('div', { class: 'card row' }, h('div', {}, h('h2', {}, title + ' ', h('span', { class: 'bd ' + STATUS_BD[st] }, st === 'in progress' ? `In progress (${n}/${tot})` : cap(st))), h('p', { class: 'mu' }, text)),
        h('button', { class: 'btn', onclick: () => startTest(t) }, st === 'completed' ? 'Retake' : st === 'in progress' ? 'Continue' : 'Start'));
    }),
    h('p', { class: 'mu' }, 'Tip: answer based on how you really are, not how others expect you to be. Your answers are saved as you go, so you can leave and continue later.')));
}

/* ---------- 04 Test ---------- */
async function testView() {
  const test = curTest, qs = await api('/questions/' + test);
  let i = Math.max(0, qs.findIndex(q => q.value == null));
  const LABELS = ['Strongly disagree', 'Disagree', 'Neutral', 'Agree', 'Strongly agree'];
  const err = h('p', { class: 'err', role: 'alert' });
  const draw = () => {
    const q = qs[i], last = i === qs.length - 1;
    const next = h('button', { class: 'btn', disabled: q.value == null, onclick: async () => {
      if (!last) { i++; return draw(); }
      const open = qs.findIndex(x => x.value == null);
      if (open >= 0) { i = open; err.textContent = 'Please answer every question before finishing. Question ' + (open + 1) + ' is still open.'; return draw(); }
      next.disabled = true;
      try { await api('/assessments/' + test, 'POST'); await refresh(); await go('profile'); } catch (e) { err.textContent = e.message; next.disabled = false; } } }, last ? 'Finish' : 'Next');
    show(shell(TESTS[test][0], `Question ${i + 1} of ${qs.length}`,
      h('div', { class: 'card col' },
        h('div', { class: 'row' }, h('span', { class: 'mu' }, 'Progress'), h('b', {}, `${qs.filter(x => x.value != null).length} of ${qs.length} answered`)),
        h('div', { class: 'bar' }, h('i', { style: `width:${(i + 1) / qs.length * 100}%;background:var(--ac)` })),
        h('p', { class: 'mu', style: 'margin-top:10px' }, 'Statement ' + (i + 1)), h('h2', {}, q.text),
        h('div', { class: 'lk' }, LABELS.map((l, n) => h('div', { class: q.value === n + 1 ? 's' : '', role: 'button', tabindex: '0', onkeydown: keyClick,
          onclick: async () => { try { await api('/answers', 'PUT', { question_id: q.id, value: n + 1 }); q.value = n + 1; err.textContent = ''; draw(); } catch (e) { err.textContent = e.message; } } }, l))),
        err,
        h('div', { class: 'row' }, h('button', { class: 'btn g', disabled: i === 0, onclick: () => { i--; draw(); } }, 'Back'),
          h('button', { class: 'btn g', onclick: async () => { await refresh(); go('assessments'); } }, 'Save and exit'), next))));
  };
  draw();
}

/* ---------- 05 My profile (personal details + assessment profile) ---------- */
function detailsCard() {
  const f = (id, label, val, extra = {}) => h('div', { class: 'fld', style: 'flex:1 1 220px' }, h('label', { for: id }, label), h('input', { class: 'in', id, value: val == null ? '' : val, ...extra }));
  const msg = h('p', { class: 'err', role: 'status' });
  const form = h('form', { class: 'col', onsubmit: async ev => {
    ev.preventDefault(); const v = id => form.querySelector('#' + id).value;
    try { await api('/me', 'PUT', { name: v('f-name'), phone: v('f-phone'), university: v('f-uni'), department: v('f-dep'), study_year: v('f-year'), cgpa: v('f-cgpa') });
      await refresh(); msg.style.color = 'var(--ok)'; msg.textContent = 'Details saved.'; } catch (e) { msg.style.color = ''; msg.textContent = e.message; } } },
    h('div', { class: 'row', style: 'align-items:flex-start' }, f('f-name', 'Full name', me.name), h('div', { class: 'fld', style: 'flex:1 1 220px' }, h('label', {}, 'Email'), h('input', { class: 'in', value: me.email, disabled: true }))),
    h('div', { class: 'row', style: 'align-items:flex-start' }, f('f-phone', 'Phone', me.phone), f('f-uni', 'University', me.university)),
    h('div', { class: 'row', style: 'align-items:flex-start' }, f('f-dep', 'Department', me.department), f('f-year', 'Year / semester', me.study_year), f('f-cgpa', 'CGPA (0 to 4)', me.cgpa, { type: 'number', step: '0.01', min: '0', max: '4' })),
    msg, h('div', { class: 'row noprint' }, h('span', {}), h('button', { class: 'btn', type: 'submit' }, 'Save details')));
  return card('Personal and academic details', form);
}
const careerCard = () => card('Target career', h('div', { class: 'row' }, h('b', {}, me.career || 'Not chosen yet'), h('button', { class: 'btn g noprint', onclick: () => go('career') }, me.career ? 'Change' : 'Choose')));
function profileView() {
  const a = me.assessments, I = a.interest, P = a.personality, S = a.strengths;
  const cov = Object.entries(TESTS).map(([t, [title]]) => h('div', { class: 'm' }, h('span', { style: 'width:230px' }, title),
    h('div', { class: 'bar' }, h('i', { style: `width:${a[t] ? 100 : 0}%;background:var(--ac)` })), h('b', { style: 'width:110px' }, cap(me.status[t]))));
  const insights = Object.values(a).flatMap(r => r.insights || []);
  const head = [detailsCard(), careerCard()];
  if (!Object.keys(a).length) return show(shell('My Profile', 'Your details and your assessment results', ...head, h('div', { class: 'card col' },
    none('Complete at least one assessment to build your profile.'), h('button', { class: 'btn', onclick: () => go('assessments') }, 'Go to Assessments'))));
  show(shell('My Profile', 'Your details and your assessment results', ...head,
    h('div', { class: 'grid' },
      card('Interest profile', I ? [bars(I), h('p', {}, 'Top interest: ', h('b', {}, I.top))] : none()),
      card('Personality traits', P ? [bars(P), h('p', {}, 'Personality type: ', h('b', {}, P.type))] : none())),
    h('div', { class: 'grid' }, card('Strengths', S ? chips(S.strengths, 'ok') : none()), card('Areas for improvement', S ? chips(S.develop, 'wn') : none()),
      card('Learning style', S ? h('b', {}, S.learning) : none())),
    insights.length && card('Insights', h('ul', { style: 'margin:6px 0 0;padding-left:20px' }, insights.map(x => h('li', {}, x)))),
    card('Assessment coverage', cov),
    h('p', { class: 'mu' }, 'These are rule-based results calculated from your answers. They are guidance that supports your judgment, they do not replace it.'),
    h('div', { class: 'row noprint' }, h('button', { class: 'btn g', onclick: () => window.print() }, 'Download report'), h('button', { class: 'btn', onclick: () => go('career') }, 'See career matches'))));
}

/* ---------- 06 Career suggest ---------- */
async function careerView() {
  let q = '', field = '', open = null, sel = me.career_id, busy = false;
  let data = await api('/careers');
  const list = h('div', { class: 'col' }), err = h('p', { class: 'err', role: 'alert' }), info = h('p', { class: 'mu' });
  const load = async () => { data = await api(`/careers?q=${encodeURIComponent(q)}&field=${encodeURIComponent(field)}`); draw(); };
  const detail = async c => {
    const d = await api('/careers/' + c.id);
    return h('div', { class: 'col', style: 'margin-top:10px;width:100%' }, h('p', { class: 'mu' }, d.description),
      h('table', {}, h('thead', {}, h('tr', {}, ['Skill', 'Category', 'Needed level', 'Importance'].map(x => h('th', {}, x)))),
        h('tbody', {}, d.skills.map(x => h('tr', {}, h('td', {}, x.name + (x.core ? '' : ' (extra)')), h('td', {}, x.category), h('td', {}, x.requiredName), h('td', {}, x.importance))))));
  };
  const draw = async () => {
    const nodes = [];
    for (const c of data.careers) {
      const box = h('div', { class: 'card col', style: 'border:2px solid ' + (c.id === sel ? 'var(--ac)' : 'var(--ln)') },
        h('div', { class: 'row' }, h('div', {}, h('h2', {}, c.name), h('span', { class: 'mu' }, c.field + ' | ' + c.core_count + ' core skills')),
          h('div', { style: 'text-align:right' }, h('div', { style: 'font-weight:800;font-size:22px;color:var(--ac)' }, c.match == null ? '' : c.match + '% match'), c.method && methodTag(c.method))),
        h('p', {}, c.reason), c.develop && h('p', { class: 'mu' }, 'Skills to develop: ' + c.develop),
        h('div', { class: 'row noprint' }, h('button', { class: 'btn g', onclick: async () => { open = open === c.id ? null : c.id; draw(); } }, open === c.id ? 'Hide details' : 'View details'),
          h('button', { class: 'btn' + (c.id === sel ? ' g' : ''), onclick: () => { sel = c.id; draw(); } }, c.id === sel ? 'Selected as my goal' : 'Select as my goal')));
      if (open === c.id) { try { box.append(await detail(c)); } catch (e) { err.textContent = e.message; } }
      nodes.push(box);
    }
    list.replaceChildren(...(nodes.length ? nodes : [none('No careers match your search.')]));
  };
  const suggest = h('button', { class: 'btn', onclick: async () => {
    if (busy) return; busy = true; suggest.disabled = true; suggest.textContent = 'Thinking...'; err.textContent = ''; info.textContent = '';
    try { const r = await api('/careers/suggest', 'POST'); await load(); info.textContent = r.note || 'Suggestions were written by AI from your profile.'; }
    catch (e) { err.textContent = e.message; } finally { busy = false; suggest.disabled = false; suggest.textContent = data.suggested ? 'Refresh AI suggestions' : 'Get AI suggestions'; } } }, data.suggested ? 'Refresh AI suggestions' : 'Get AI suggestions');
  const fieldSel = h('select', { class: 'in', 'aria-label': 'Filter by field', style: 'max-width:200px', onchange: e => { field = e.target.value; load(); } }, h('option', { value: '' }, 'All fields'), data.fields.map(f => h('option', { value: f }, f)));
  const save = h('button', { class: 'btn', onclick: async () => {
    if (!sel) { err.textContent = 'Pick a career first.'; return; }
    try { await api('/career-goal', 'PUT', { career_id: sel }); await refresh(); go('profile'); } catch (e) { err.textContent = e.message; } } }, 'Save career goal');
  await draw();
  show(shell('Career Suggest', 'Careers matched to your profile. You choose your goal, the system never does.',
    h('div', { class: 'card col' }, h('div', { class: 'row' }, h('p', { class: 'mu', style: 'max-width:520px' }, data.assessed ? 'Match percentage shows how well a career fits your interests and personality. It is not the same as Career Readiness, which compares your skills.' : 'Complete the Interest and Personality tests to see match percentages.'),
      h('div', { class: 'row noprint' }, data.assessed ? suggest : h('button', { class: 'btn', onclick: () => go('assessments') }, 'Take assessments'))), info),
    h('div', { class: 'row noprint', style: 'justify-content:flex-start' }, h('input', { class: 'in', 'aria-label': 'Search careers', placeholder: 'Search careers', style: 'flex:1 1 220px', oninput: e => { q = e.target.value; clearTimeout(load.t); load.t = setTimeout(load, 250); } }), fieldSel),
    list, err, h('div', { class: 'row' }, h('button', { class: 'btn g', onclick: () => go('profile') }, 'Back'), save)));
}

/* ---------- 07 Skill evaluation ---------- */
const readPdf = async file => {   // Reads text from a PDF CV in the browser. Nothing is uploaded until the student confirms.
  if (!window.pdfjsLib) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js'; s.onload = ok; s.onerror = () => no(new Error('Could not load the PDF reader. Check your internet connection or rate your skills manually.')); document.head.append(s); });
  pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
  const pdf = await pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise; let text = '';
  for (let p = 1; p <= pdf.numPages; p++) text += (await (await pdf.getPage(p)).getTextContent()).items.map(x => x.str).join(' ') + '\n';
  return text;
};
const levelPick = (cur, onPick) => { const opts = LEVELS.map((l, n) => h('div', { class: cur === n ? 's' : '', role: 'button', tabindex: '0', onkeydown: keyClick, onclick: async () => { if (await onPick(n)) opts.forEach((o, m) => { o.className = m === n ? 's' : ''; }); } }, l)); return h('div', { class: 'lk l4' }, opts); };
const SRC = { manual: 'Manual', cv: 'From CV', quiz: 'Quiz' };

async function skillsView() {
  let d = await api('/skills');
  if (!d.career) return needCareer('Skill Evaluation', 'Rate your current skills');
  const scores = Object.fromEntries((await api('/quiz-scores')).map(x => [x.skill_id, x]));
  const err = h('p', { class: 'err', role: 'alert' }), cvBox = h('div', { class: 'col' }), area = h('div', { class: 'col' }), count = h('b', {});
  const redraw = async () => { d = await api('/skills'); draw(); if (typeof drawExtras === 'function') drawExtras(); };
  const draw = () => {
    count.textContent = `${d.skills.filter(x => x.level != null).length} of ${d.skills.length} rated`;
    area.replaceChildren(...d.skills.map(sk => {
      const sc = scores[sk.id], src = h('span', { class: 'bd n' }, sk.level == null ? 'Not rated' : SRC[sk.source] || 'Manual');
      const quizBox = h('div', { class: 'col' });
      const startQuiz = async () => {
        try {
          const qz = await api('/quiz/' + sk.id), ans = [];
          const form = h('div', { class: 'col' }, h('b', {}, 'Quick quiz: ' + qz.skill), qz.questions.map((x, i) => h('div', { class: 'col' }, h('p', {}, (i + 1) + '. ' + x.q),
            h('div', { class: 'lk', style: 'grid-template-columns:repeat(2,1fr);margin:0' }, x.options.map(o => h('div', { role: 'button', tabindex: '0', onkeydown: keyClick, onclick: e => { ans[i] = o; [...e.target.parentNode.children].forEach(c => { c.className = c === e.target ? 's' : ''; }); } }, o))))),
            h('button', { class: 'btn', onclick: async () => {
              if (ans.filter(Boolean).length < qz.questions.length) { err.textContent = 'Answer every quiz question first.'; return; }
              try { const r = await api('/quiz/' + sk.id, 'POST', { answers: ans }); err.textContent = ''; scores[sk.id] = { quiz_score: r.score, suggested_level: r.suggested }; draw(); } catch (e) { err.textContent = e.message; } } }, 'Submit quiz'));
          quizBox.replaceChildren(form);
        } catch (e) { err.textContent = e.message; }
      };
      return h('div', { class: 'card col' }, h('div', { class: 'row' }, h('h2', {}, sk.name), h('div', { class: 'row', style: 'gap:8px' }, src, h('span', { class: 'bd n' }, 'Needed: ' + LEVELS[sk.required]))),
        levelPick(sk.level, async n => { try { await api('/skills', 'PUT', { skill_id: sk.id, level: n }); sk.level = n; sk.source = 'manual'; src.textContent = 'Manual'; count.textContent = `${d.skills.filter(x => x.level != null).length} of ${d.skills.length} rated`; err.textContent = ''; return true; } catch (e) { err.textContent = e.message; return false; } }),
        sc && h('div', { class: 'row' }, h('span', {}, `Quiz score ${sc.quiz_score} of 3. Suggested level: `, h('b', {}, LEVELS[sc.suggested_level])),
          h('div', { class: 'row', style: 'gap:8px' }, h('button', { class: 'btn', disabled: sk.level === sc.suggested_level && sk.source === 'quiz', onclick: async () => { try { await api('/quiz/' + sk.id + '/accept', 'POST'); await redraw(); } catch (e) { err.textContent = e.message; } } }, 'Accept suggested level'),
            h('span', { class: 'mu' }, 'or keep your own rating above'))),
        quizBox, h('div', { class: 'row noprint' }, h('span', {}), h('button', { class: 'btn g', onclick: startQuiz }, sc ? 'Retake skill quiz' : 'Validate with a quiz')));
    }));
  };
  // CV upload: skills found are only SUGGESTIONS, the student confirms each one
  const file = h('input', { type: 'file', accept: 'application/pdf', 'aria-label': 'Upload CV (PDF)', onchange: async e => {
    const f = e.target.files[0]; if (!f) return; err.textContent = ''; cvBox.replaceChildren(h('p', { class: 'mu' }, 'Reading your CV...'));
    try {
      const r = await api('/skills/cv', 'POST', { text: await readPdf(f) });
      if (!r.suggestions.length && !r.extras.length) return cvBox.replaceChildren(h('p', { class: 'mu' }, 'No matching skills found in the CV. Rate your skills manually.'));
      const picked = new Map(r.suggestions.map(x => [x.skill_id, x.level]));
      cvBox.replaceChildren(h('p', { class: 'mu' }, 'Skills found in your CV. Check the level and untick any that are wrong, then confirm.'),
        r.suggestions.map(x => h('div', { class: 'row' }, h('label', {}, h('input', { type: 'checkbox', checked: true, onchange: ev => { ev.target.checked ? picked.set(x.skill_id, picked.get(x.skill_id) ?? x.level) : picked.delete(x.skill_id); } }), ' ' + x.name, x.current != null ? h('span', { class: 'mu' }, ` (now ${LEVELS[x.current]})`) : null),
          h('select', { class: 'in', style: 'max-width:170px', 'aria-label': 'Level for ' + x.name, onchange: ev => { if (picked.has(x.skill_id)) picked.set(x.skill_id, +ev.target.value); x.level = +ev.target.value; } }, LEVELS.map((l, n) => h('option', { value: n, selected: n === x.level }, l))))),
        r.extras.length ? h('p', { class: 'mu' }, 'Extra skills found: ' + r.extras.join(', ') + '. They will be added as extra skills at Beginner level.') : null,
        h('div', { class: 'row' }, h('button', { class: 'btn g', onclick: () => cvBox.replaceChildren() }, 'Cancel'), h('button', { class: 'btn', onclick: async () => {
          try { for (const [id, lv] of picked) { const lvl = r.suggestions.find(x => x.skill_id === id).level; await api('/skills', 'PUT', { skill_id: id, level: lvl ?? lv, source: 'cv' }); }
            for (const n of r.extras) await api('/skills/extra', 'POST', { name: n, level: 1, source: 'cv' });
            cvBox.replaceChildren(h('p', { class: 'mu' }, 'CV skills saved.')); await redraw(); } catch (e2) { err.textContent = e2.message; } } }, 'Confirm selected skills')));
    } catch (e2) { cvBox.replaceChildren(); err.textContent = e2.message; } finally { e.target.value = ''; } } });
  // Extra skills added by the student
  const exName = h('input', { class: 'in', placeholder: 'Skill name, for example Docker', 'aria-label': 'Extra skill name', style: 'flex:1 1 200px' });
  const exLevel = h('select', { class: 'in', 'aria-label': 'Extra skill level', style: 'max-width:170px' }, LEVELS.map((l, n) => h('option', { value: n, selected: n === 1 }, l)));
  const extras = h('div', { class: 'col' });
  const drawExtras = () => extras.replaceChildren(...(d.extras.length ? d.extras.map(x => h('div', { class: 'row' }, h('span', {}, x.name + ' ', h('span', { class: 'bd n' }, LEVELS[x.level] + ' | ' + (SRC[x.source] || 'Manual'))),
    h('button', { class: 'btn g', 'aria-label': 'Remove ' + x.name, onclick: async () => { try { await api('/skills/extra/' + x.id, 'DELETE'); await redraw(); drawExtras(); } catch (e) { err.textContent = e.message; } } }, 'Remove'))) : [none('No extra skills added.')]));
  const origDraw = draw;
  const full = () => { origDraw(); drawExtras(); };
  const addExtra = h('button', { class: 'btn', onclick: async () => {
    try { const r = await api('/skills/extra', 'POST', { name: exName.value, level: +exLevel.value }); exName.value = ''; err.textContent = r.merged ? `"${r.merged}" is already one of your career skills, so that rating was updated.` : ''; await redraw(); drawExtras(); } catch (e) { err.textContent = e.message; } } }, 'Add');
  full();
  show(shell('Skill Evaluation', 'Rate how well you can do each skill for ' + d.career,
    h('div', { class: 'card col' }, h('h2', {}, 'Upload your CV (optional)'), h('p', { class: 'mu' }, 'We read skills from a PDF CV as suggestions. Nothing is saved until you confirm. Words like JS and JavaScript count as one skill.'), file, cvBox),
    h('div', { class: 'row' }, h('span', { class: 'mu' }, 'Be honest. Your gap analysis depends on it.'), count), area, err,
    h('div', { class: 'card col' }, h('h2', {}, 'Extra skills'), h('p', { class: 'mu' }, 'Add skills that are not on the list. They are saved to your profile and do not change your readiness.'),
      h('div', { class: 'row', style: 'justify-content:flex-start' }, exName, exLevel, addExtra), extras),
    h('div', { class: 'row' }, h('button', { class: 'btn g', onclick: () => go('career') }, 'Change career'), h('button', { class: 'btn', onclick: () => go('gap') }, 'View gap analysis'))));
}
const needCareer = (title, sub) => show(shell(title, sub, h('div', { class: 'card col' },
  none('Choose a target career first, so we know which skills to look at.'), h('button', { class: 'btn', onclick: () => go('career') }, 'Choose career goal'))));

/* ---------- 08 Gap analysis ---------- */
async function gapView() {
  const g = await api('/gap');
  if (!g.career) return needCareer('Gap Analysis', 'See what stands between you and your goal');
  if (!g.rated) return show(shell('Gap Analysis', g.career, h('div', { class: 'card col' },
    none('Rate your skills first, so we can compare them with what ' + g.career + ' needs.'), h('button', { class: 'btn', onclick: () => go('skills') }, 'Evaluate my skills'))));
  const ST = { Matched: 'ok', Gap: 'wn', Missing: 'er' };
  const stat = (bg, label, val) => h('div', { class: 'stat', style: `background:var(--${bg})` }, h('span', { class: 'mu' }, label), h('b', {}, val));
  const unrated = g.total - g.rated;
  show(shell('Gap Analysis', 'Your skills compared with ' + g.career,
    h('div', { class: 'card col' }, h('div', { class: 'row' }, h('h2', {}, 'Career readiness'), h('b', { style: 'font-size:24px' }, g.readiness + '%')),
      h('div', { class: 'bar' }, h('i', { style: `width:${g.readiness}%;background:var(--ac)` })),
      h('p', { class: 'mu' }, `${g.coreMatched} of ${g.coreTotal} core skills matched (${g.coreMatched} / ${g.coreTotal} x 100 = ${g.readiness}%)`),
      unrated > 0 && h('p', { class: 'mu' }, `${unrated} skill(s) not rated yet. They count as Missing.`)),
    h('div', { class: 'grid' }, stat('p2', 'Matched', g.counts.matched), stat('p3', 'Gaps', g.counts.gap), stat('p4', 'Missing', g.counts.missing)),
    card('Skill gap by category', g.categories.map(c => h('div', { class: 'm' }, h('span', { style: 'width:170px' }, c.name), h('div', { class: 'bar' }, h('i', { style: `width:${c.readiness}%;background:var(--ac)` })), h('b', { style: 'width:90px' }, `${c.matched}/${c.total} (${c.readiness}%)`)))),
    h('div', { class: 'card col', style: 'border:2px solid var(--ac)' }, h('h2', {}, 'Top priority'),
      g.top.length ? [chips(g.top, 'wn'), h('p', {}, `If you close the ${g.topCount} high-priority skill${g.topCount === 1 ? '' : 's'}, your readiness could rise from `, h('b', {}, g.readiness + '%'), ' to ', h('b', {}, g.projected + '%'), '.')]
        : none('No high-priority gaps. Any remaining gaps are medium priority.')),
    card('Skills table', h('div', { style: 'overflow-x:auto' }, h('table', {}, h('thead', {}, h('tr', {}, ['Skill', 'Category', 'Required', 'You', 'Status', 'Priority'].map(x => h('th', {}, x)))),
      h('tbody', {}, g.skills.map(x => h('tr', {}, h('td', {}, x.name + (x.core ? '' : ' (extra)')), h('td', {}, x.category), h('td', {}, LEVELS[x.required]), h('td', {}, x.rated ? LEVELS[x.level] : 'Not rated'),
        h('td', {}, h('span', { class: 'bd ' + ST[x.status] }, x.status)), h('td', {}, x.priority || '-'))))))),
    h('p', { class: 'mu' }, 'Readiness counts core skills only. Priority combines how important a skill is with how big the gap is.'),
    h('div', { class: 'row noprint' }, h('button', { class: 'btn g', onclick: () => go('skills') }, 'Update my skills'), h('button', { class: 'btn g', onclick: () => window.print() }, 'Download report'),
      h('button', { class: 'btn', onclick: () => go('career') }, 'Change career'))));
}

const refresh = async () => { me = await api('/me'); };
function showError(e) {
  show(h('div', { class: 'card col', style: 'max-width:560px;margin:60px auto' }, h('h2', {}, 'Something went wrong'), h('p', { class: 'err' }, e.message),
    h('p', { class: 'mu' }, 'Check that the server is the latest version (press Ctrl+C, then npm start) and that you imported the latest schema.sql in phpMyAdmin.'),
    h('div', { class: 'row' }, h('button', { class: 'btn g', onclick: () => go('dashboard') }, 'Dashboard'), h('button', { class: 'btn', onclick: logout }, 'Logout'))));
}
async function render() {
  if (!localStorage.token) return loginView();
  try { if (!me) await refresh(); } catch (e) { return localStorage.token ? showError(e) : loginView(); }
  const v = { dashboard: dashboardView, assessments: assessmentsView, profile: profileView, skills: skillsView, gap: gapView, test: testView, career: careerView }[view] || dashboardView;
  try { await v(); } catch (e) { showError(e); }
}
render();
