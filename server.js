require('dotenv').config();
const express = require('express');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

// 管理页面
app.use(express.static(path.join(__dirname, 'public')));

// /p/:id 精确重定向到入口文件（必须在 static 之前）
const db = require('./db');
app.get('/p/:id', (req, res) => {
  const project = db.prepare('SELECT entry_file FROM projects WHERE id = ?').get(req.params.id);
  if (!project) return res.status(404).send('项目不存在');
  res.redirect(`/p/${req.params.id}/${project.entry_file}`);
});

// 原型静态文件
app.use('/p', express.static(path.join(__dirname, 'uploads')));

// API 路由
app.use('/api/upload', require('./routes/upload'));
app.use('/api/projects', require('./routes/projects'));

app.listen(PORT, () => {
  console.log(`Axure Host 运行中: http://localhost:${PORT}`);
});
