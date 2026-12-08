'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {Given, When, Then} = require('@cucumber/cucumber');

const DRIVER = 'features/steps/search-text-literal-prefilter__driver/main.go';
let driverBinary;

function driver() {
  if (driverBinary) return driverBinary;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'stlp-driver-'));
  const bin = path.join(dir, 'driver');
  const r = spawnSync('go', ['build', '-o', bin, DRIVER], {encoding: 'utf8', timeout: 100000});
  assert.equal(r.status, 0, 'go build -o ' + bin + ' ' + DRIVER + ': ' + (r.error ? r.error.message : 'exit ' + r.status) + '\n' + r.stdout + r.stderr);
  driverBinary = bin;
  return bin;
}

// Git and the tools see a private HOME and no system or global Git configuration.
function hermetic(home) {
  const env = {};
  for (const [k, v] of Object.entries(process.env)) if (!k.startsWith('GIT_')) env[k] = v;
  return Object.assign(env, {HOME: home, XDG_CONFIG_HOME: path.join(home, '.config'), GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: path.join(home, 'gitconfig')});
}

function git(world, ...args) {
  const r = spawnSync('git', args, {cwd: world.stlp.root, env: hermetic(world.stlp.home), encoding: 'utf8', timeout: 60000});
  assert.equal(r.status, 0, 'git ' + args.join(' ') + ': ' + (r.error ? r.error.message : 'exit ' + r.status) + '\n' + r.stdout + r.stderr);
}

function call(world, input) {
  const env = world.stlp.home ? hermetic(world.stlp.home) : process.env;
  const r = spawnSync(driver(), [], {input: JSON.stringify(input), env, encoding: 'utf8', timeout: 100000});
  const context = 'driver ' + JSON.stringify(input) + ': ' + (r.error ? r.error.message : 'exit ' + r.status) + '\n' + r.stdout + r.stderr;
  assert.ok(!r.error, context);
  assert.equal(r.status, 0, context);
  return JSON.parse(r.stdout);
}

function grepCall(world) {
  const last = world.stlp.last;
  assert.ok(last, 'search_text was not called');
  const greps = (last.calls || []).filter(a => a[0] === 'grep');
  assert.equal(greps.length, 1, 'expected exactly one recorded grep invocation for pattern ' + JSON.stringify(last.pattern) + ', recorded Git calls: ' + JSON.stringify(last.calls));
  return greps[0];
}

function hasPair(argv, a, b) {
  return argv.some((x, i) => x === a && argv[i + 1] === b);
}

Given('search-text-literal-prefilter: a Git runner that records its calls', function () {
  this.stlp = {};
});

When('search-text-literal-prefilter: search_text is called with the pattern {string}', {timeout: 120000}, function (pattern) {
  if (this.stlp.root) {
    const res = call(this, {mode: 'real', root: this.stlp.root, pattern});
    this.stlp.last = {pattern, text: res.text, kind: res.error_kind, calls: res.calls, error: res.error};
  } else {
    const res = call(this, {mode: 'record', pattern});
    this.stlp.last = {pattern, text: res.text, kind: res.error_kind, calls: res.calls, error: res.error};
  }
  assert.equal(this.stlp.last.error, undefined, 'search_text for ' + JSON.stringify(pattern) + ' returned a Go error: ' + this.stlp.last.error);
});

Then('search-text-literal-prefilter: exactly one grep invocation was recorded', function () {
  grepCall(this);
});

Then('search-text-literal-prefilter: the grep invocation has the argument {string}', function (arg) {
  const argv = grepCall(this);
  assert.ok(argv.includes(arg), 'grep arguments ' + JSON.stringify(argv) + ' lack ' + JSON.stringify(arg));
});

Then('search-text-literal-prefilter: the grep invocation lacks the argument {string}', function (arg) {
  const argv = grepCall(this);
  assert.ok(!argv.includes(arg), 'grep arguments ' + JSON.stringify(argv) + ' carry ' + JSON.stringify(arg));
});

Then('search-text-literal-prefilter: the grep invocation has the argument {string} followed by {string}', function (a, b) {
  const argv = grepCall(this);
  assert.ok(hasPair(argv, a, b), 'grep arguments ' + JSON.stringify(argv) + ' lack ' + JSON.stringify(a) + ' followed by ' + JSON.stringify(b));
});

Then('search-text-literal-prefilter: the grep invocation lacks the argument {string} followed by {string}', function (a, b) {
  const argv = grepCall(this);
  assert.ok(!hasPair(argv, a, b), 'grep arguments ' + JSON.stringify(argv) + ' carry ' + JSON.stringify(a) + ' followed by ' + JSON.stringify(b));
});

Then('search-text-literal-prefilter: the caller contract describes the literal route next to the empty-pattern sentence', function () {
  const doc = fs.readFileSync('docs/contract/loop-v1.md', 'utf8');
  const para = doc.split('\n\n').find(p => p.startsWith('**Printed paths.**'));
  assert.ok(para, 'caller contract must contain the Printed paths passage');
  const sentences = para.split(/\. (?=[A-Z`])/);
  const empty = sentences.findIndex(s => s.includes('the empty pattern lists every line'));
  assert.ok(empty >= 0, 'the sentence about the empty pattern must stay in the Printed paths passage');
  const fixed = sentences.findIndex(s => s.includes('-F'));
  assert.ok(fixed >= 0, 'the Printed paths passage must name the -F fixed-string argument');
  assert.match(sentences[fixed], /literal prefix|LiteralPrefix/, 'the sentence with -F must say a plain literal pattern is one whose whole text is its literal prefix');
  assert.ok(Math.abs(fixed - empty) <= 1, 'the -F literal route (sentence ' + fixed + ') must be the sentence of, or next to, the empty-pattern sentence (sentence ' + empty + ')');
});

Given('search-text-literal-prefilter: a temporary Git repository with the tracked file {string} and the untracked file {string}, each holding the lines {string} and {string}', function (tracked, untracked, l1, l2) {
  const base = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'stlp-')));
  const home = path.join(base, 'home');
  const root = path.join(base, 'repo');
  fs.mkdirSync(home);
  fs.mkdirSync(root);
  fs.writeFileSync(path.join(home, 'gitconfig'), '');
  this.stlp = {home, root};
  git(this, 'init', '-q');
  for (const name of [tracked, untracked]) fs.writeFileSync(path.join(root, name), l1 + '\n' + l2 + '\n');
  git(this, 'add', '--', tracked);
});

Then('search-text-literal-prefilter: the result lines are exactly the following, in any order:', function (doc) {
  const last = this.stlp.last;
  assert.ok(last, 'search_text was not called');
  const want = doc.split('\n').filter(Boolean).sort();
  const got = last.text.split('\n').filter(Boolean).sort();
  assert.deepEqual(got, want, 'search_text for ' + JSON.stringify(last.pattern) + ' returned ' + JSON.stringify(last.text));
});

Then('search-text-literal-prefilter: the result text is {string}', function (text) {
  const last = this.stlp.last;
  assert.ok(last, 'search_text was not called');
  assert.equal(last.text, text, 'search_text for ' + JSON.stringify(last.pattern) + ' returned ' + JSON.stringify(last.text));
});

Then('search-text-literal-prefilter: the result has no error kind', function () {
  const last = this.stlp.last;
  assert.ok(last, 'search_text was not called');
  assert.equal(last.kind, '', 'search_text for ' + JSON.stringify(last.pattern) + ' returned error kind ' + JSON.stringify(last.kind) + ' with text ' + JSON.stringify(last.text));
});
