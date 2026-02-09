const mongoose = require('mongoose');

const VisitorSchema = new mongoose.Schema({
  name: { type: String, required: true },
  phone: { type: String },
  idNo: { type: String },
  purpose: { type: String },
  department: { type: String },
  capturedImage: { type: String }, // base64 image data or image path
  photoUrl: { type: String }, // URL to photo if stored externally
}, {
  timestamps: true // Adds createdAt and updatedAt automatically
});

module.exports = mongoose.model('Visitor', VisitorSchema);