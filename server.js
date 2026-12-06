const express = require("express");
const session = require("express-session");
const bcrypt = require("bcryptjs");
const Database = require("better-sqlite3");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;
const db = new Database(path.join(__dirname, "student-hub.db"));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(session({
  secret: process.env.SESSION_SECRET || "change-this-session-secret-before-deploying",
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: "lax", maxAge: 24 * 60 * 60 * 1000 }
}));
app.use(express.static(__dirname));

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'student',
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS resources (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    semester TEXT NOT NULL,
    category TEXT NOT NULL,
    format TEXT NOT NULL,
    description TEXT DEFAULT '',
    link TEXT DEFAULT '',
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS bookmarks (
    user_id INTEGER NOT NULL,
    resource_id INTEGER NOT NULL,
    PRIMARY KEY (user_id, resource_id),
    FOREIGN KEY(user_id) REFERENCES users(id),
    FOREIGN KEY(resource_id) REFERENCES resources(id)
  );
`);

const countResources = db.prepare("SELECT COUNT(*) AS count FROM resources").get().count;
if (countResources === 0) {
  const insert = db.prepare("INSERT INTO resources (title, semester, category, format, description, link) VALUES (?, ?, ?, ?, ?, ?)");
  const seed = [
    ["Engineering Mathematics", "Semester 2", "Notes", "PDF", "Core mathematics notes for semester 2.", "#"],
    ["Programming in C", "Semester 1", "Papers", "Previous Paper", "Previous question paper for C programming.", "#"],
    ["Computer Programming Lab", "Semester 1", "Labs", "Lab Manual", "Lab exercises and practical manual.", "#"],
    ["Data Structures", "Semester 3", "Notes", "PDF", "Introductory data structures study notes.", "#"],
    ["Digital Electronics", "Semester 2", "Papers", "Previous Paper", "Digital electronics practice paper.", "#"]
  ];
  const tx = db.transaction(items => items.forEach(item => insert.run(...item)));
  tx(seed);
}

// Default admin account for local demo. Change the password before deploying publicly.
const adminEmail = process.env.ADMIN_EMAIL || "admin@resourcehub.local";
const adminPassword = process.env.ADMIN_PASSWORD || "Admin@123";
const adminExists = db.prepare("SELECT id FROM users WHERE email = ?").get(adminEmail);
if (!adminExists) {
  db.prepare("INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)")
    .run("Hub Admin", adminEmail, bcrypt.hashSync(adminPassword, 10), "admin");
}

const getResources = db.prepare("SELECT * FROM resources ORDER BY id DESC");
const getResourceById = db.prepare("SELECT * FROM resources WHERE id = ?");
const getUserByEmail = db.prepare("SELECT * FROM users WHERE email = ?");
const getUserById = db.prepare("SELECT id, name, email, role FROM users WHERE id = ?");
const getBookmarks = db.prepare(`
  SELECT r.* FROM resources r
  JOIN bookmarks b ON b.resource_id = r.id
  WHERE b.user_id = ? ORDER BY b.rowid DESC
`);

function requireLogin(req, res, next) {
  if (!req.session.user) return res.status(401).json({ error: "Please log in first." });
  next();
}
function requireAdmin(req, res, next) {
  if (!req.session.user || req.session.user.role !== "admin") {
    return res.status(403).json({ error: "Admin access required." });
  }
  next();
}
function cleanResource(body) {
  const title = String(body.title || "").trim();
  const semester = String(body.semester || "").trim();
  const category = String(body.category || "").trim();
  const format = String(body.format || "").trim();
  const description = String(body.description || "").trim();
  const link = String(body.link || "").trim();
  if (!title || !semester || !category || !format) throw new Error("Title, semester, category and format are required.");
  if (link && !/^https?:\/\//i.test(link) && link !== "#") throw new Error("Resource link must start with http:// or https://.");
  return { title, semester, category, format, description, link };
}

app.get("/api", (req, res) => res.json({ message: "Student Resource Hub Backend is running!" }));
app.get("/api/resources", (req, res) => res.json(getResources.all()));

app.post("/api/auth/register", (req, res) => {
  const name = String(req.body.name || "").trim();
  const email = String(req.body.email || "").trim().toLowerCase();
  const password = String(req.body.password || "");
  if (name.length < 2 || !/^\S+@\S+\.\S+$/.test(email) || password.length < 8) {
    return res.status(400).json({ error: "Enter a name, valid email, and password with at least 8 characters." });
  }
  if (getUserByEmail.get(email)) return res.status(409).json({ error: "This email is already registered." });
  const result = db.prepare("INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, 'student')")
    .run(name, email, bcrypt.hashSync(password, 10));
  req.session.user = { id: result.lastInsertRowid, name, email, role: "student" };
  res.json({ user: req.session.user });
});

app.post("/api/auth/login", (req, res) => {
  const email = String(req.body.email || "").trim().toLowerCase();
  const password = String(req.body.password || "");
  const user = getUserByEmail.get(email);
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ error: "Incorrect email or password." });
  }
  req.session.user = { id: user.id, name: user.name, email: user.email, role: user.role };
  res.json({ user: req.session.user });
});
app.post("/api/auth/logout", (req, res) => req.session.destroy(() => res.json({ message: "Logged out." })));
app.get("/api/auth/me", (req, res) => res.json({ user: req.session.user || null }));

app.get("/api/bookmarks", requireLogin, (req, res) => res.json(getBookmarks.all(req.session.user.id)));
app.post("/api/bookmarks/:id", requireLogin, (req, res) => {
  const resourceId = Number(req.params.id);
  if (!getResourceById.get(resourceId)) return res.status(404).json({ error: "Resource not found." });
  db.prepare("INSERT OR IGNORE INTO bookmarks (user_id, resource_id) VALUES (?, ?)").run(req.session.user.id, resourceId);
  res.json({ message: "Bookmarked." });
});
app.delete("/api/bookmarks/:id", requireLogin, (req, res) => {
  db.prepare("DELETE FROM bookmarks WHERE user_id = ? AND resource_id = ?").run(req.session.user.id, Number(req.params.id));
  res.json({ message: "Bookmark removed." });
});

app.post("/api/admin/resources", requireAdmin, (req, res) => {
  try {
    const r = cleanResource(req.body);
    const result = db.prepare("INSERT INTO resources (title, semester, category, format, description, link) VALUES (?, ?, ?, ?, ?, ?)")
      .run(r.title, r.semester, r.category, r.format, r.description, r.link);
    res.status(201).json(getResourceById.get(result.lastInsertRowid));
  } catch (e) { res.status(400).json({ error: e.message }); }
});
app.put("/api/admin/resources/:id", requireAdmin, (req, res) => {
  try {
    const r = cleanResource(req.body);
    const id = Number(req.params.id);
    if (!getResourceById.get(id)) return res.status(404).json({ error: "Resource not found." });
    db.prepare("UPDATE resources SET title=?, semester=?, category=?, format=?, description=?, link=? WHERE id=?")
      .run(r.title, r.semester, r.category, r.format, r.description, r.link, id);
    res.json(getResourceById.get(id));
  } catch (e) { res.status(400).json({ error: e.message }); }
});
app.delete("/api/admin/resources/:id", requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  db.prepare("DELETE FROM bookmarks WHERE resource_id = ?").run(id);
  const result = db.prepare("DELETE FROM resources WHERE id = ?").run(id);
  if (!result.changes) return res.status(404).json({ error: "Resource not found." });
  res.json({ message: "Resource deleted." });
});

app.get("*", (req, res) => res.sendFile(path.join(__dirname, "index.html")));
app.listen(PORT, () => console.log(`Student Resource Hub running at http://localhost:${PORT}`));
