# MindMatch AI - Career Gap (Update 2)

Stack: HTML, CSS, JavaScript (DOM), Node/Express REST API, MySQL/MariaDB.

## Run it
1. Start MySQL (XAMPP), open phpMyAdmin and import `schema.sql` (it rebuilds the `mindm` database).
2. `.env` holds your database settings. For AI career suggestions, paste a key into `ANTHROPIC_API_KEY`.
   No key = the app still works with rule-based suggestions.
3. `npm install` then `npm start`, open http://localhost:3000

## Features (from the table)
| Feature | Where | What it does |
|---|---|---|
| 1 Assessment and evaluation | Assessment and Evaluation, My Profile | Interest, personality, strengths and learning style tests. Checks all questions are answered, saves answers as you go, scores with rules, labels results "Rule-based", builds the profile with strengths, areas to improve and insights. Status: not started / in progress / completed. Personal and academic details are editable in My Profile. |
| 2 Career suggest | Career Suggest | AI writes the match percentage reason and skills to develop (blended with a rule-based match). Search text and field filter, career details with required skills. The student saves the goal, the system never does. Match percentage is separate from Career Readiness. |
| 3 Gap analysis | Gap Analysis | Each skill is Matched, Gap or Missing. Career Readiness = matched core skills / total core skills x 100, overall and per category. Priority High or Medium from importance and gap size. Top Priority box with projected readiness. |
| 4 Skill evaluation | Skill Evaluation | Ratings None / Beginner / Intermediate / Advanced, optional PDF CV (suggestions the student confirms), synonyms count as one skill, 3-question quiz per skill with a suggested level the student accepts or ignores, extra skills. Each rating shows its source: manual, CV or quiz. |

Priority rule: importance High = 2 points, Medium = 1; gap of 2+ levels = 2 points, 1 level = 1. 3 or more points = High.
Quiz score to level: 0 right = None, 1 = Beginner, 2 = Intermediate, 3 = Advanced.

## Files
- `server.js` REST API, `schema.sql` database, `quiz.js` quiz bank, `skillmap.js` skill synonyms and CV reader
- `public/` the web app (`app.js`, `style.css`, `index.html`)
