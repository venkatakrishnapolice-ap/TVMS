# Visitors Monitoring (Plain HTML/CSS + Node + MongoDB)

This is a small scaffold that replicates core features from the main project using plain HTML/CSS front-end and MongoDB backend with JWT auth.

Features:
- Login (JWT), seed users: admin/admin123, reception/reception123
- Visitor entry (role: reception or admin)
- Visitor records with search
- Export CSV

Quick start:
1. Copy `.env.example` to `.env` and update `MONGO_URI` and `JWT_SECRET`.
2. Install dependencies: `npm install`
3. Seed demo users/data: `npm run seed`
4. Start server: `npm run dev` (or `npm start`)
5. Open http://localhost:4000 in your browser and login.

Notes:
- This is intentionally lightweight and uses plain JS; expand as needed (file uploads, PDFs, QR codes).
