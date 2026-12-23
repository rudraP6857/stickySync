require('dotenv').config();
const fs = require('fs');
const path = require('path');
const express = require('express');
const app = require('./app');

const PORT = process.env.PORT || 5000;
const DIST_DIR = path.join(__dirname, '..', 'client', 'dist');

if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(`StickySync API server listening on http://0.0.0.0:${PORT}`);
});
