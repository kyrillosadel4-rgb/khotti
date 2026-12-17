const express = require('express');
const path = require('path');

const app = express();
const port = Number(process.env.PORT) || 3000;
const host = '0.0.0.0';
const rootDir = __dirname;

const blockedPrefixes = ['/server.js', '/package.json', '/package-lock.json', '/capacitor.config.ts', '/.env', '/.git', '/.gitignore', '/.github', '/scripts', '/supabase', '/node_modules'];

app.use((req, res, next) => {
  const reqPath = req.path.toLowerCase();
  if (blockedPrefixes.some((prefix) => reqPath === prefix || reqPath.startsWith(prefix + '/'))) {
    return res.status(404).send('Not found');
  }
  next();
});

app.use('/khotti', express.static(rootDir, { index: 'index.html' }));
app.use(express.static(rootDir, { index: 'index.html' }));

app.use((req, res, next) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') return next();
  res.sendFile(path.join(rootDir, 'index.html'));
});

app.listen(port, host, () => {
  console.log(`Khotti PWA listening on http://${host}:${port}`);
});
