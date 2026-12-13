#!/usr/bin/env node

import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const ROOT_DIR = process.cwd();
const DOCS_DIR = path.join(ROOT_DIR, 'docs');
const README_PATH = path.join(ROOT_DIR, 'README.md');
const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const MD_LINK_REGEX = /!?\[[^\]]*\]\(([^)]+)\)/g;

const errors = [];
const seenSlugs = new Map();

function collectMarkdownFiles(dir) {
  if (!fs.existsSync(dir)) {
    return [];
  }
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectMarkdownFiles(fullPath));
    } else if (entry.isFile() && entry.name.endsWith('.md')) {
      results.push(fullPath);
    }
  }
  return results.sort();
}

function stripFencedCodeBlocks(lines) {
  const clean = [];
  let inFence = false;
  let fenceChar = '';
  for (const line of lines) {
    const trimmed = line.trimStart();
    const match = /^(`{3,}|~{3,})/.exec(trimmed);
    if (match) {
      const marker = match[1][0];
      if (!inFence) {
        inFence = true;
        fenceChar = marker;
      } else if (marker === fenceChar) {
        inFence = false;
        fenceChar = '';
      }
      continue;
    }
    if (!inFence) {
      clean.push(line);
    }
  }
  return clean;
}

function validateRelativeLinks(filePath, contentLines) {
  const relFile = path.relative(ROOT_DIR, filePath);
  const fileDir = path.dirname(filePath);
  const nonCodeContent = stripFencedCodeBlocks(contentLines).join('\n');

  for (const match of nonCodeContent.matchAll(MD_LINK_REGEX)) {
    const rawTarget = match[1].trim().replace(/^<|>$/g, '');
    if (
      !rawTarget ||
      rawTarget.startsWith('#') ||
      /^(https?:|mailto:|tel:|data:)/i.test(rawTarget)
    ) {
      continue;
    }

    const cleanTarget = rawTarget.split('#')[0].split('?')[0].trim();
    if (!cleanTarget) {
      continue;
    }

    const decodedTarget = decodeURIComponent(cleanTarget);
    const resolvedPath = path.resolve(fileDir, decodedTarget);
    if (!fs.existsSync(resolvedPath)) {
      errors.push(`${relFile}: enlace relativo roto -> "${rawTarget}"`);
    }
  }
}

function validateDocFile(filePath) {
  const relFile = path.relative(ROOT_DIR, filePath);
  const raw = fs.readFileSync(filePath, 'utf8');
  const lines = raw.split(/\r?\n/);

  if (lines[0]?.trim() !== '---') {
    errors.push(`${relFile}: debe iniciar en la línea 1 con frontmatter YAML ("---").`);
    return;
  }

  let closingIndex = -1;
  for (let i = 1; i < lines.length; i += 1) {
    if (lines[i].trim() === '---') {
      closingIndex = i;
      break;
    }
  }

  if (closingIndex === -1) {
    errors.push(`${relFile}: el frontmatter YAML no tiene delimitador de cierre ("---").`);
    return;
  }

  const frontmatter = {};
  for (let i = 1; i < closingIndex; i += 1) {
    const line = lines[i].trim();
    if (!line || line.startsWith('#')) {
      continue;
    }
    const colonIdx = line.indexOf(':');
    if (colonIdx === -1) {
      continue;
    }
    const key = line.slice(0, colonIdx).trim();
    const value = line
      .slice(colonIdx + 1)
      .trim()
      .replace(/^["']|["']$/g, '');
    frontmatter[key] = value;
  }

  if (!frontmatter.title) {
    errors.push(`${relFile}: falta el campo obligatorio "title" en el frontmatter.`);
  }

  if (!frontmatter.slug) {
    errors.push(`${relFile}: falta el campo obligatorio "slug" en el frontmatter.`);
  } else if (!SLUG_REGEX.test(frontmatter.slug)) {
    errors.push(
      `${relFile}: "slug" inválido ("${frontmatter.slug}"). Debe ser minúsculas separadas por guiones.`,
    );
  } else if (seenSlugs.has(frontmatter.slug)) {
    errors.push(
      `${relFile}: "slug" duplicado ("${frontmatter.slug}"), ya usado en ${seenSlugs.get(frontmatter.slug)}.`,
    );
  } else {
    seenSlugs.set(frontmatter.slug, relFile);
  }

  if (!frontmatter.description) {
    errors.push(`${relFile}: falta el campo obligatorio "description" en el frontmatter.`);
  }

  const bodyLines = lines.slice(closingIndex + 1);
  const cleanBodyLines = stripFencedCodeBlocks(bodyLines);
  const h1Count = cleanBodyLines.filter((line) => /^#\s+\S/.test(line)).length;
  const allowMultipleH1 = frontmatter.allow_multiple_h1 === 'true';

  if (h1Count === 0) {
    errors.push(`${relFile}: falta un encabezado principal "# ".`);
  } else if (!allowMultipleH1 && h1Count > 1) {
    errors.push(
      `${relFile}: tiene ${h1Count} encabezados "# " (debe tener exactamente 1, o declarar "allow_multiple_h1: true").`,
    );
  }

  validateRelativeLinks(filePath, bodyLines);
}

const docFiles = collectMarkdownFiles(DOCS_DIR);
for (const filePath of docFiles) {
  validateDocFile(filePath);
}

if (fs.existsSync(README_PATH)) {
  const readmeLines = fs.readFileSync(README_PATH, 'utf8').split(/\r?\n/);
  validateRelativeLinks(README_PATH, readmeLines);
}

if (errors.length > 0) {
  console.error('Documentation-as-Code validation failed:\n');
  for (const err of errors) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}

console.log(
  `Documentation-as-Code validation passed (${docFiles.length} docs/*.md + README.md checked, 0 errors).`,
);
