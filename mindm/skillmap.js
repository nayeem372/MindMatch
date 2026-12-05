// Skill synonyms: every alias counts as ONE skill. Used by the CV reader and by "extra skills".
const SYN = {
  'SQL': ['mysql', 'postgresql', 'postgres', 'sqlite', 'sql server', 't-sql', 'mariadb'],
  'Excel and Spreadsheets': ['excel', 'ms excel', 'spreadsheet', 'spreadsheets', 'google sheets'],
  'Statistics': ['statistical analysis', 'maths and statistics', 'probability', 'hypothesis testing'],
  'Data Visualization': ['data visualisation', 'data viz', 'tableau', 'power bi', 'matplotlib', 'dashboards'],
  'Python': ['python3', 'pandas', 'numpy'],
  'Communication': ['public speaking', 'presentation skills', 'presentations', 'report writing'],
  'Business Understanding': ['business analysis', 'domain knowledge'],
  'Machine Learning': ['ml', 'scikit-learn', 'sklearn', 'predictive modelling', 'predictive modeling'],
  'Data Handling': ['data cleaning', 'data preprocessing', 'data wrangling', 'etl'],
  'Deep Learning': ['neural network', 'neural networks', 'tensorflow', 'pytorch', 'keras', 'cnn'],
  'Software Engineering': ['software development', 'oop', 'object oriented programming', 'agile', 'scrum'],
  'MLOps': ['model deployment', 'mlflow', 'kubeflow'],
  'User Research': ['ux research', 'user interviews', 'user testing', 'surveys'],
  'Wireframing': ['wireframes', 'wireframe'],
  'Prototyping': ['prototype', 'prototypes', 'mockups', 'mockup'],
  'Visual Design': ['ui design', 'graphic design', 'typography', 'colour theory', 'color theory'],
  'Usability Testing': ['usability', 'a/b testing', 'heuristic evaluation'],
  'Design Tools': ['figma', 'adobe xd', 'sketch', 'photoshop', 'illustrator'],
  'HTML and CSS': ['html', 'css', 'html5', 'css3', 'sass', 'bootstrap', 'tailwind'],
  'JavaScript': ['js', 'ecmascript', 'es6', 'typescript', 'node.js', 'nodejs', 'react', 'vue', 'angular'],
  'Responsive Design': ['responsive', 'mobile-first', 'mobile first', 'media queries'],
  'Backend and APIs': ['rest api', 'rest apis', 'restful', 'api', 'apis', 'express', 'backend', 'back-end', 'django', 'flask', 'spring boot'],
  'Databases': ['database', 'dbms', 'mongodb', 'database design', 'nosql'],
  'Git': ['github', 'gitlab', 'version control', 'source control'],
  'Testing': ['unit testing', 'unit tests', 'jest', 'junit', 'pytest', 'qa', 'test automation'],
  'Programming': ['coding', 'java', 'c++', 'c#', 'c programming', 'algorithms'],
  'Data Structures': ['data structure', 'dsa', 'linked list', 'trees and graphs'],
  'Problem Solving': ['competitive programming', 'leetcode', 'codeforces', 'problem-solving'],
  'System Design': ['software architecture', 'system architecture', 'microservices'],
  'Networking': ['computer networks', 'tcp/ip', 'tcp ip', 'cisco', 'ccna', 'network security'],
  'Security Fundamentals': ['cybersecurity', 'cyber security', 'information security', 'infosec', 'owasp'],
  'Linux': ['ubuntu', 'unix', 'bash', 'shell'],
  'Threat Analysis': ['threat modelling', 'threat modeling', 'threat intelligence', 'risk assessment', 'penetration testing', 'pentest'],
  'Scripting': ['shell scripting', 'bash scripting', 'powershell', 'automation scripts'],
  'Incident Response': ['incident handling', 'soc', 'siem', 'forensics'],
  'Cryptography': ['encryption', 'cryptographic', 'pki', 'tls']
};
// A few common skills that are not in any career, offered as "extra skills" from a CV.
const EXTRA_KNOWN = ['Docker', 'AWS', 'Azure', 'Kubernetes', 'Java', 'C++', 'C#', 'PHP', 'R', 'Photoshop', 'Project Management', 'Leadership', 'Teamwork'];

const norm = s => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim();
const ALIAS = new Map();
for (const [canon, list] of Object.entries(SYN)) { ALIAS.set(norm(canon), canon); list.forEach(a => ALIAS.set(norm(a), canon)); }
// canon('JS') -> 'JavaScript'; unknown names are returned trimmed
const canon = name => ALIAS.get(norm(name)) || String(name || '').trim();
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const has = (text, term) => new RegExp('(^|[^a-z0-9+#])' + esc(term) + '(?![a-z0-9+#])', 'g');

// Read skill names out of CV text. Returns { skills: [{name, mentions, level}], extras: [names] }
function readCv(text, catalog) {
  const t = norm(text), found = [];
  for (const name of catalog) {
    const terms = [name, ...(SYN[name] || [])];
    let mentions = 0;
    terms.forEach(x => { mentions += (t.match(has(t, norm(x))) || []).length; });
    if (mentions) found.push({ name, mentions, level: mentions >= 4 ? 3 : mentions >= 2 ? 2 : 1 });
  }
  const known = new Set(catalog.map(norm)), extras = [];
  EXTRA_KNOWN.forEach(x => { if (!known.has(norm(x)) && has(t, norm(x)).test(t)) extras.push(x); });
  return { skills: found, extras };
}
module.exports = { canon, readCv, norm };
