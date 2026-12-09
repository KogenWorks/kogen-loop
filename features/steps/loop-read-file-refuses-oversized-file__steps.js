'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {Given, When, Then} = require('@cucumber/cucumber');

const P = 'loop-read-file-refuses-oversized-file: ';
const DRIVER = 'features/steps/loop-read-file-refuses-oversized-file__driver/main.go';

// A step text writes a tab as the two characters \t.
function unescape(s) {
  return s.replace(/\\t/g, '\t');
}

function detail(world) {
  return JSON.stringify({text: world.readResult.text.slice(0, 300), kind: world.readResult.kind});
}

function runRead(world, file, startLine, endLine) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'read-file-oversized-'));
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

Given(P + 'a workspace file {string} of {int} bytes of the letter a', function (name, count) {
  this.readFiles = (this.readFiles || []).concat([{name, prefix: '', a: count}]);
});

Given(P + 'a workspace file {string} made of the line {string} followed by a newline and then {int} bytes of the letter a', function (name, line, count) {
  this.readFiles = (this.readFiles || []).concat([{name, prefix: line + '\n', a: count}]);
});

When(P + 'the model calls read_file on {string}', {timeout: 120000}, function (file) {
  runRead(this, file, null, null);
});

When(P + 'the model calls read_file on {string} with start_line {int} and end_line {int}', {timeout: 120000}, function (file, start, end) {
  runRead(this, file, start, end);
});

When(P + 'the model calls read_file on {string} with end_line {int}', {timeout: 120000}, function (file, end) {
  runRead(this, file, null, end);
});

Then(P + 'the result text is {string}', function (text) {
  assert.equal(this.readResult.text, unescape(text), detail(this));
});

Then(P + 'the result text does not contain {string}', function (text) {
  assert.ok(!this.readResult.text.includes(text), detail(this));
});
