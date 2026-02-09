const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');
const { authMiddleware, requireRole } = require('../middleware/auth');

const templatePath = path.join(__dirname, '..', 'data', 'slip_template.html');

router.get('/', async (req, res) => {
  try {
    const html = fs.readFileSync(templatePath, 'utf8');
    res.json({ template: html });
  } catch (err) {
    res.status(500).json({ message: 'Unable to load template' });
  }
});

router.post('/', authMiddleware, requireRole('admin'), async (req, res) => {
  const { template } = req.body;
  if (!template) return res.status(400).json({ message: 'Missing template' });
  try {
    fs.writeFileSync(templatePath, String(template));
    res.json({ message: 'Template saved' });
  } catch (err) {
    res.status(500).json({ message: 'Unable to save template' });
  }
});

module.exports = router;