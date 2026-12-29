#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const DEFAULT_ALLOWLIST = {
  allowedRuntimeLicenses: [
    'MIT',
    'ISC',
    'Apache-2.0',
    'BSD-2-Clause',
    'BSD-3-Clause',
    'BSD',
    '0BSD',
    'CC0-1.0',
    'Unlicense',
    'WTFPL',
    'Public Domain',
    'Python-2.0',
    'Zlib',
  ],
  fontOnlyLicenses: ['OFL-1.1', 'SIL OFL 1.1'],
  devOnlyInformationalLicenses: [
    'CC-BY-4.0',
    'CC-BY-3.0',
    'BlueOak-1.0.0',
    'Artistic-2.0',
    'PSF-2.0',
  ],
  deniedLicensePatterns: [
    '^A?GPL',
    '^LGPL',
    '^MPL',
    '^SSPL',
    '^EUPL',
    '^CDDL',
    '^CPL',
    '^EPL',
    '^UNLICENSED$',
  ],
  deniedPackages: ['sweph', 'swisseph', 'mhah-panchang'],
};

const HOST_BUILD_TOOL_ROOTS = new Set([
  // Expo host CLI / bundler / config-plugin tools
  '@expo/cli',
  '@expo/config',
  '@expo/config-plugins',
  '@expo/devtools',
  '@expo/fingerprint',
  '@expo/local-build-cache-provider',
  '@expo/metro',
  '@expo/metro-config',
  'babel-preset-expo',
  'expo-modules-autolinking',
  'expo-modules-cli',
  'xml2js',
  // React Native host CLI / codegen / Gradle build tools
  '@react-native/codegen',
  '@react-native/community-cli-plugin',
  '@react-native/gradle-plugin',
  'metro',
  // Babel compiler/transpiler plugins used at Metro build time (not @babel/runtime)
  '@babel/core',
  '@babel/generator',
  '@babel/helper-compilation-targets',
  '@babel/plugin-transform-arrow-functions',
  '@babel/plugin-transform-class-properties',
  '@babel/plugin-transform-classes',
  '@babel/plugin-transform-nullish-coalescing-operator',
  '@babel/plugin-transform-optional-chaining',
  '@babel/plugin-transform-shorthand-properties',
  '@babel/plugin-transform-template-literals',
  '@babel/plugin-transform-unicode-regex',
  '@babel/preset-typescript',
  '@babel/traverse',
  '@babel/types',
  'browserslist',
]);

function isUpstreamMetroLightningCss(pkg) {
  return pkg.name === 'lightningcss' || pkg.name.startsWith('lightningcss-');
}

const BUNDLED_FONT_NOTICES = [
  {
    file: 'NotoSansDevanagari-Subset.ttf',
    family: 'Noto Sans Devanagari (Subset)',
    license: 'SIL OFL 1.1',
    copyright: 'Copyright 2012-2026 The Noto Project Authors (https://github.com/notofonts)',
  },
  {
    file: 'NotoSansSC-Subset.ttf',
    family: 'Noto Sans SC (Calendar-Term Subset)',
    license: 'SIL OFL 1.1',
    copyright: 'Copyright 2014-2026 The Noto Project Authors (https://github.com/notofonts)',
  },
];

const SKIP_SCAN_DIRS = new Set([
  'node_modules',
  '.git',
  '.expo',
  'android',
  'ios',
  'dist',
  'dist-apks',
  'web-build',
  'coverage',
  'playwright-report',
  'test-results',
]);

const BINARY_EXTENSIONS = new Set([
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.gif',
  '.ico',
  '.ttf',
  '.otf',
  '.woff',
  '.woff2',
  '.apk',
  '.aab',
  '.keystore',
  '.jks',
  '.so',
  '.jar',
  '.zip',
]);

function loadAllowlist() {
  const allowlistPath = path.join(ROOT_DIR, 'src', 'data', 'licenseAllowlist.json');
  if (!fs.existsSync(allowlistPath)) {
    return DEFAULT_ALLOWLIST;
  }
  try {
    const raw = JSON.parse(fs.readFileSync(allowlistPath, 'utf8'));
    return {
      allowedRuntimeLicenses: Array.isArray(raw.allowedRuntimeLicenses)
        ? raw.allowedRuntimeLicenses
        : Array.isArray(raw.allowedLicenses)
          ? raw.allowedLicenses
          : DEFAULT_ALLOWLIST.allowedRuntimeLicenses,
      fontOnlyLicenses: Array.isArray(raw.fontOnlyLicenses)
        ? raw.fontOnlyLicenses
        : DEFAULT_ALLOWLIST.fontOnlyLicenses,
      devOnlyInformationalLicenses: Array.isArray(raw.devOnlyInformationalLicenses)
        ? raw.devOnlyInformationalLicenses
        : DEFAULT_ALLOWLIST.devOnlyInformationalLicenses,
      deniedLicensePatterns: Array.isArray(raw.deniedLicensePatterns)
        ? raw.deniedLicensePatterns
        : DEFAULT_ALLOWLIST.deniedLicensePatterns,
      deniedPackages: Array.isArray(raw.deniedPackages)
        ? raw.deniedPackages
        : DEFAULT_ALLOWLIST.deniedPackages,
    };
  } catch (err) {
    throw new Error(`Failed to parse src/data/licenseAllowlist.json: ${err.message}`);
  }
}

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function findLicenseFile(pkgDir) {
  let entries;
  try {
    entries = fs.readdirSync(pkgDir, { withFileTypes: true });
  } catch {
    return null;
  }
  const candidates = entries
    .filter((e) => e.isFile() && /^(licen[cs]e|copying)/i.test(e.name))
    .map((e) => e.name)
    .sort();
  if (candidates.length === 0) return null;
  return path.join(pkgDir, candidates[0]);
}

function inferLicenseFromText(text) {
  const normalized = text.replace(/\s+/g, ' ');
  if (/GNU AFFERO GENERAL PUBLIC LICENSE/i.test(normalized)) return 'AGPL-3.0';
  if (/GNU LESSER GENERAL PUBLIC LICENSE/i.test(normalized)) return 'LGPL-3.0';
  if (/GNU GENERAL PUBLIC LICENSE/i.test(normalized)) return 'GPL-3.0';
  if (/Mozilla Public License/i.test(normalized)) return 'MPL-2.0';
  if (/Server Side Public License/i.test(normalized)) return 'SSPL-1.0';
  if (/SIL OPEN FONT LICENSE/i.test(normalized)) return 'OFL-1.1';
  if (/Apache License,\s*Version 2\.0/i.test(normalized) || /Apache License\s+Version 2\.0/i.test(normalized)) {
    return 'Apache-2.0';
  }
  if (/Permission to use, copy, modify, and\/or distribute this software for any purpose with or without fee is hereby granted/i.test(normalized)) {
    return 'ISC';
  }
  if (/Permission is hereby granted, free of charge, to any person obtaining a copy/i.test(normalized)) {
    return 'MIT';
  }
  if (/Redistribution and use in source and binary forms/i.test(normalized)) {
    if (/neither the name of/i.test(normalized)) return 'BSD-3-Clause';
    return 'BSD-2-Clause';
  }
  if (/The Unlicense/i.test(normalized) || /public domain/i.test(normalized)) {
    return 'Unlicense';
  }
  if (/CC0 1\.0 Universal/i.test(normalized)) return 'CC0-1.0';
  return null;
}

function extractCopyrightLine(pkgDir, pkgJson) {
  const licensePath = findLicenseFile(pkgDir);
  if (licensePath) {
    try {
      const content = fs.readFileSync(licensePath, 'utf8');
      const lines = content.split(/\r?\n/).map((l) => l.trim());
      const found = lines.find((l) => /^copyright\b/i.test(l) || /\(c\)\s*\d{4}/i.test(l));
      if (found) return found.slice(0, 160);
    } catch {
      // ignore read errors
    }
  }
  if (typeof pkgJson.author === 'string' && pkgJson.author.trim()) {
    const cleanAuthor = pkgJson.author.replace(/<[^>]*>/g, '').trim();
    if (cleanAuthor) return `Author: ${cleanAuthor}`;
  }
  if (pkgJson.author && typeof pkgJson.author === 'object' && pkgJson.author.name) {
    return `Author: ${pkgJson.author.name}`;
  }
  return '';
}

function extractPackageLicense(pkgJson, pkgDir) {
  let raw = '';
  if (typeof pkgJson.license === 'string') {
    raw = pkgJson.license.trim();
  } else if (pkgJson.license && typeof pkgJson.license === 'object' && typeof pkgJson.license.type === 'string') {
    raw = pkgJson.license.type.trim();
  } else if (Array.isArray(pkgJson.licenses) && pkgJson.licenses.length > 0) {
    const parts = pkgJson.licenses
      .map((item) => (typeof item === 'string' ? item : item?.type))
      .filter(Boolean);
    if (parts.length > 0) {
      raw = parts.length === 1 ? parts[0] : `(${parts.join(' OR ')})`;
    }
  }

  if (!raw || /^SEE LICEN[CS]E IN /i.test(raw) || /^CUSTOM$/i.test(raw)) {
    const licensePath = findLicenseFile(pkgDir);
    if (licensePath) {
      const inferred = inferLicenseFromText(fs.readFileSync(licensePath, 'utf8'));
      if (inferred) return inferred;
    }
    if (raw) return raw;
    return 'UNKNOWN';
  }

  return raw;
}

function normalizeSpdxToken(token) {
  return token
    .replace(/^\(+/, '')
    .replace(/\)+$/, '')
    .replace(/\s+WITH\s+.*$/i, '')
    .replace(/-only$/i, '')
    .replace(/-or-later$/i, '')
    .trim();
}

function splitTopLevel(expr, op) {
  const parts = [];
  let depth = 0;
  let current = '';
  const tokens = expr.split(/(\s+|\(|\))/);
  for (const tok of tokens) {
    if (tok === '(') depth += 1;
    else if (tok === ')') depth = Math.max(0, depth - 1);

    if (depth === 0 && tok.toUpperCase() === op) {
      if (current.trim()) parts.push(current.trim());
      current = '';
    } else {
      current += tok;
    }
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

function stripOuterParens(expr) {
  let s = expr.trim();
  while (s.startsWith('(') && s.endsWith(')')) {
    let depth = 0;
    let wrapsWhole = true;
    for (let i = 0; i < s.length; i += 1) {
      if (s[i] === '(') depth += 1;
      else if (s[i] === ')') depth -= 1;
      if (depth === 0 && i < s.length - 1) {
        wrapsWhole = false;
        break;
      }
    }
    if (wrapsWhole) s = s.slice(1, -1).trim();
    else break;
  }
  return s;
}

function isLicensePermitted(licenseExpr, allowedSet) {
  const cleaned = stripOuterParens(licenseExpr);
  if (!cleaned) return false;

  const orParts = splitTopLevel(cleaned, 'OR');
  if (orParts.length > 1) {
    return orParts.some((part) => isLicensePermitted(part, allowedSet));
  }

  const andParts = splitTopLevel(cleaned, 'AND');
  if (andParts.length > 1) {
    return andParts.every((part) => isLicensePermitted(part, allowedSet));
  }

  const single = normalizeSpdxToken(cleaned);
  return allowedSet.has(single);
}

function isLicenseDenied(licenseExpr, deniedRegexes, allowedSet) {
  const cleaned = stripOuterParens(licenseExpr);
  if (!cleaned) return true;

  // If an OR expression has a valid permissive option, the permissive branch can be elected.
  const orParts = splitTopLevel(cleaned, 'OR');
  if (orParts.length > 1) {
    if (orParts.some((part) => isLicensePermitted(part, allowedSet))) {
      return false;
    }
    return orParts.every((part) => isLicenseDenied(part, deniedRegexes, allowedSet));
  }

  const andParts = splitTopLevel(cleaned, 'AND');
  if (andParts.length > 1) {
    return andParts.some((part) => isLicenseDenied(part, deniedRegexes, allowedSet));
  }

  const single = normalizeSpdxToken(cleaned);
  return deniedRegexes.some((rx) => rx.test(single));
}

function isDeniedPackageName(pkgName, deniedPackages) {
  const lower = pkgName.toLowerCase();
  return deniedPackages.some((banned) => {
    const b = banned.toLowerCase();
    return lower === b || lower.endsWith(`/${b}`) || lower.includes(b);
  });
}

function resolveDependencyDir(fromDir, depName) {
  let current = fromDir;
  while (true) {
    const candidate = path.join(current, 'node_modules', depName);
    if (fs.existsSync(path.join(candidate, 'package.json'))) {
      return candidate;
    }
    const parent = path.dirname(current);
    if (parent === current || current.length < ROOT_DIR.length) {
      break;
    }
    current = parent;
  }
  const rootCandidate = path.join(ROOT_DIR, 'node_modules', depName);
  if (fs.existsSync(path.join(rootCandidate, 'package.json'))) {
    return rootCandidate;
  }
  return null;
}

function collectRuntimeClosure(rootPkg) {
  const visitedDirs = new Set();
  const packagesByKey = new Map();
  const missingDeps = [];

  const queue = [];
  for (const depName of Object.keys(rootPkg.dependencies || {})) {
    queue.push({ fromDir: ROOT_DIR, name: depName, optional: false });
  }

  while (queue.length > 0) {
    const { fromDir, name, optional } = queue.shift();
    if (HOST_BUILD_TOOL_ROOTS.has(name)) continue;
    const resolvedDir = resolveDependencyDir(fromDir, name);
    if (!resolvedDir) {
      if (!optional) {
        missingDeps.push(`${name} (required from ${path.relative(ROOT_DIR, fromDir) || '.'})`);
      }
      continue;
    }

    const realDir = fs.realpathSync(resolvedDir);
    if (visitedDirs.has(realDir)) continue;
    visitedDirs.add(realDir);

    const pkgJson = readJson(path.join(realDir, 'package.json'));
    const pkgName = pkgJson.name || name;
    const pkgVersion = pkgJson.version || '0.0.0';
    const license = extractPackageLicense(pkgJson, realDir);
    const key = `${pkgName}@${pkgVersion}`;

    if (!packagesByKey.has(key)) {
      let repoUrl = '';
      if (typeof pkgJson.repository === 'string') repoUrl = pkgJson.repository;
      else if (pkgJson.repository?.url) repoUrl = pkgJson.repository.url;
      else if (typeof pkgJson.homepage === 'string') repoUrl = pkgJson.homepage;
      repoUrl = repoUrl.replace(/^git\+/, '').replace(/\.git$/, '');

      packagesByKey.set(key, {
        name: pkgName,
        version: pkgVersion,
        license,
        dir: realDir,
        repoUrl,
        copyright: extractCopyrightLine(realDir, pkgJson),
      });
    }

    const nextDeps = Object.keys(pkgJson.dependencies || {});
    for (const childName of nextDeps) {
      queue.push({ fromDir: realDir, name: childName, optional: false });
    }
    const optDeps = Object.keys(pkgJson.optionalDependencies || {});
    for (const childName of optDeps) {
      queue.push({ fromDir: realDir, name: childName, optional: true });
    }
  }

  return {
    packages: Array.from(packagesByKey.values()).sort((a, b) =>
      `${a.name}@${a.version}`.localeCompare(`${b.name}@${b.version}`)
    ),
    missingDeps,
  };
}

function walkAllNodeModules(nodeModulesRoot) {
  const results = [];
  const stack = [nodeModulesRoot];

  while (stack.length > 0) {
    const dir = stack.pop();
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      continue;
    }

    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      if (entry.name === '.bin' || entry.name === '.cache') continue;

      const fullPath = path.join(dir, entry.name);
      if (entry.name.startsWith('@')) {
        stack.push(fullPath);
        continue;
      }

      const pkgJsonPath = path.join(fullPath, 'package.json');
      if (fs.existsSync(pkgJsonPath)) {
        try {
          const pkgJson = readJson(pkgJsonPath);
          results.push({
            name: pkgJson.name || entry.name,
            version: pkgJson.version || '0.0.0',
            license: extractPackageLicense(pkgJson, fullPath),
            dir: fullPath,
          });
        } catch {
          // ignore malformed temp dirs
        }
        const nestedNm = path.join(fullPath, 'node_modules');
        if (fs.existsSync(nestedNm)) {
          stack.push(nestedNm);
        }
      } else if (entry.name === 'node_modules') {
        stack.push(fullPath);
      }
    }
  }

  return results;
}

function walkRepoTextFiles(startDir) {
  const files = [];
  const stack = [startDir];

  while (stack.length > 0) {
    const dir = stack.pop();
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      continue;
    }

    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      const relPath = path.relative(ROOT_DIR, fullPath).replace(/\\/g, '/');

      if (entry.isDirectory()) {
        if (SKIP_SCAN_DIRS.has(entry.name)) continue;
        stack.push(fullPath);
        continue;
      }

      if (!entry.isFile()) continue;
      const ext = path.extname(entry.name).toLowerCase();
      if (BINARY_EXTENSIONS.has(ext)) continue;
      if (relPath === 'THIRD_PARTY_NOTICES.md' || relPath === 'package-lock.json') continue;

      files.push({ fullPath, relPath });
    }
  }

  return files;
}

function scanAnonymityAndBannedRefs(deniedPackages) {
  const errors = [];
  const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
  const allowedEmailDomains = ['@example.invalid'];
  const bannedRefCheckDirs = ['src/', 'app.json', 'package.json'];

  for (const { fullPath, relPath } of walkRepoTextFiles(ROOT_DIR)) {
    let content;
    try {
      content = fs.readFileSync(fullPath, 'utf8');
    } catch {
      continue;
    }

    const emailMatches = content.match(emailRegex) || [];
    for (const email of emailMatches) {
      const lower = email.toLowerCase();
      const isAllowed = allowedEmailDomains.some((dom) => lower.endsWith(dom));
      if (!isAllowed) {
        errors.push(`Disallowed email address "${email}" found in ${relPath}`);
      }
    }

    const shouldCheckBannedRef = bannedRefCheckDirs.some(
      (prefix) => relPath === prefix || relPath.startsWith(prefix)
    );
    if (shouldCheckBannedRef && relPath !== 'src/data/licenseAllowlist.json') {
      const lowerContent = content.toLowerCase();
      for (const banned of deniedPackages) {
        if (lowerContent.includes(banned.toLowerCase())) {
          errors.push(`Banned package reference "${banned}" found in ${relPath}`);
        }
      }
    }
  }

  // Check git metadata if .git exists and has commits
  if (fs.existsSync(path.join(ROOT_DIR, '.git'))) {
    try {
      const logOut = execFileSync('git', ['log', '--format=%an|%ae|%cn|%ce'], {
        cwd: ROOT_DIR,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      }).trim();
      if (logOut) {
        for (const line of logOut.split(/\r?\n/)) {
          const [an, ae, cn, ce] = line.split('|');
          if (an !== 'One Calendar Contributors' || cn !== 'One Calendar Contributors') {
            errors.push(`Unexpected git commit author/committer name: "${an}" / "${cn}"`);
          }
          if (ae !== 'noreply@example.invalid' || ce !== 'noreply@example.invalid') {
            errors.push(`Unexpected git commit email: "${ae}" / "${ce}"`);
          }
        }
      }
    } catch {
      // No commits yet or git unavailable; skip git history check
    }
  }

  return errors;
}

function auditFonts(fontOnlySet) {
  const fontsDir = path.join(ROOT_DIR, 'assets', 'fonts');
  const errors = [];
  const verifiedFonts = [];

  if (!fs.existsSync(fontsDir)) {
    errors.push('Missing assets/fonts directory.');
    return { errors, verifiedFonts };
  }

  const fontFiles = fs
    .readdirSync(fontsDir, { withFileTypes: true })
    .filter((e) => e.isFile() && /\.(ttf|otf|woff2?)$/i.test(e.name))
    .map((e) => e.name)
    .sort();

  if (fontFiles.length === 0) {
    errors.push('No font files found in assets/fonts.');
    return { errors, verifiedFonts };
  }

  const knownByFile = new Map(BUNDLED_FONT_NOTICES.map((f) => [f.file, f]));
  for (const fileName of fontFiles) {
    const notice = knownByFile.get(fileName);
    if (!notice) {
      errors.push(`Unregistered font file in assets/fonts: ${fileName} (must be verified SIL OFL 1.1)`);
      continue;
    }
    if (!fontOnlySet.has(notice.license) && !fontOnlySet.has('OFL-1.1')) {
      errors.push(`Font ${fileName} license "${notice.license}" is not allowed`);
      continue;
    }
    const stat = fs.statSync(path.join(fontsDir, fileName));
    verifiedFonts.push({ ...notice, sizeBytes: stat.size });
  }

  return { errors, verifiedFonts };
}

function generateThirdPartyNotices(runtimePackages, verifiedFonts) {
  const lines = [
    '# Third-Party Notices',
    '',
    'One Calendar is licensed under the **MIT License** (`LICENSE`).',
    'This file lists third-party open-source runtime packages and bundled fonts included in One Calendar.',
    '',
    '> **License Policy:** All runtime dependencies use verified permissive licenses (`MIT`, `ISC`, `Apache-2.0`, `BSD`, `0BSD`, `CC0-1.0`, `Unlicense`). Bundled subsetted fonts use `SIL OFL 1.1` (fonts only). Zero GPL/AGPL/LGPL/MPL/SSPL dependencies are permitted.',
    '',
    '## Bundled Fonts (SIL Open Font License 1.1)',
    '',
    'The following subsetted fonts in `assets/fonts/` are licensed under the **SIL Open Font License, Version 1.1** (`OFL-1.1`):',
    '',
  ];

  const fontsToWrite = verifiedFonts.length > 0 ? verifiedFonts : BUNDLED_FONT_NOTICES;
  for (const font of fontsToWrite) {
    const sizeNote = font.sizeBytes ? ` (${(font.sizeBytes / 1024).toFixed(1)} KB)` : '';
    lines.push(`- **${font.family}** — \`assets/fonts/${font.file}\`${sizeNote}`);
    lines.push(`  - License: \`${font.license}\``);
    lines.push(`  - ${font.copyright}`);
  }

  lines.push(
    '',
    '## Runtime npm Dependencies',
    '',
    `Total verified runtime packages (direct + transitive): **${runtimePackages.length}**`,
    '',
    '| Package | Version | License | Notice / Repository |',
    '| --- | --- | --- | --- |'
  );

  for (const pkg of runtimePackages) {
    const safeName = pkg.name.replace(/\|/g, '\\|');
    const safeVer = pkg.version.replace(/\|/g, '\\|');
    const safeLic = pkg.license.replace(/\|/g, '\\|');
    const noteParts = [pkg.copyright, pkg.repoUrl].filter(Boolean).join(' — ');
    const safeNote = (noteParts || 'Permissive license verified').replace(/\|/g, '\\|');
    lines.push(`| \`${safeName}\` | \`${safeVer}\` | \`${safeLic}\` | ${safeNote} |`);
  }

  lines.push('');
  const outPath = path.join(ROOT_DIR, 'THIRD_PARTY_NOTICES.md');
  fs.writeFileSync(outPath, lines.join('\n'), 'utf8');
  return outPath;
}

function main() {
  const allowlist = loadAllowlist();
  const allowedRuntimeSet = new Set(allowlist.allowedRuntimeLicenses);
  const fontOnlySet = new Set(allowlist.fontOnlyLicenses);
  const devInfoSet = new Set(allowlist.devOnlyInformationalLicenses);
  const deniedRegexes = allowlist.deniedLicensePatterns.map((p) => new RegExp(p, 'i'));
  const nonMplDeniedRegexes = allowlist.deniedLicensePatterns
    .filter((p) => !/MPL/i.test(p))
    .map((p) => new RegExp(p, 'i'));

  const rootPkgPath = path.join(ROOT_DIR, 'package.json');
  if (!fs.existsSync(rootPkgPath)) {
    console.error('ERROR: package.json not found in repository root.');
    process.exit(1);
  }
  const rootPkg = readJson(rootPkgPath);

  const nodeModulesPath = path.join(ROOT_DIR, 'node_modules');
  if (!fs.existsSync(nodeModulesPath)) {
    console.error('ERROR: node_modules not found. Run npm install before running license-audit.');
    process.exit(1);
  }

  const failures = [];
  const infoNotes = [];

  // 1. Audit full transitive closure of runtime dependencies
  const { packages: runtimePackages, missingDeps } = collectRuntimeClosure(rootPkg);
  for (const missing of missingDeps) {
    failures.push(`Missing runtime dependency in node_modules: ${missing}`);
  }

  for (const pkg of runtimePackages) {
    if (isDeniedPackageName(pkg.name, allowlist.deniedPackages)) {
      failures.push(`Banned runtime package detected: ${pkg.name}@${pkg.version}`);
      continue;
    }
    if (fontOnlySet.has(pkg.license)) {
      failures.push(`Font-only license "${pkg.license}" is not allowed for npm runtime package ${pkg.name}@${pkg.version}`);
      continue;
    }
    if (isLicenseDenied(pkg.license, deniedRegexes, allowedRuntimeSet)) {
      failures.push(`Denied license "${pkg.license}" on runtime package ${pkg.name}@${pkg.version}`);
      continue;
    }
    if (!isLicensePermitted(pkg.license, allowedRuntimeSet)) {
      failures.push(`Non-allowlisted license "${pkg.license}" on runtime package ${pkg.name}@${pkg.version}`);
    }
  }

  // 2. Audit ALL installed node_modules (including devDependencies) against hard-deny list
  const allInstalled = walkAllNodeModules(nodeModulesPath);
  const runtimeKeySet = new Set(runtimePackages.map((p) => `${p.name}@${p.version}`));
  const seenDevInfo = new Set();

  for (const pkg of allInstalled) {
    const key = `${pkg.name}@${pkg.version}`;
    if (isDeniedPackageName(pkg.name, allowlist.deniedPackages)) {
      failures.push(`Banned package installed in node_modules: ${pkg.name}@${pkg.version}`);
      continue;
    }
    if (isLicenseDenied(pkg.license, deniedRegexes, allowedRuntimeSet)) {
      if (
        !runtimeKeySet.has(key) &&
        isUpstreamMetroLightningCss(pkg) &&
        !isLicenseDenied(pkg.license, nonMplDeniedRegexes, allowedRuntimeSet)
      ) {
        if (!seenDevInfo.has(key)) {
          seenDevInfo.add(key);
          infoNotes.push(
            `Upstream @expo/metro-config host build tool ${key} uses "${pkg.license}" (not bundled into the mobile app)`
          );
        }
        continue;
      }
      failures.push(`Hard-denied license "${pkg.license}" installed in node_modules: ${pkg.name}@${pkg.version}`);
      continue;
    }
    if (!runtimeKeySet.has(key) && !isLicensePermitted(pkg.license, allowedRuntimeSet)) {
      if (!seenDevInfo.has(key)) {
        seenDevInfo.add(key);
        if (devInfoSet.has(normalizeSpdxToken(pkg.license))) {
          infoNotes.push(`Host/dev-only transitive package ${key} has non-copyleft metadata license "${pkg.license}"`);
        } else {
          infoNotes.push(`Host/dev-only package ${key} has license "${pkg.license}" (not copyleft-denied)`);
        }
      }
    }
  }

  // 3. Audit bundled fonts (SIL OFL 1.1 strictly for assets/fonts/*)
  const { errors: fontErrors, verifiedFonts } = auditFonts(fontOnlySet);
  failures.push(...fontErrors);

  // 4. Audit anonymity (no personal emails/authors) & banned references
  const anonErrors = scanAnonymityAndBannedRefs(allowlist.deniedPackages);
  failures.push(...anonErrors);

  // Output summary
  console.log(`Runtime packages audited: ${runtimePackages.length}`);
  console.log(`Total installed node_modules entries scanned: ${allInstalled.length}`);
  console.log(`Bundled fonts audited: ${verifiedFonts.length}`);

  for (const note of infoNotes) {
    console.log(`[INFO] ${note}`);
  }

  if (failures.length > 0) {
    console.error('\nLicense / Anonymity Audit FAILED:');
    for (const err of failures) {
      console.error(`  - ${err}`);
    }
    process.exit(1);
  }

  const noticesPath = generateThirdPartyNotices(runtimePackages, verifiedFonts);
  console.log(`\nAudit PASSED. Updated ${path.relative(ROOT_DIR, noticesPath)}.`);
}

main();
