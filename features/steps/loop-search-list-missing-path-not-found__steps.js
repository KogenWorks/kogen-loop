'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {Given, When, Then} = require('@cucumber/cucumber');

const DRIVER = 'features/steps/loop-search-list-missing-path-not-found__driver/main.go';
let driverBinary;

function driver() {
  if (driverBinary) return driverBinary;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lslmp-driver-'));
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
  const w = world.lslmp;
  const r = spawnSync('git', args, {cwd: w.root, env: hermetic(w.home), encoding: 'utf8', timeout: 60000});
  assert.equal(r.status, 0, 'git ' + args.join(' ') + ': ' + (r.error ? r.error.message : 'exit ' + r.status) + '\n' + r.stdout + r.stderr);
}

function call(world, tool, args) {
  const w = world.lslmp;
  assert.ok(w && w.root, 'the temporary Git repository was not created');
  const input = {root: w.root, tool, args};
  const r = spawnSync(driver(), [], {input: JSON.stringify(input), env: hermetic(w.home), encoding: 'utf8', timeout: 100000});
  const context = 'driver ' + JSON.stringify(input) + ': ' + (r.error ? r.error.message : 'exit ' + r.status) + '\n' + r.stdout + r.stderr;
  assert.ok(!r.error, context);
  assert.equal(r.status, 0, context);
  const res = JSON.parse(r.stdout);
  assert.equal(res.error, undefined, tool + ' returned a Go error: ' + res.error);
  w.last = {tool, args, text: res.text, kind: res.error_kind};
}

function last(world) {
  assert.ok(world.lslmp && world.lslmp.last, 'no tool was called');
  return world.lslmp.last;
}

Given('loop-search-list-missing-path-not-found: a temporary Git repository with the tracked file {string} holding the line {string}', function (name, line) {
  const base = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'lslmp-')));
  const home = path.join(base, 'home');
  const root = path.join(base, 'repo');
  fs.mkdirSync(home);
  fs.mkdirSync(root);
  fs.writeFileSync(path.join(home, 'gitconfig'), '');
  this.lslmp = {home, root};
  git(this, 'init', '-q');
  fs.writeFileSync(path.join(root, name), line + '\n');
  git(this, 'add', '--', name);
});

Given('loop-search-list-missing-path-not-found: the folder {string} exists in it and holds no file', function (name) {
  fs.mkdirSync(path.join(this.lslmp.root, name));
  assert.deepEqual(fs.readdirSync(path.join(this.lslmp.root, name)), []);
});

When('loop-search-list-missing-path-not-found: list_files is called with the path {string}', {timeout: 120000}, function (p) {
  call(this, 'list_files', {path: p});
});

When('loop-search-list-missing-path-not-found: search_text is called with the pattern {string} and the path {string}', {timeout: 120000}, function (pattern, p) {
  call(this, 'search_text', {pattern, path: p});
});

Then('loop-search-list-missing-path-not-found: the tool result text is exactly {string}', function (want) {
  const l = last(this);
  assert.equal(l.text, want, l.tool + ' ' + JSON.stringify(l.args) + ' returned text ' + JSON.stringify(l.text) + ' (error kind ' + JSON.stringify(l.kind) + ')');
});

Then('loop-search-list-missing-path-not-found: the tool result has the error kind {string}', function (kind) {
  const l = last(this);
  assert.equal(l.kind, kind, l.tool + ' ' + JSON.stringify(l.args) + ' returned error kind ' + JSON.stringify(l.kind) + ' with text ' + JSON.stringify(l.text));
});

Then('loop-search-list-missing-path-not-found: the tool result is not an error', function () {
  const l = last(this);
  assert.equal(l.kind, '', l.tool + ' ' + JSON.stringify(l.args) + ' returned error kind ' + JSON.stringify(l.kind) + ' with text ' + JSON.stringify(l.text));
});
