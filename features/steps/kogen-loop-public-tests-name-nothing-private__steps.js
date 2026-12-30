'use strict';
const {Then} = require('@cucumber/cucumber');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const Module = require('node:module');
const os = require('node:os');
const path = require('node:path');
const {execFileSync} = require('node:child_process');

const P = 'kogen-loop-public-tests-name-nothing-private: ';
const TARGETS = [
  'features/steps/l_public_ready.js',
  'features/steps/l-public-tree-private-paths__public.js',
  'features/steps/l_parallel_tests_sys.js'
];
const CHECKERS = [
  'features/steps/l_public_ready.js',
  'features/steps/l-public-tree-private-paths__public.js'
];
const FORBIDDEN_DIGESTS = new Set([
  '870f81f161174c6800dffcd6b033acaf923ac8df59bc27c0df42b5e46fcdfd9b',
  '7a1aaddfa9268a25218724d75d22c47df5a569f1cf8a6aec11454029e6511648',
  '865c0775d5ea10b011381b9aad8723e91901eb278989e25bbd59af552e8e60a6',
  'b8c443681899fb452aa0ea3cd3ff3d8f70f80bb93ec8bad4d4af22ce727732c5',
  '9481e4168762012d54a7c6a2bacebbeea1b8169e1d2de2fe261c9ac31ce3efcc',
  '874e8810c75ba0dbc0543620dc2dd0a3b050326537a8ee9cc3b1a14ab23ca4f5',
  '0e7dbf532d5efbdf5e581ed8a9f3189aff836a5df2092976e12f8deb5c14ebdb'
]);

const sha256 = s => crypto.createHash('sha256').update(s).digest('hex');

function collectCandidates(text) {
  const out = new Set();
  const addTokens = s => {
    for (const m of s.matchAll(/[a-z0-9][a-z0-9-]*/gi)) out.add(m[0].toLowerCase());
  };
  addTokens(text);
  const joined = text.replace(/['"]\s*\+\s*['"]/g, '');
  addTokens(joined);
  for (const m of joined.matchAll(/([a-z0-9-]+)\(\?:([^)]+)\)/gi)) {
    const prefix = m[1].toLowerCase();
    for (const alt of m[2].split('|')) {
      const part = alt.trim().toLowerCase();
      out.add(part);
      out.add(prefix + part);
    }
  }
  return out;
}

function loadSteps(relPath) {
  const abs = path.resolve(relPath);
  const steps = new Map();
  const shim = {
    Given(pattern, ...rest) { steps.set(pattern, rest.at(-1)); },
    When(pattern, ...rest) { steps.set(pattern, rest.at(-1)); },
    Then(pattern, ...rest) { steps.set(pattern, rest.at(-1)); }
  };
  const origLoad = Module._load;
  Module._load = function (request, parent, isMain) {
    if (request === '@cucumber/cucumber') return shim;
    return origLoad.apply(this, arguments);
  };
  try {
    delete require.cache[abs];
    require(abs);
  } finally {
    Module._load = origLoad;
    delete require.cache[abs];
  }
  return steps;
}

function extractHostNames(text) {
  const joined = text.replace(/['"]\s*\+\s*['"]/g, '');
  const names = [];
  for (const m of joined.matchAll(/new RegExp\((['"])([a-z0-9-]+-)\(\?:([^)]+)\)\1/gi)) {
    const prefix = m[2];
    const alts = m[3].split('|').map(s => s.trim()).filter(Boolean);
    if (alts.length >= 2) {
      for (const alt of alts) names.push(prefix + alt);
    }
  }
  return names;
}

function expectFailure(fn, label) {
  let failed = false;
  try {
    fn();
  } catch {
    failed = true;
  }
  assert.ok(failed, `${label} did not fail the name check`);
}

function checkWithStepFile(relPath) {
  const text = fs.readFileSync(relPath, 'utf8');
  const hostNames = extractHostNames(text);
  assert.ok(hostNames.length >= 4, `${relPath}: expected at least 4 host-name forms in the name check, got ${hostNames.length}`);
  const realDigests = [];
  for (const name of hostNames) {
    const lower = name.toLowerCase();
    const fullDigest = sha256(lower);
    if (FORBIDDEN_DIGESTS.has(fullDigest)) realDigests.push(fullDigest);
    const dash = lower.indexOf('-');
    if (dash !== -1) {
      const suffixDigest = sha256(lower.slice(dash + 1));
      if (FORBIDDEN_DIGESTS.has(suffixDigest)) realDigests.push(suffixDigest);
    }
  }
  assert.deepEqual(realDigests, [], `${relPath}: name check still uses real private host names instead of made-up names`);
  const samples = [
    '/Users/example-user/repo',
    '/home/example-user/repo',
    '~/work.noindex/src/example',
    ...hostNames
  ];
  const steps = loadSteps(relPath);
  if (relPath === 'features/steps/l_public_ready.js') {
    const fn = steps.get('tracked public documentation has no private identity or setup residues');
    assert.equal(typeof fn, 'function', `${relPath}: missing residue check step`);
    const origCwd = process.cwd();
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kogen-name-check-'));
    try {
      execFileSync('git', ['init', '-q'], {cwd: dir});
      fs.mkdirSync(path.join(dir, 'docs'), {recursive: true});
      const sampleFile = path.join(dir, 'docs', 'sample.md');
      fs.writeFileSync(sampleFile, 'clean\n');
      execFileSync('git', ['add', 'docs/sample.md'], {cwd: dir});
      process.chdir(dir);
      fn();
      for (const sample of samples) {
        fs.writeFileSync(sampleFile, sample + '\n');
        expectFailure(() => fn(), `${relPath} on "${sample}"`);
      }
    } finally {
      process.chdir(origCwd);
      fs.rmSync(dir, {recursive: true, force: true});
    }
    return;
  }
  const fn = steps.get('l-public-tree-private-paths: {string} has no home path, runner host or personal name');
  assert.equal(typeof fn, 'function', `${relPath}: missing residue check step`);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kogen-name-check-'));
  try {
    const sampleFile = path.join(dir, 'sample.md');
    fs.writeFileSync(sampleFile, 'clean\n');
    fn(sampleFile);
    for (const sample of samples) {
      fs.writeFileSync(sampleFile, sample + '\n');
      expectFailure(() => fn(sampleFile), `${relPath} on "${sample}"`);
    }
  } finally {
    fs.rmSync(dir, {recursive: true, force: true});
  }
}

Then(P + 'none of the three step files holds a real private machine or account name, whole or split', function () {
  const hits = [];
  for (const rel of TARGETS) {
    const text = fs.readFileSync(rel, 'utf8');
    for (const cand of collectCandidates(text)) {
      if (FORBIDDEN_DIGESTS.has(sha256(cand))) {
        hits.push(`${rel}: forbidden private name digest ${sha256(cand)}`);
      }
    }
  }
  assert.deepEqual(hits, [], hits.join('\n'));
});

Then(P + 'the author name pattern stays in the two name-check step files', function () {
  const expected = "new RegExp('almir' + 'sarajcic', 'i')";
  for (const rel of CHECKERS) {
    const text = fs.readFileSync(rel, 'utf8');
    assert.ok(text.includes(expected), `${rel}: missing author name pattern`);
  }
});

Then(P + 'each made-up name form placed in a file read by {string} fails that check', function (relPath) {
  assert.ok(CHECKERS.includes(relPath), `unexpected checker file ${relPath}`);
  checkWithStepFile(relPath);
});
