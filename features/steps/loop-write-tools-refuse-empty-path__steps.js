'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {Given, When, Then} = require('@cucumber/cucumber');

const P = 'loop-write-tools-refuse-empty-path: ';
const DRIVER = 'features/steps/loop-write-tools-refuse-empty-path__driver/main.go';

// A step text writes a newline as backslash-n and a tab as backslash-t.
function unescape(s) {
  return s.replace(/\\n/g, '\n').replace(/\\t/g, '\t');
}

function detail(world) {
  return JSON.stringify(world.writeResult);
}

function run(world, tool, args) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'write-empty-path-'));
  try {
    const bin = path.join(dir, 'driver');
    const build = spawnSync('go', ['build', '-o', bin, DRIVER], {encoding: 'utf8', timeout: 100000});
    assert.equal(build.status, 0, 'go build ' + DRIVER + '\n' + build.stdout + build.stderr);
    const input = {tool, files: world.writeFiles || [], args};
    const r = spawnSync(bin, [], {input: JSON.stringify(input), encoding: 'utf8', timeout: 20000, maxBuffer: 1 << 24});
    assert.equal(r.status, 0, 'write driver\n' + r.stdout + r.stderr);
    world.writeResult = JSON.parse(r.stdout);
  } finally {
    fs.rmSync(dir, {recursive: true, force: true});
  }
}

Given(P + 'a workspace file {string} holding {string}', function (name, content) {
  this.writeFiles = (this.writeFiles || []).concat([{name, content: unescape(content)}]);
});

When(P + 'the model calls write_file with path {string} and content {string}', {timeout: 120000}, function (file, content) {
  run(this, 'write_file', {path: file, content: unescape(content)});
});

When(P + 'the model calls replace_text with path {string}, old_text {string} and new_text {string}', {timeout: 120000}, function (file, oldText, newText) {
  run(this, 'replace_text', {path: file, old_text: unescape(oldText), new_text: unescape(newText)});
});

Then(P + 'the result text is {string}', function (text) {
  assert.equal(this.writeResult.text, unescape(text), detail(this));
});

Then(P + 'the result text does not contain {string}', function (text) {
  assert.ok(!this.writeResult.text.includes(text), detail(this));
});

Then(P + 'the error kind is {string}', function (kind) {
  assert.equal(this.writeResult.kind, kind, detail(this));
});

Then(P + 'the workspace listing is exactly {string}', function (listing) {
  assert.equal(this.writeResult.entries.join(','), listing, detail(this));
});

Then(P + 'the workspace file {string} holds {string}', function (name, content) {
  assert.equal(this.writeResult.files[name], unescape(content), detail(this));
});
