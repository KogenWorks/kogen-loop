'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {Given, When, Then} = require('@cucumber/cucumber');

const P = 'loop-search-text-refuses-empty-pattern: ';
const DRIVER = 'features/steps/loop-search-text-refuses-empty-pattern__driver/main.go';
let driverBinary;

function driver() {
  if (driverBinary) return driverBinary;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'stkep-driver-'));
  const bin = path.join(dir, 'driver');
  const r = spawnSync('go', ['build', '-o', bin, DRIVER], {encoding: 'utf8', timeout: 100000});
  assert.equal(r.status, 0, 'go build -o ' + bin + ' ' + DRIVER + ': ' + (r.error ? r.error.message : 'exit ' + r.status) + '\n' + r.stdout + r.stderr);
  driverBinary = bin;
  return bin;
}

// A step text writes a newline as the two characters \n.
function unescape(s) {
  return s.replace(/\\n/g, '\n');
}

// Git and the tools see a private HOME and no system or global Git configuration.
function hermetic(home) {
  const env = {};
  for (const [k, v] of Object.entries(process.env)) if (!k.startsWith('GIT_')) env[k] = v;
  return Object.assign(env, {HOME: home, XDG_CONFIG_HOME: path.join(home, '.config'), GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: path.join(home, 'gitconfig')});
}

function git(world, ...args) {
  const w = world.stkep;
  const r = spawnSync('git', args, {cwd: w.root, env: hermetic(w.home), encoding: 'utf8', timeout: 60000});
  assert.equal(r.status, 0, 'git ' + args.join(' ') + ': ' + (r.error ? r.error.message : 'exit ' + r.status) + '\n' + r.stdout + r.stderr);
}

function call(world, args) {
  const w = world.stkep;
  assert.ok(w && w.root, 'the temporary Git repository was not created');
  const input = {root: w.root, args};
  const r = spawnSync(driver(), [], {input: JSON.stringify(input), env: hermetic(w.home), encoding: 'utf8', timeout: 100000});
  const context = 'driver ' + JSON.stringify(input) + ': ' + (r.error ? r.error.message : 'exit ' + r.status) + '\n' + r.stdout + r.stderr;
  assert.ok(!r.error, context);
  assert.equal(r.status, 0, context);
  const res = JSON.parse(r.stdout);
  assert.equal(res.error, undefined, 'search_text returned a Go error: ' + res.error);
  w.last = {args, text: res.text, kind: res.error_kind, malformed: res.malformed_class};
}

function last(world) {
  assert.ok(world.stkep && world.stkep.last, 'search_text was not called');
  return world.stkep.last;
}

function detail(l) {
  return 'search_text ' + JSON.stringify(l.args) + ' returned text ' + JSON.stringify(l.text) + ', error kind ' + JSON.stringify(l.kind) + ', malformed class ' + JSON.stringify(l.malformed);
}

Given(P + 'a temporary Git repository with the tracked file {string} holding {string}', function (name, content) {
  const base = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'stkep-')));
  const home = path.join(base, 'home');
  const root = path.join(base, 'repo');
  fs.mkdirSync(home);
  fs.mkdirSync(root);
  fs.writeFileSync(path.join(home, 'gitconfig'), '');
  this.stkep = {home, root};
  git(this, 'init', '-q');
  fs.writeFileSync(path.join(root, name), unescape(content));
  git(this, 'add', '--', name);
});

When(P + 'search_text is called with the pattern {string}', {timeout: 120000}, function (pattern) {
  call(this, {pattern});
});

When(P + 'search_text is called without a pattern argument', {timeout: 120000}, function () {
  call(this, {});
});

When(P + 'search_text is called with the pattern {string} and the path {string}', {timeout: 120000}, function (pattern, p) {
  call(this, {pattern, path: p});
});

Then(P + 'the tool result text is exactly {string}', function (want) {
  const l = last(this);
  assert.equal(l.text, unescape(want), detail(l));
});

Then(P + 'the tool result has the error kind {string}', function (kind) {
  const l = last(this);
  assert.equal(l.kind, kind, detail(l));
});

Then(P + 'the tool result has the malformed class {string}', function (cls) {
  const l = last(this);
  assert.equal(l.malformed, cls, detail(l));
  assert.equal(l.kind, '', detail(l));
});

Then(P + 'the tool result is not an error', function () {
  const l = last(this);
  assert.equal(l.kind, '', detail(l));
  assert.equal(l.malformed, '', detail(l));
});
