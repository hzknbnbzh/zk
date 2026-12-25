#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const WWW = path.join(ROOT, 'www');

const FILES_TO_COPY = [
  'index.html',
  'manifest.json',
  'sw.js'
];

const DIRS_TO_COPY = [
  'assets',
  'css',
  'js',
  'vendor'
];

function copyDirSync(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDirSync(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

fs.rmSync(WWW, { recursive: true, force: true });
fs.mkdirSync(WWW, { recursive: true });

for (const f of FILES_TO_COPY) {
  const src = path.join(ROOT, f);
  if (fs.existsSync(src)) {
    fs.copyFileSync(src, path.join(WWW, f));
  }
}

for (const d of DIRS_TO_COPY) {
  const src = path.join(ROOT, d);
  if (fs.existsSync(src)) {
    copyDirSync(src, path.join(WWW, d));
  }
}

console.log('Prepared www/ web bundle for Capacitor Android build.');
