const path = require('path');
const Database = require('better-sqlite3');

const dbPath = path.join(__dirname, 'database.sqlite');
const db = new Database(dbPath);

// 1. Courses / Items table
db.exec(`
  CREATE TABLE IF NOT EXISTS items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    category TEXT DEFAULT 'General',
    duration TEXT DEFAULT '3 Months',
    mode TEXT DEFAULT 'Hybrid',
    fee TEXT DEFAULT '$0',
    description TEXT DEFAULT '',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )
`);

const SEED_COURSES = [
  [
    'Generative AI & LLM Engineering',
    'Artificial Intelligence',
    '5 Months',
    'Hybrid / Live Labs',
    '$1,450',
    'Build production RAG pipelines, fine-tune open-weight LLMs, and deploy AI applications.',
  ],
  [
    'AI Agents & Prompt Automation',
    'Artificial Intelligence',
    '3 Months',
    'Online & Weekend',
    '$990',
    'Design autonomous multi-agent workflows, tool-calling systems, and enterprise AI copilots.',
  ],
  [
    'Computer Vision & Deep Learning',
    'Artificial Intelligence',
    '6 Months',
    'In-Person Lab',
    '$1,350',
    'Master PyTorch, real-time object detection, multimodal models, and edge AI deployment.',
  ],
  [
    'Full-Stack Web Engineering',
    'Technology',
    '6 Months',
    'Hybrid / Campus',
    '$1,200',
    'Modern React, Node.js, REST APIs, and cloud deployment with live capstone projects.',
  ],
  [
    'Applied Data Analytics & BI',
    'Data Science',
    '4 Months',
    'Online & Weekend',
    '$950',
    'SQL, Python, Power BI, and statistical modeling for business decision-making.',
  ],
  [
    'Industrial Automation & PLC',
    'Vocational',
    '6 Months',
    'In-Person Lab',
    '$1,100',
    'Hands-on PLC programming, SCADA systems, and factory robotics maintenance.',
  ],
  [
    'Diploma in Business Operations',
    'Management',
    '12 Months',
    'Full-Time',
    '$1,800',
    'Supply chain, financial planning, HR operations, and enterprise leadership.',
  ],
];

const existingTitles = new Set(
  db.prepare('SELECT title FROM items').all().map((r) => r.title)
);
const insertCourse = db.prepare(`
  INSERT INTO items (title, category, duration, mode, fee, description)
  VALUES (?, ?, ?, ?, ?, ?)
`);
for (const course of SEED_COURSES) {
  if (!existingTitles.has(course[0])) {
    insertCourse.run(...course);
  }
}

// 2. Institutions / Campuses table
db.exec(`
  CREATE TABLE IF NOT EXISTS institutions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    city TEXT NOT NULL,
    level TEXT DEFAULT 'Local',
    lat REAL,
    lng REAL,
    address TEXT DEFAULT '',
    phone TEXT DEFAULT '',
    hours TEXT DEFAULT ''
  )
`);

const instCount = db.prepare('SELECT COUNT(*) AS count FROM institutions').get();
if (instCount.count === 0) {
  const insertInst = db.prepare(`
    INSERT INTO institutions (name, city, level, lat, lng, address, phone, hours)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const SEED_INSTITUTIONS = [
    ['Apex Central Metro Campus', 'New Delhi', 'National', 28.6139, 77.2090, '42 Institutional Area, Sector 18, New Delhi', '+91 11 2345 6789', 'Mon–Sat, 8:30 AM – 6:30 PM'],
    ['Apex South Tech Hub', 'Bengaluru', 'National', 12.9716, 77.5946, '108 Innovation Park, Electronic City, Bengaluru', '+91 80 4123 9876', 'Mon–Sat, 9:00 AM – 7:00 PM'],
    ['Apex West Skill Center', 'Pune', 'Local', 18.5204, 73.8567, '19 Knowledge Corridor, Hinjewadi, Pune', '+91 20 6789 4321', 'Mon–Fri, 9:00 AM – 6:00 PM'],
    ['Apex Noida Innovation Center', 'Noida', 'Local', 28.5355, 77.3910, 'Plot 14, Sector 62, Noida', '+91 120 456 7890', 'Mon–Sat, 9:00 AM – 6:00 PM'],
    ['Apex East National Academy', 'Kolkata', 'National', 22.5726, 88.3639, '77 Salt Lake Sector V, Kolkata', '+91 33 2345 1122', 'Mon–Sat, 8:30 AM – 6:00 PM'],
  ];
  for (const inst of SEED_INSTITUTIONS) {
    insertInst.run(...inst);
  }
}

module.exports = db;
