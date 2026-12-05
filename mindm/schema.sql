

CREATE TABLE careers(
  id INT AUTO_INCREMENT PRIMARY KEY, name VARCHAR(80) NOT NULL, field VARCHAR(40) NOT NULL, description VARCHAR(400) NOT NULL,
  ideal JSON NOT NULL, ideal_interest JSON NOT NULL);

CREATE TABLE users(
  id INT AUTO_INCREMENT PRIMARY KEY, name VARCHAR(80) NOT NULL, email VARCHAR(120) NOT NULL UNIQUE, password_hash VARCHAR(100) NOT NULL,
  career_id INT NULL, phone VARCHAR(30) NULL, university VARCHAR(120) NULL, department VARCHAR(80) NULL, study_year VARCHAR(20) NULL, cgpa DECIMAL(3,2) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY(career_id) REFERENCES careers(id) ON DELETE SET NULL);

CREATE TABLE questions(id INT AUTO_INCREMENT PRIMARY KEY, test VARCHAR(20) NOT NULL DEFAULT 'personality', trait CHAR(1) NOT NULL, text VARCHAR(255) NOT NULL);
CREATE TABLE answers(user_id INT NOT NULL, question_id INT NOT NULL, value TINYINT NOT NULL, PRIMARY KEY(user_id,question_id),
  FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE, FOREIGN KEY(question_id) REFERENCES questions(id));
CREATE TABLE assessments(user_id INT NOT NULL, test VARCHAR(20) NOT NULL, result JSON NOT NULL, completed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY(user_id,test), FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE);

-- Skill catalogue, and the core skills each career needs
CREATE TABLE skills(id INT AUTO_INCREMENT PRIMARY KEY, name VARCHAR(60) NOT NULL UNIQUE);
CREATE TABLE career_skills(
  career_id INT NOT NULL, skill_id INT NOT NULL, category VARCHAR(30) NOT NULL, required TINYINT NOT NULL,   -- 1 Beginner, 2 Intermediate, 3 Advanced
  importance ENUM('High','Medium') NOT NULL, core TINYINT NOT NULL DEFAULT 1,
  PRIMARY KEY(career_id,skill_id), FOREIGN KEY(career_id) REFERENCES careers(id) ON DELETE CASCADE, FOREIGN KEY(skill_id) REFERENCES skills(id) ON DELETE CASCADE);

-- Student skill ratings. level: 0 None, 1 Beginner, 2 Intermediate, 3 Advanced. source says where the rating came from.
CREATE TABLE user_skills(
  user_id INT NOT NULL, skill_id INT NOT NULL, level TINYINT NULL, source ENUM('manual','cv','quiz') NOT NULL DEFAULT 'manual',
  quiz_score TINYINT NULL, suggested_level TINYINT NULL, PRIMARY KEY(user_id,skill_id),
  FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE, FOREIGN KEY(skill_id) REFERENCES skills(id) ON DELETE CASCADE);
CREATE TABLE user_extra_skills(
  id INT AUTO_INCREMENT PRIMARY KEY, user_id INT NOT NULL, name VARCHAR(60) NOT NULL, level TINYINT NOT NULL, source ENUM('manual','cv') NOT NULL DEFAULT 'manual',
  UNIQUE(user_id,name), FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE);

-- Saved AI career suggestions (match percentage is separate from career readiness)
CREATE TABLE career_suggestions(
  user_id INT NOT NULL, career_id INT NOT NULL, match_pct TINYINT NOT NULL, reason VARCHAR(600) NOT NULL, develop VARCHAR(300) NOT NULL, method VARCHAR(20) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(user_id,career_id),
  FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE, FOREIGN KEY(career_id) REFERENCES careers(id) ON DELETE CASCADE);

INSERT INTO careers(name,field,description,ideal,ideal_interest) VALUES
('Data Analyst','Data','Turn raw data into insight with SQL, spreadsheets and charts, and explain the findings to decision makers.','{"O":80,"C":75,"E":45,"A":60,"N":60}','{"R":40,"I":90,"A":35,"S":35,"E":40,"C":70}'),
('ML Engineer','Data','Build, train and ship machine learning models that learn from data.','{"O":85,"C":70,"E":40,"A":50,"N":60}','{"R":50,"I":95,"A":40,"S":25,"E":40,"C":55}'),
('UI/UX Designer','Design','Research users and design interfaces that are easy, useful and good to look at.','{"O":90,"C":60,"E":55,"A":70,"N":55}','{"R":30,"I":55,"A":95,"S":60,"E":45,"C":35}'),
('Web Developer','Software','Build websites and web apps, from the screen the user sees to the server behind it.','{"O":70,"C":70,"E":50,"A":55,"N":60}','{"R":50,"I":75,"A":60,"S":35,"E":40,"C":55}'),
('Software Engineer','Software','Design and write reliable software, and solve problems with clean code and good structure.','{"O":70,"C":80,"E":40,"A":55,"N":65}','{"R":55,"I":85,"A":40,"S":30,"E":40,"C":60}'),
('Cybersecurity Analyst','Security','Protect systems and data by finding threats, closing weaknesses and responding to incidents.','{"O":65,"C":85,"E":35,"A":50,"N":75}','{"R":65,"I":85,"A":30,"S":30,"E":50,"C":70}');

INSERT INTO skills(name) VALUES ('SQL'),('Excel and Spreadsheets'),('Statistics'),('Data Visualization'),('Python'),('Communication'),('Business Understanding'),
('Machine Learning'),('Data Handling'),('Deep Learning'),('Software Engineering'),('MLOps'),('User Research'),('Wireframing'),('Prototyping'),('Visual Design'),
('Usability Testing'),('Design Tools'),('HTML and CSS'),('JavaScript'),('Responsive Design'),('Backend and APIs'),('Databases'),('Git'),('Testing'),('Programming'),
('Data Structures'),('Problem Solving'),('System Design'),('Networking'),('Security Fundamentals'),('Linux'),('Threat Analysis'),('Scripting'),('Incident Response'),('Cryptography');

INSERT INTO career_skills(career_id,skill_id,category,required,importance,core)
SELECT c.id,s.id,v.cat,v.req,v.imp,v.core FROM (
 SELECT 'Data Analyst' c,'SQL' s,'Data' cat,3 req,'High' imp,1 core
 UNION ALL SELECT 'Data Analyst','Excel and Spreadsheets','Data',3,'High',1
 UNION ALL SELECT 'Data Analyst','Statistics','Analytics',3,'High',1
 UNION ALL SELECT 'Data Analyst','Data Visualization','Analytics',3,'Medium',1
 UNION ALL SELECT 'Data Analyst','Python','Programming',2,'Medium',1
 UNION ALL SELECT 'Data Analyst','Communication','Soft Skills',2,'Medium',1
 UNION ALL SELECT 'Data Analyst','Business Understanding','Soft Skills',2,'Medium',0
 UNION ALL SELECT 'ML Engineer','Python','Programming',3,'High',1
 UNION ALL SELECT 'ML Engineer','Machine Learning','Machine Learning',3,'High',1
 UNION ALL SELECT 'ML Engineer','Statistics','Foundations',3,'High',1
 UNION ALL SELECT 'ML Engineer','Data Handling','Data',3,'Medium',1
 UNION ALL SELECT 'ML Engineer','Deep Learning','Machine Learning',2,'Medium',1
 UNION ALL SELECT 'ML Engineer','Software Engineering','Programming',2,'Medium',1
 UNION ALL SELECT 'ML Engineer','MLOps','Machine Learning',1,'Medium',0
 UNION ALL SELECT 'UI/UX Designer','User Research','Research',3,'High',1
 UNION ALL SELECT 'UI/UX Designer','Wireframing','Design',3,'High',1
 UNION ALL SELECT 'UI/UX Designer','Prototyping','Design',3,'Medium',1
 UNION ALL SELECT 'UI/UX Designer','Visual Design','Design',3,'High',1
 UNION ALL SELECT 'UI/UX Designer','Usability Testing','Research',2,'Medium',1
 UNION ALL SELECT 'UI/UX Designer','Communication','Soft Skills',2,'Medium',1
 UNION ALL SELECT 'UI/UX Designer','Design Tools','Design',2,'Medium',0
 UNION ALL SELECT 'Web Developer','HTML and CSS','Frontend',3,'High',1
 UNION ALL SELECT 'Web Developer','JavaScript','Frontend',3,'High',1
 UNION ALL SELECT 'Web Developer','Responsive Design','Frontend',3,'Medium',1
 UNION ALL SELECT 'Web Developer','Backend and APIs','Backend',3,'High',1
 UNION ALL SELECT 'Web Developer','Databases','Backend',2,'Medium',1
 UNION ALL SELECT 'Web Developer','Git','Tools',2,'Medium',1
 UNION ALL SELECT 'Web Developer','Testing','Tools',1,'Medium',0
 UNION ALL SELECT 'Software Engineer','Programming','Programming',3,'High',1
 UNION ALL SELECT 'Software Engineer','Data Structures','Programming',3,'High',1
 UNION ALL SELECT 'Software Engineer','Problem Solving','Programming',3,'High',1
 UNION ALL SELECT 'Software Engineer','Databases','Systems',2,'Medium',1
 UNION ALL SELECT 'Software Engineer','Git','Tools',3,'Medium',1
 UNION ALL SELECT 'Software Engineer','Testing','Tools',2,'Medium',1
 UNION ALL SELECT 'Software Engineer','System Design','Systems',2,'Medium',0
 UNION ALL SELECT 'Cybersecurity Analyst','Networking','Foundations',3,'High',1
 UNION ALL SELECT 'Cybersecurity Analyst','Security Fundamentals','Foundations',3,'High',1
 UNION ALL SELECT 'Cybersecurity Analyst','Linux','Systems',3,'Medium',1
 UNION ALL SELECT 'Cybersecurity Analyst','Threat Analysis','Security Operations',3,'High',1
 UNION ALL SELECT 'Cybersecurity Analyst','Scripting','Programming',2,'Medium',1
 UNION ALL SELECT 'Cybersecurity Analyst','Incident Response','Security Operations',2,'Medium',1
 UNION ALL SELECT 'Cybersecurity Analyst','Cryptography','Foundations',1,'Medium',0
) v JOIN careers c ON c.name=v.c JOIN skills s ON s.name=v.s;

INSERT INTO questions(trait,text) VALUES
('O','I enjoy working on a difficult problem for a long time until I solve it.'),
('C','I make a plan before I start a task.'),
('E','I feel energised when I am around many people.'),
('A','I try to understand how other people feel.'),
('N','I stay calm when things go wrong.'),
('O','I like learning about new and unusual ideas.'),
('C','I finish what I start, even when it gets boring.'),
('E','I start conversations easily with new people.'),
('A','I like helping others even when it costs me time.'),
('N','Deadlines do not stress me much.'),
('O','I often wonder how things work.'),
('C','I keep my work and belongings organised.'),
('E','I like being the centre of attention.'),
('A','I avoid arguments and look for common ground.'),
('N','I recover quickly after a bad day.'),
('O','I enjoy creative activities such as art, music or writing.'),
('C','I pay close attention to small details.'),
('E','I speak up in group discussions.'),
('A','I trust people until they give me a reason not to.'),
('N','I rarely worry about things I cannot control.'),
('O','I like trying new ways of doing familiar things.'),
('C','I am usually on time.'),
('E','I enjoy meeting new people at events.'),
('A','I enjoy working in a team more than alone.'),
('N','I can handle criticism without feeling upset.'),
('O','I enjoy reading or watching things that make me think.'),
('C','I set goals and track my progress.'),
('E','I prefer group activities to quiet time alone.'),
('A','I forgive people quickly.'),
('N','I feel relaxed before exams or presentations.');

INSERT INTO questions(test,trait,text) VALUES
('interest','R','I would enjoy repairing or building things with my hands.'),
('interest','I','I like solving puzzles and analysing information.'),
('interest','A','I enjoy drawing, designing or making creative things.'),
('interest','S','I like teaching or helping people with their problems.'),
('interest','E','I enjoy leading a project or persuading others.'),
('interest','C','I like organising data, records and schedules.'),
('interest','R','I like working with tools, machines or equipment.'),
('interest','I','I enjoy researching how and why things happen.'),
('interest','A','I like writing, music or visual arts.'),
('interest','S','I enjoy working with groups to support others.'),
('interest','E','I like starting new ventures or taking business risks.'),
('interest','C','I prefer clear rules and well-defined tasks.'),
('interest','R','I enjoy outdoor or practical, physical work.'),
('interest','I','I like using maths or statistics to find answers.'),
('interest','A','I like inventing original ideas and styles.'),
('interest','S','I feel rewarded when I make a difference for someone.'),
('interest','E','I enjoy presenting ideas and convincing people.'),
('interest','C','I am comfortable with spreadsheets and detailed records.'),
('interest','R','I like understanding how machines or electronics work.'),
('interest','I','I enjoy learning about science and technology.'),
('interest','A','I enjoy expressing myself in unconventional ways.'),
('interest','S','I like volunteering or community work.'),
('interest','E','I like competing and aiming for top results.'),
('interest','C','I like checking work carefully for accuracy.'),
('strengths','A','I break big problems into smaller logical parts.'),
('strengths','R','I enjoy digging for information until I understand a topic.'),
('strengths','C','I often come up with ideas others do not think of.'),
('strengths','M','I explain ideas clearly in speech or writing.'),
('strengths','T','I work well with others to reach a shared goal.'),
('strengths','P','I feel confident speaking in front of a group.'),
('strengths','A','I notice patterns and trends in data.'),
('strengths','R','I check several sources before I decide.'),
('strengths','C','I enjoy finding new ways to solve a problem.'),
('strengths','M','I listen well and answer thoughtfully.'),
('strengths','T','I share credit and support teammates.'),
('strengths','P','I can present my work in a clear and engaging way.'),
('strengths','V','I learn best by watching videos or demonstrations.'),
('strengths','W','I learn best by reading articles or books.'),
('strengths','H','I learn best by practising and doing exercises.'),
('strengths','V','I prefer a video tutorial to a written guide.'),
('strengths','W','I take notes and re-read them to remember things.'),
('strengths','H','I understand something best after I try it myself.');
