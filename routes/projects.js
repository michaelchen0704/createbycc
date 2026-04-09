const express = require('express');
const path = require('path');
const fs = require('fs');
const db = require('../db');

const router = express.Router();

// 项目列表
router.get('/', (req, res) => {
  const projects = db.prepare(`
    SELECT id, name, original_filename, entry_file, created_at, updated_at
    FROM projects
    ORDER BY created_at DESC
  `).all();

  const baseUrl = process.env.BASE_URL || `http://localhost:${process.env.PORT || 3000}`;
  const result = projects.map(p => ({
    ...p,
    shareUrl: `${baseUrl}/p/${p.id}/${p.entry_file}`
  }));

  res.json(result);
});

// 删除项目
router.delete('/:id', (req, res) => {
  const { id } = req.params;

  const project = db.prepare('SELECT id FROM projects WHERE id = ?').get(id);
  if (!project) {
    return res.status(404).json({ error: '项目不存在' });
  }

  db.prepare('DELETE FROM projects WHERE id = ?').run(id);

  const extractDir = path.join(__dirname, '..', 'uploads', id);
  if (fs.existsSync(extractDir)) {
    fs.rmSync(extractDir, { recursive: true });
  }

  res.json({ success: true });
});

module.exports = router;
