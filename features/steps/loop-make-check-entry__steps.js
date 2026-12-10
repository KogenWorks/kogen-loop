'use strict';

const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {When, Then, AfterAll} = require('@cucumber/cucumber');
const prefix = 'loop-make-check-entry: ';
const scratchDirs = [];

function scratch() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'loop-make-check-'));
  scratchDirs.push(dir);
  return dir;
}

function runMake(args, cwd, env) {
  const result = spawnSync('make', args, {
    cwd, env: env || process.env, encoding: 'utf8', timeout: 60000,
  });
  assert.ifError(result.error);
  assert.equal(result.signal, null, 'make terminated by signal');
  return {status: result.status, stdout: result.stdout, stderr: result.stderr};
}

// Writes fake gofmt and go programs that append the command they were given
// to a log and fail on demand, so no real Go check runs in a scratch copy.
function fakeToolchain(dir) {
  const bin = path.join(dir, 'bin');
  fs.mkdirSync(bin);
  fs.writeFileSync(path.join(bin, 'gofmt'),
    '#!/bin/sh\necho "gofmt $*" >> "$FAKE_LOG"\n' +
    'if [ "$FAKE_FAIL" = "gofmt" ]; then echo bad.go; fi\nexit 0\n', {mode: 0o755});
  fs.writeFileSync(path.join(bin, 'go'),
    '#!/bin/sh\necho "go $*" >> "$FAKE_LOG"\n' +
    'if [ "$FAKE_FAIL" = "go $1" ]; then exit 1; fi\nexit 0\n', {mode: 0o755});
  return bin;
}

When(prefix + 'I run make -n check in the repository root', function () {
  this.makeResult = runMake(['-n', 'check'], process.cwd());
});

Then(prefix + 'make succeeded and printed exactly these commands:', function (text) {
  assert.equal(this.makeResult.status, 0, 'make -n check failed: ' + this.makeResult.stdout + this.makeResult.stderr);
  assert.equal(this.makeResult.stdout, text.trimEnd() + '\n');
});

Then(prefix + 'make -n check in a scratch copy of the Makefile with an existing file named check still prints exactly these commands:', function (text) {
  const dir = scratch();
  fs.copyFileSync(path.join(process.cwd(), 'Makefile'), path.join(dir, 'Makefile'));
  fs.writeFileSync(path.join(dir, 'check'), 'not a target file\n');
  const result = runMake(['-n', 'check'], dir);
  assert.equal(result.status, 0, 'make -n check failed: ' + result.stdout + result.stderr);
  assert.equal(result.stdout, text.trimEnd() + '\n');
});

When(prefix + 'I run make check in a scratch copy of the Makefile where {string} fails', function (failing) {
  const dir = scratch();
  fs.copyFileSync(path.join(process.cwd(), 'Makefile'), path.join(dir, 'Makefile'));
  const bin = fakeToolchain(dir);
  const log = path.join(dir, 'commands.log');
  fs.writeFileSync(log, '');
  const env = {...process.env, PATH: bin + path.delimiter + process.env.PATH, FAKE_LOG: log, FAKE_FAIL: failing};
  this.makeResult = runMake(['check'], dir, env);
  this.fakeLog = log;
  this.failing = failing;
});

Then(prefix + 'make exited non-zero', function () {
  assert.notEqual(this.makeResult.status, 0, 'make check must exit non-zero when ' + this.failing + ' fails: ' + this.makeResult.stdout + this.makeResult.stderr);
});

Then(prefix + 'make exited zero', function () {
  assert.equal(this.makeResult.status, 0, 'make check failed with no failing command: ' + this.makeResult.stdout + this.makeResult.stderr);
});

Then(prefix + 'the commands that ran were exactly:', function (text) {
  assert.equal(fs.readFileSync(this.fakeLog, 'utf8'), text.trimEnd() + '\n',
    'commands run by make check when ' + this.failing + ' fails');
});

Then(prefix + 'README.md has a paragraph telling the reader to run {string} before finishing a change', function (command) {
  const readme = fs.readFileSync('README.md', 'utf8');
  const found = readme.split(/\n\s*\n/).some(paragraph =>
    paragraph.includes(command) && /before/i.test(paragraph) && /change/i.test(paragraph));
  assert.ok(found, 'README.md must have a paragraph with ' + command + ', "before" and "change"');
});

Then(prefix + 'the repository root has a Makefile', function () {
  assert.ok(fs.statSync('Makefile').isFile(), 'Makefile must be a regular file at the repository root');
});

Then(prefix + '{word} has the SHA-256 {string}', function (file, digest) {
  const actual = crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
  assert.equal(actual, digest, file + ' must be byte-for-byte unchanged');
});

AfterAll(function () {
  for (const dir of scratchDirs) fs.rmSync(dir, {recursive: true, force: true});
});
