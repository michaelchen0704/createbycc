const express = require('express');
const multer = require('multer');
const AdmZip = require('adm-zip');
const path = require('path');
const fs = require('fs');
const { nanoid } = require('nanoid');
const db = require('../db');

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 200 * 1024 * 1024 }, // 200MB
  fileFilter(req, file, cb) {
    if (!file.originalname.toLowerCase().endsWith('.zip')) {
      return cb(new Error('只支持 .zip 文件'));
    }
    cb(null, true);
  }
});

// 从 zip 中查找原型入口文件
function findEntryFile(extractDir) {
  const candidates = ['start.html', 'index.html', 'Start.html', 'Index.html'];
  for (const name of candidates) {
    if (fs.existsSync(path.join(extractDir, name))) return name;
  }
  // 兜底：找第一个 .html 文件
  const files = fs.readdirSync(extractDir);
  const html = files.find(f => f.toLowerCase().endsWith('.html'));
  return html || 'index.html';
}

router.post('/', upload.single('file'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: '请选择要上传的 zip 文件' });
  }

  const id = nanoid(8);
  const projectName = req.body.name?.trim() ||
    req.file.originalname.replace(/\.zip$/i, '');
  const extractDir = path.join(__dirname, '..', 'uploads', id);

  try {
    const zip = new AdmZip(req.file.buffer);
    zip.extractAllTo(extractDir, true);

    // 清理 macOS 元数据目录
    const macosxDir = path.join(extractDir, '__MACOSX');
    if (fs.existsSync(macosxDir)) {
      fs.rmSync(macosxDir, { recursive: true });
    }

    // 如果解压后只有一个子目录，将内容提升到根层级
    const entries = fs.readdirSync(extractDir);
    if (entries.length === 1) {
      const subDir = path.join(extractDir, entries[0]);
      if (fs.statSync(subDir).isDirectory()) {
        const subEntries = fs.readdirSync(subDir);
        for (const entry of subEntries) {
          fs.renameSync(path.join(subDir, entry), path.join(extractDir, entry));
        }
        fs.rmdirSync(subDir);
      }
    }

    const entryFile = findEntryFile(extractDir);

    db.prepare(`
      INSERT INTO projects (id, name, original_filename, entry_file)
      VALUES (?, ?, ?, ?)
    `).run(id, projectName, req.file.originalname, entryFile);

    const baseUrl = process.env.BASE_URL || `http://localhost:${process.env.PORT || 3000}`;
    const shareUrl = `${baseUrl}/p/${id}/${entryFile}`;

    res.json({ id, name: projectName, shareUrl });
  } catch (err) {
    // 解压失败则清理目录
    if (fs.existsSync(extractDir)) {
      fs.rmSync(extractDir, { recursive: true });
    }
    console.error('上传解压失败:', err);
    res.status(500).json({ error: '解压失败，请确认文件是有效的 zip 包' });
  }
});

module.exports = router;
