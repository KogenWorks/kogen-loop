'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {Given, When, Then} = require('@cucumber/cucumber');

const P = 'loop-read-file-notes-end-line-past-end: ';
const DRIVER = 'features/steps/loop-read-file-notes-end-line-past-end__driver/main.go';

// A step text writes a newline as \n and a tab as \t.
function unescape(s) {
  return s.replace(/\\n/g, '\n').replace(/\\t/g, '\t');
}

function detail(world) {
  return JSON.stringify(world.readResult);
}

function runRead(world, file, startLine, endLine) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'read-file-end-line-'));
  try {
    const bin = path.join(dir, 'driver');
    const build = spawnSync('go', ['build', '-o', bin, DRIVER], {encoding: 'utf8', timeout: 100000});
    assert.equal(build.status, 0, 'go build ' + DRIVER + '\n' + build.stdout + build.stderr);
    const input = {files: world.readFiles || [], path: file, start_line: startLine, end_line: endLine};
    const r = spawnSync(bin, [], {input: JSON.stringify(input), encoding: 'utf8', timeout: 20000, maxBuffer: 1 << 24});
    assert.equal(r.status, 0, 'read_file driver\n' + r.stdout + r.stderr);
    world.readResult = JSON.parse(r.stdout);
  } finally {
    fs.rmSync(dir, {recursive: true, force: true});
  }
}

Given(P + 'a workspace file {string} holding {string}', function (name, content) {
  this.readFiles = (this.readFiles || []).concat([{name, content: unescape(content)}]);
});

When(P + 'the model calls read_file on {string} with end_line {int}', {timeout: 120000}, function (file, end) {
  runRead(this, file, null, end);
});

When(P + 'the model calls read_file on {string} with start_line {int} and end_line {int}', {timeout: 120000}, function (file, start, end) {
  runRead(this, file, start, end);
});

Then(P + 'the result text is exactly {string}', function (text) {
  assert.equal(this.readResult.text, unescape(text), detail(this));
});

Then(P + 'the result text does not contain {string}', function (text) {
  assert.ok(!this.readResult.text.includes(unescape(text)), 'result contains ' + JSON.stringify(text) + ': ' + detail(this));
});

Then(P + 'the error kind is {string}', function (kind) {
  assert.equal(this.readResult.kind, kind, detail(this));
});
