const express = require('express');
const router = express.Router();
const Visitor = require('../models/Visitor');
const { authMiddleware, requireRole } = require('../middleware/auth');

// Create visitor (reception role or admin)
router.post('/', authMiddleware, requireRole('reception'), async (req, res) => {
  const { name, phone, idNo, purpose, department, capturedImage } = req.body;
  if (!name) return res.status(400).json({ message: 'Name required' });
  const v = new Visitor({ 
    name, 
    phone, 
    idNo, 
    purpose, 
    department, 
    capturedImage: capturedImage || null, // Store base64 image if provided
    createdBy: req.user.id 
  });
  await v.save();
  res.json(v);
});

// List visitors, supports search q
router.get('/', authMiddleware, async (req, res) => {
  const q = req.query.q;
  const filter = {};
  if (q) {
    const regexp = new RegExp(q, 'i');
    filter.$or = [ { name: regexp }, { phone: regexp }, { idNo: regexp }, { purpose: regexp }, { department: regexp } ];
  }
  const visitors = await Visitor.find(filter).sort({ createdAt: -1 }).limit(500);
  res.json(visitors);
});

// Export CSV
router.get('/export', authMiddleware, async (req, res) => {
  const visitors = await Visitor.find({}).sort({ createdAt: -1 });
  const rows = ['Name,Phone,ID, Purpose, Department, CreatedAt'];
  visitors.forEach(v => {
    const line = [v.name, v.phone || '', v.idNo || '', (v.purpose || '').replace(/,/g,' '), (v.department||''), v.createdAt.toISOString()].map(s => '"' + String(s).replace(/"/g,'""') + '"').join(',');
    rows.push(line);
  });
  const csv = rows.join('\n');
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-disposition', 'attachment; filename=visitors.csv');
  res.send(csv);
});

module.exports = router;