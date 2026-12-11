const express = require('express');
const cors = require('cors');
const db = require('./db');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

// Fetch all records ordered by newest first
app.get('/api/items', (req, res) => {
  try {
    const items = db
      .prepare('SELECT * FROM items ORDER BY created_at DESC, id DESC')
      .all();
    res.json(items);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch items' });
  }
});

// Insert a new record
app.post('/api/items', (req, res) => {
  const { title, category, duration, mode, fee, description } = req.body || {};

  if (!title || typeof title !== 'string' || !title.trim()) {
    return res.status(400).json({ error: 'Title is required' });
  }

  try {
    const stmt = db.prepare(`
      INSERT INTO items (title, category, duration, mode, fee, description)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    const info = stmt.run(
      title.trim(),
      (category || 'General').trim(),
      (duration || '3 Months').trim(),
      (mode || 'Hybrid').trim(),
      (fee || '$0').trim(),
      (description || '').trim()
    );

    const created = db
      .prepare('SELECT * FROM items WHERE id = ?')
      .get(info.lastInsertRowid);

    res.status(201).json(created);
  } catch (err) {
    res.status(500).json({ error: 'Failed to create item' });
  }
});

// Fetch all institutions
app.get('/api/institutions', (req, res) => {
  try {
    const institutions = db.prepare('SELECT * FROM institutions ORDER BY id ASC').all();
    res.json(institutions);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch institutions' });
  }
});

// Delete a record by ID
app.delete('/api/items/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid item ID' });
  }

  try {
    const info = db.prepare('DELETE FROM items WHERE id = ?').run(id);
    if (info.changes === 0) {
      return res.status(404).json({ error: 'Item not found' });
    }
    res.json({ deleted: true, id });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete item' });
  }
});

app.listen(PORT, () => {
  console.log(`Backend server running on http://localhost:${PORT}`);
});
