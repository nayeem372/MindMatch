require('dotenv').config();
const express = require('express'), mysql = require('mysql2/promise'), bcrypt = require('bcryptjs'), jwt = require('jsonwebtoken'), path = require('path');
const QUIZ = require('./quiz'), { canon, readCv } = require('./skillmap');
const SECRET = process.env.JWT_SECRET;
if (!SECRET) { console.error('Missing JWT_SECRET. Add it to .env (see .env.example).'); process.exit(1); }
const db = mysql.createPool({ host: process.env.DB_HOST || 'localhost', user: process.env.DB_USER || 'root', password: process.env.DB_PASSWORD || '', database: process.env.DB_NAME || 'mindm' });
const app = express();
app.use(express.json({ limit: '1mb' }));
app.use(express.static(path.join(__dirname, 'public')));

const J = v => (typeof v === 'string' ? JSON.parse(v) : v); // MariaDB (XAMPP) returns JSON as text
const wrap = f => (q, s) => f(q, s).catch(e => { console.error(e); s.status(500).json({ error: 'Server error' }); });
const auth = (q, s, next) => { try { q.uid = jwt.verify((q.headers.authorization || '').slice(7), SECRET).id; next(); } catch { s.status(401).json({ error: 'Please log in again' }); } };
const tok = id => jwt.sign({ id }, SECRET, { expiresIn: '7d' });
const bad = (s, msg, code = 400) => s.status(code).json({ error: msg });

/* ---------- Sign up / log in ---------- */
app.post('/api/register', wrap(async (q, s) => {
  let { name, email, password } = q.body || {};
  if (!name || !/^\S+@\S+\.\S+$/.test(email || '') || (password || '').length < 8) return bad(s, 'Enter your name, a valid email and a password of at least 8 characters.');
  email = email.toLowerCase();
  const [ex] = await db.query('SELECT id FROM users WHERE email=?', [email]);
  if (ex.length) return bad(s, 'This email is already registered.', 409);
  const [r] = await db.query('INSERT INTO users(name,email,password_hash) VALUES(?,?,?)', [name.trim(), email, await bcrypt.hash(password, 10)]);
  s.json({ token: tok(r.insertId) });
}));
app.post('/api/login', wrap(async (q, s) => {
  const { email, password } = q.body || {};
  const [[u]] = await db.query('SELECT id,password_hash FROM users WHERE email=?', [(email || '').toLowerCase()]);
  if (!u || !(await bcrypt.compare(password || '', u.password_hash))) return bad(s, 'Wrong email or password.', 401);
  s.json({ token: tok(u.id) });
}));

/* ---------- Feature 3: Gap analysis ---------- */
const LV = ['None', 'Beginner', 'Intermediate', 'Advanced'];
async function gapFor(uid) {
  const [[u]] = await db.query('SELECT u.career_id,c.name career FROM users u LEFT JOIN careers c ON c.id=u.career_id WHERE u.id=?', [uid]);
  const empty = { career: null, skills: [], categories: [], readiness: null, rated: 0, total: 0, counts: { matched: 0, gap: 0, missing: 0 }, top: [], projected: null };
  if (!u || !u.career_id) return empty;
  const [rows] = await db.query(`SELECT s.id,s.name,cs.category,cs.required,cs.importance,cs.core,us.level,us.source FROM career_skills cs JOIN skills s ON s.id=cs.skill_id
    LEFT JOIN user_skills us ON us.skill_id=s.id AND us.user_id=? WHERE cs.career_id=? ORDER BY cs.core DESC,FIELD(cs.importance,'High','Medium'),s.name`, [uid, u.career_id]);
  const skills = rows.map(r => {
    const level = r.level == null ? 0 : r.level, gap = Math.max(0, r.required - level);
    const status = gap === 0 ? 'Matched' : level > 0 ? 'Gap' : 'Missing';
    // Step 4: priority from importance (High=2, Medium=1) and gap size (2+ levels=2, 1 level=1). 3 or more points = High.
    const points = status === 'Matched' ? 0 : (r.importance === 'High' ? 2 : 1) + (gap >= 2 ? 2 : 1);
    return { id: r.id, name: r.name, category: r.category, required: r.required, importance: r.importance, core: !!r.core, level, rated: r.level != null, source: r.source || null,
      gap, status, points, priority: status === 'Matched' ? null : points >= 3 ? 'High' : 'Medium' };
  });
  const core = skills.filter(x => x.core), matched = core.filter(x => x.status === 'Matched').length;
  const pct = (a, b) => (b ? Math.round(100 * a / b) : 0);
  const cats = [...new Set(core.map(x => x.category))].map(c => { const l = core.filter(x => x.category === c), m = l.filter(x => x.status === 'Matched').length; return { name: c, matched: m, total: l.length, readiness: pct(m, l.length) }; });
  const open = core.filter(x => x.priority === 'High').sort((a, b) => b.points - a.points || b.gap - a.gap);
  return { career: u.career, career_id: u.career_id, skills, categories: cats, rated: skills.filter(x => x.rated).length, total: skills.length, coreTotal: core.length, coreMatched: matched,
    readiness: pct(matched, core.length), counts: { matched: skills.filter(x => x.status === 'Matched').length, gap: skills.filter(x => x.status === 'Gap').length, missing: skills.filter(x => x.status === 'Missing').length },
    top: open.slice(0, 3).map(x => x.name), projected: pct(matched + open.length, core.length), topCount: open.length };
}
app.get('/api/gap', auth, wrap(async (q, s) => s.json(await gapFor(q.uid))));

/* ---------- Profile and dashboard ---------- */
const TESTS = ['interest', 'personality', 'strengths'];
app.get('/api/me', auth, wrap(async (q, s) => {
  const [[u]] = await db.query('SELECT u.id,u.name,u.email,u.career_id,u.phone,u.university,u.department,u.study_year,u.cgpa,c.name career FROM users u LEFT JOIN careers c ON c.id=u.career_id WHERE u.id=?', [q.uid]);
  if (!u) return bad(s, 'Please log in again', 401);
  const [a] = await db.query('SELECT test,result FROM assessments WHERE user_id=?', [q.uid]);
  const [p] = await db.query('SELECT q.test,COUNT(*) n FROM answers a JOIN questions q ON q.id=a.question_id WHERE a.user_id=? GROUP BY q.test', [q.uid]);
  const [t] = await db.query('SELECT test,COUNT(*) n FROM questions GROUP BY test');
  u.assessments = Object.fromEntries(a.map(x => [x.test, J(x.result)]));
  u.progress = Object.fromEntries(p.map(x => [x.test, x.n]));
  u.totals = Object.fromEntries(t.map(x => [x.test, x.n]));
  // Assessment status shown on the Dashboard: not started, in progress, completed
  u.status = Object.fromEntries(TESTS.map(k => [k, u.assessments[k] ? 'completed' : (u.progress[k] || 0) > 0 ? 'in progress' : 'not started']));
  const done = TESTS.filter(k => u.assessments[k]).length;
  u.overall = done === TESTS.length ? 'completed' : done || Object.keys(u.progress).length ? 'in progress' : 'not started';
  const g = await gapFor(q.uid);
  u.skillSummary = { readiness: g.readiness, rated: g.rated, total: g.total };
  s.json(u);
}));
app.put('/api/me', auth, wrap(async (q, s) => {
  const b = q.body || {}, txt = (v, n) => (v == null || String(v).trim() === '' ? null : String(v).trim().slice(0, n));
  const name = txt(b.name, 80); if (!name) return bad(s, 'Name cannot be empty.');
  let cgpa = b.cgpa === '' || b.cgpa == null ? null : Number(b.cgpa);
  if (cgpa != null && !(cgpa >= 0 && cgpa <= 4)) return bad(s, 'CGPA must be between 0 and 4.');
  await db.query('UPDATE users SET name=?,phone=?,university=?,department=?,study_year=?,cgpa=? WHERE id=?', [name, txt(b.phone, 30), txt(b.university, 120), txt(b.department, 80), txt(b.study_year, 20), cgpa, q.uid]);
  s.json({ ok: true });
}));

/* ---------- Feature 1: Assessment and evaluation ---------- */
const LABELS = {
  personality: { O: 'Openness', C: 'Conscientious', E: 'Extraversion', A: 'Agreeable', N: 'Calmness' },
  interest: { R: 'Realistic', I: 'Investigative', A: 'Artistic', S: 'Social', E: 'Enterprising', C: 'Conventional' },
  strengths: { A: 'Analysis', R: 'Research', C: 'Creativity', M: 'Communication', T: 'Teamwork', P: 'Presenting', V: 'Videos', W: 'Reading', H: 'Practice' }
};
const TYPES = { O: 'Analytical Thinker', C: 'Organised Achiever', E: 'Social Connector', A: 'Supportive Collaborator', N: 'Calm Problem Solver' };
app.get('/api/questions/:test', auth, wrap(async (q, s) => {
  if (!LABELS[q.params.test]) return bad(s, 'Unknown test', 404);
  const [rows] = await db.query('SELECT q.id,q.text,a.value FROM questions q LEFT JOIN answers a ON a.question_id=q.id AND a.user_id=? WHERE q.test=? ORDER BY q.id', [q.uid, q.params.test]);
  s.json(rows);
}));
app.put('/api/answers', auth, wrap(async (q, s) => {   // Step 2: save the answers (also lets the student leave and continue later)
  const { question_id, value } = q.body || {};
  if (!(value >= 1 && value <= 5)) return bad(s, 'Invalid answer');
  await db.query('INSERT INTO answers(user_id,question_id,value) VALUES(?,?,?) ON DUPLICATE KEY UPDATE value=VALUES(value)', [q.uid, question_id, value]);
  s.json({ ok: true });
}));
app.post('/api/assessments/:test', auth, wrap(async (q, s) => {
  const test = q.params.test, L = LABELS[test];
  if (!L) return bad(s, 'Unknown test', 404);
  const [rows] = await db.query('SELECT q.trait,a.value FROM answers a JOIN questions q ON q.id=a.question_id WHERE a.user_id=? AND q.test=?', [q.uid, test]);
  const [[t]] = await db.query('SELECT COUNT(*) n FROM questions WHERE test=?', [test]);
  if (rows.length < t.n) return bad(s, `Please answer all questions first (${rows.length} of ${t.n} answered).`);   // Step 1: required questions
  const sum = {}, cnt = {};
  rows.forEach(r => { sum[r.trait] = (sum[r.trait] || 0) + r.value; cnt[r.trait] = (cnt[r.trait] || 0) + 1; });
  const traits = {};
  for (const k in sum) traits[k] = Math.round(((sum[k] - cnt[k]) / (4 * cnt[k])) * 100);   // Step 3: rule-based scoring, 0-100 per trait
  const rank = keys => keys.sort((a, b) => traits[b] - traits[a]);
  const result = { traits, labels: Object.fromEntries(Object.keys(traits).map(k => [k, L[k]])), method: 'rule-based', note: 'Rule-based result calculated from your answers (sample scoring, not a clinical test).', insights: [] };
  if (test === 'personality') { const r = rank(Object.keys(traits)); result.type = TYPES[r[0]]; result.insights.push(`Your strongest trait is ${L[r[0]]}, so you may suit work that rewards it.`, `${L[r[r.length - 1]]} scored lowest. This is an area you can build with practice.`); }
  if (test === 'interest') { const r = rank(Object.keys(traits)); result.top = L[r[0]]; result.insights.push(`You enjoy ${L[r[0]].toLowerCase()} activities most, followed by ${L[r[1]].toLowerCase()}.`); }
  if (test === 'strengths') {
    const st = rank('ARCMTP'.split(''));
    result.strengths = st.slice(0, 3).map(k => L[k]); result.develop = st.slice(-3).map(k => L[k]); result.learning = L[rank(['V', 'W', 'H'])[0]];
    result.insights.push(`You learn best through ${result.learning === 'Videos' ? 'videos and demonstrations' : result.learning === 'Reading' ? 'reading' : 'hands-on practice'}.`, `Top strengths: ${result.strengths.join(', ')}.`);
  }
  await db.query('INSERT INTO assessments(user_id,test,result) VALUES(?,?,?) ON DUPLICATE KEY UPDATE result=VALUES(result),completed_at=NOW()', [q.uid, test, JSON.stringify(result)]);   // Step 5: build the profile
  await db.query('DELETE FROM career_suggestions WHERE user_id=?', [q.uid]);   // profile changed, so old AI suggestions are out of date
  s.json(result);
}));

/* ---------- Feature 2: Career suggest (AI) ---------- */
async function matchFor(uid) {
  const [c] = await db.query('SELECT id,name,field,description,ideal,ideal_interest FROM careers');
  const [a] = await db.query('SELECT test,result FROM assessments WHERE user_id=?', [uid]);
  const mine = Object.fromEntries(a.map(x => [x.test, J(x.result)]));
  const dist = (ideal, t) => 100 - Object.keys(ideal).reduce((n, k) => n + Math.abs(ideal[k] - (t[k] || 0)), 0) / Object.keys(ideal).length;
  const [cnt] = await db.query('SELECT career_id,COUNT(*) n,SUM(core) core FROM career_skills GROUP BY career_id');
  const cm = Object.fromEntries(cnt.map(x => [x.career_id, x]));
  const out = c.map(x => {
    const parts = [];
    if (mine.personality) parts.push(dist(J(x.ideal), mine.personality.traits));
    if (mine.interest) parts.push(dist(J(x.ideal_interest), mine.interest.traits));
    return { id: x.id, name: x.name, field: x.field, description: x.description, skills_count: (cm[x.id] || {}).n || 0, core_count: Number((cm[x.id] || {}).core || 0), rule: parts.length ? Math.round(parts.reduce((p, v) => p + v) / parts.length) : null };
  });
  return { list: out, mine };
}
const ruleReason = (c, mine) => {
  const bits = [];
  if (mine.interest) bits.push(`your top interest (${mine.interest.top}) fits ${c.field.toLowerCase()} work`);
  if (mine.personality) bits.push(`your ${mine.personality.type.toLowerCase()} style matches what this role asks for`);
  return bits.length ? 'This career fits because ' + bits.join(' and ') + '.' : 'Complete the assessments to see why this career fits you.';
};
async function askAI(mine, careers, extra) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return null;
  const prompt = `You are a careful career counsellor for university students. Student profile (scores 0-100):
${JSON.stringify({ personality: mine.personality && mine.personality.traits, personalityType: mine.personality && mine.personality.type, interests: mine.interest && mine.interest.traits, topInterest: mine.interest && mine.interest.top, strengths: mine.strengths && mine.strengths.strengths, learningStyle: mine.strengths && mine.strengths.learning, department: extra.department })}
Careers (id, name, short description, core skills): ${JSON.stringify(careers.map(c => ({ id: c.id, name: c.name, about: c.description, skills: c.skillNames })))}
For EVERY career return how well it fits this student as a match percentage from 0 to 100, one or two plain sentences on why it fits (mention the student's own results), and a short comma-separated list of 2-3 skills they may need to develop. You only suggest. The student decides.
Reply with JSON only, no markdown: [{"id":1,"match":80,"reason":"...","develop":"SQL, Statistics"}]`;
  const r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', signal: AbortSignal.timeout(30000),
    headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5', max_tokens: 1500, messages: [{ role: 'user', content: prompt }] }) });
  if (!r.ok) throw new Error('AI API ' + r.status);
  const d = await r.json(), text = (d.content || []).map(x => x.text || '').join('').replace(/```json|```/g, '').trim();
  const arr = JSON.parse(text.slice(text.indexOf('['), text.lastIndexOf(']') + 1));
  return Object.fromEntries(arr.map(x => [x.id, { match: Math.max(0, Math.min(100, Math.round(Number(x.match)))), reason: String(x.reason || '').slice(0, 580), develop: String(x.develop || '').slice(0, 290) }]));
}
// Student list: search text + field filter. Uses saved AI suggestions when they exist, otherwise the rule-based match.
app.get('/api/careers', auth, wrap(async (q, s) => {
  const { list, mine } = await matchFor(q.uid);
  const [sg] = await db.query('SELECT career_id,match_pct,reason,develop,method FROM career_suggestions WHERE user_id=?', [q.uid]);
  const sm = Object.fromEntries(sg.map(x => [x.career_id, x]));
  const term = String(q.query.q || '').toLowerCase(), field = q.query.field || '';
  const out = list.filter(c => (!field || c.field === field) && (!term || (c.name + ' ' + c.field + ' ' + c.description).toLowerCase().includes(term))).map(c => {
    const g = sm[c.id];
    return { ...c, match: g ? g.match_pct : c.rule, reason: g ? g.reason : ruleReason(c, mine), develop: g ? g.develop : '', method: g ? g.method : c.rule == null ? null : 'rule-based' };
  }).sort((a, b) => (b.match || 0) - (a.match || 0));
  s.json({ careers: out, fields: [...new Set(list.map(c => c.field))], assessed: !!(mine.personality || mine.interest), suggested: sg.length > 0 });
}));
app.post('/api/careers/suggest', auth, wrap(async (q, s) => {
  const { list, mine } = await matchFor(q.uid);
  if (!mine.personality && !mine.interest) return bad(s, 'Complete the Interest or Personality test first so suggestions can be based on your profile.');
  const [sk] = await db.query('SELECT cs.career_id,s.name FROM career_skills cs JOIN skills s ON s.id=cs.skill_id WHERE cs.core=1');
  list.forEach(c => { c.skillNames = sk.filter(x => x.career_id === c.id).map(x => x.name); });
  const [[u]] = await db.query('SELECT department FROM users WHERE id=?', [q.uid]);
  let ai = null, note = '';
  try { ai = await askAI(mine, list, { department: u.department }); if (!ai) note = 'No AI key found in .env, so rule-based suggestions were used.'; }
  catch (e) { console.error('AI suggest failed:', e.message); note = 'The AI service could not be reached, so rule-based suggestions were used.'; }
  await db.query('DELETE FROM career_suggestions WHERE user_id=?', [q.uid]);
  for (const c of list) {
    const g = ai && ai[c.id];
    // Match Percentage: blend of the rule-based score and the AI score (kept separate from Career Readiness)
    const match = g ? (c.rule == null ? g.match : Math.round((c.rule + g.match) / 2)) : c.rule == null ? 0 : c.rule;
    const develop = g ? g.develop : c.skillNames.slice(0, 3).join(', ');
    await db.query('INSERT INTO career_suggestions(user_id,career_id,match_pct,reason,develop,method) VALUES(?,?,?,?,?,?)', [q.uid, c.id, match, g ? g.reason : ruleReason(c, mine), develop, g ? 'ai' : 'rule-based']);
  }
  s.json({ ok: true, method: ai ? 'ai' : 'rule-based', note });
}));
app.get('/api/careers/:id', auth, wrap(async (q, s) => {   // career details with required skills
  const [[c]] = await db.query('SELECT id,name,field,description FROM careers WHERE id=?', [q.params.id]);
  if (!c) return bad(s, 'Career not found', 404);
  const [sk] = await db.query('SELECT s.name,cs.category,cs.required,cs.importance,cs.core FROM career_skills cs JOIN skills s ON s.id=cs.skill_id WHERE cs.career_id=? ORDER BY cs.core DESC,s.name', [c.id]);
  c.skills = sk.map(x => ({ ...x, core: !!x.core, requiredName: LV[x.required] }));
  s.json(c);
}));
app.put('/api/career-goal', auth, wrap(async (q, s) => {   // Step 5: only the student sets the goal
  const [[c]] = await db.query('SELECT id FROM careers WHERE id=?', [(q.body || {}).career_id]);
  if (!c) return bad(s, 'Career not found', 404);
  await db.query('UPDATE users SET career_id=? WHERE id=?', [c.id, q.uid]);
  s.json({ ok: true });
}));

/* ---------- Feature 4: Skill evaluation ---------- */
async function extrasFor(uid) { const [r] = await db.query('SELECT id,name,level,source FROM user_extra_skills WHERE user_id=? ORDER BY name', [uid]); return r; }
app.get('/api/skills', auth, wrap(async (q, s) => {
  const g = await gapFor(q.uid);
  s.json({ career: g.career, skills: g.skills.map(x => ({ id: x.id, name: x.name, category: x.category, required: x.required, core: x.core, level: x.rated ? x.level : null, source: x.source })), extras: await extrasFor(q.uid) });
}));
async function mine(uid, skillId) {
  const [ok] = await db.query('SELECT 1 FROM career_skills cs JOIN users u ON u.career_id=cs.career_id WHERE cs.skill_id=? AND u.id=?', [skillId, uid]);
  return ok.length > 0;
}
// Manual rating, or a CV suggestion the student confirmed (source = 'manual' | 'cv')
app.put('/api/skills', auth, wrap(async (q, s) => {
  const { skill_id, level } = q.body || {}, source = (q.body || {}).source === 'cv' ? 'cv' : 'manual';
  if (!(Number.isInteger(level) && level >= 0 && level <= 3)) return bad(s, 'Invalid level');
  if (!(await mine(q.uid, skill_id))) return bad(s, 'That skill is not part of your career goal');
  await db.query('INSERT INTO user_skills(user_id,skill_id,level,source) VALUES(?,?,?,?) ON DUPLICATE KEY UPDATE level=VALUES(level),source=VALUES(source)', [q.uid, skill_id, level, source]);
  s.json({ ok: true });
}));
// Step 1 and 2: read skills from CV text as suggestions. Synonyms are treated as one skill. Nothing is saved here.
app.post('/api/skills/cv', auth, wrap(async (q, s) => {
  const text = String((q.body || {}).text || '');
  if (text.trim().length < 20) return bad(s, 'We could not read any text from that PDF. Rate your skills manually instead.');
  const g = await gapFor(q.uid);
  if (!g.career) return bad(s, 'Choose a career goal first.');
  const r = readCv(text, g.skills.map(x => x.name));
  const byName = Object.fromEntries(g.skills.map(x => [x.name, x]));
  s.json({ suggestions: r.skills.map(x => ({ skill_id: byName[x.name].id, name: x.name, level: x.level, current: byName[x.name].rated ? byName[x.name].level : null })), extras: r.extras });
}));
// Student-added extra skills. A name that is a synonym of a career skill (e.g. "JS") is merged into that skill instead.
app.post('/api/skills/extra', auth, wrap(async (q, s) => {
  const { name, level } = q.body || {}, source = (q.body || {}).source === 'cv' ? 'cv' : 'manual', clean = canon(name).slice(0, 60);
  if (!clean || !(Number.isInteger(level) && level >= 0 && level <= 3)) return bad(s, 'Enter a skill name and a level.');
  const [[hit]] = await db.query('SELECT id FROM skills WHERE name=?', [clean]);
  if (hit && (await mine(q.uid, hit.id))) {
    await db.query('INSERT INTO user_skills(user_id,skill_id,level,source) VALUES(?,?,?,?) ON DUPLICATE KEY UPDATE level=VALUES(level),source=VALUES(source)', [q.uid, hit.id, level, source]);
    return s.json({ merged: clean });
  }
  await db.query('INSERT INTO user_extra_skills(user_id,name,level,source) VALUES(?,?,?,?) ON DUPLICATE KEY UPDATE level=VALUES(level),source=VALUES(source)', [q.uid, clean, level, source]);
  s.json({ ok: true });
}));
app.delete('/api/skills/extra/:id', auth, wrap(async (q, s) => { await db.query('DELETE FROM user_extra_skills WHERE id=? AND user_id=?', [q.params.id, q.uid]); s.json({ ok: true }); }));

// Skill validation quiz. Options are shuffled; the correct answer never leaves the server.
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
app.get('/api/quiz/:skillId', auth, wrap(async (q, s) => {
  const [[sk]] = await db.query('SELECT id,name FROM skills WHERE id=?', [q.params.skillId]);
  if (!sk || !QUIZ[sk.name] || !(await mine(q.uid, sk.id))) return bad(s, 'No quiz for this skill.', 404);
  s.json({ skill: sk.name, questions: QUIZ[sk.name].map(x => ({ q: x[0], options: shuffle(x[1]) })) });
}));
app.post('/api/quiz/:skillId', auth, wrap(async (q, s) => {   // Step 3 and 4: score the quiz, map the score to a suggested level
  const [[sk]] = await db.query('SELECT id,name FROM skills WHERE id=?', [q.params.skillId]);
  if (!sk || !QUIZ[sk.name] || !(await mine(q.uid, sk.id))) return bad(s, 'No quiz for this skill.', 404);
  const ans = (q.body || {}).answers;
  if (!Array.isArray(ans) || ans.length !== QUIZ[sk.name].length) return bad(s, 'Please answer every question.');
  const score = QUIZ[sk.name].reduce((n, x, i) => n + (ans[i] === x[1][x[2]] ? 1 : 0), 0), suggested = score;   // 0 right = None ... 3 right = Advanced
  await db.query('INSERT INTO user_skills(user_id,skill_id,level,source,quiz_score,suggested_level) VALUES(?,?,NULL,"manual",?,?) ON DUPLICATE KEY UPDATE quiz_score=VALUES(quiz_score),suggested_level=VALUES(suggested_level)', [q.uid, sk.id, score, suggested]);
  const [[cur]] = await db.query('SELECT level FROM user_skills WHERE user_id=? AND skill_id=?', [q.uid, sk.id]);
  s.json({ score, total: QUIZ[sk.name].length, suggested, current: cur.level });
}));
// Step 5: the student accepts the suggested level or keeps their own rating
app.post('/api/quiz/:skillId/accept', auth, wrap(async (q, s) => {
  const [[r]] = await db.query('SELECT suggested_level FROM user_skills WHERE user_id=? AND skill_id=?', [q.uid, q.params.skillId]);
  if (!r || r.suggested_level == null) return bad(s, 'Take the quiz first.');
  await db.query('UPDATE user_skills SET level=suggested_level,source="quiz" WHERE user_id=? AND skill_id=?', [q.uid, q.params.skillId]);
  s.json({ ok: true });
}));
app.get('/api/quiz-scores', auth, wrap(async (q, s) => { const [r] = await db.query('SELECT skill_id,quiz_score,suggested_level FROM user_skills WHERE user_id=? AND quiz_score IS NOT NULL', [q.uid]); s.json(r); }));

app.listen(process.env.PORT || 3000, () => console.log('MindMatch running at http://localhost:' + (process.env.PORT || 3000)));
