'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {Given, When, Then} = require('@cucumber/cucumber');

const P = 'loop-replace-text-missing-file-not-found: ';
const DRIVER = 'features/steps/loop-replace-text-missing-file-not-found__driver/main.go';

// A step text writes a newline as \n and a tab as \t.
function unescape(s) {
  return s.replace(/\\n/g, '\n').replace(/\\t/g, '\t');
}

function detail(world) {
  return JSON.stringify(world.replaceResult);
}

function runReplace(world, file, oldText, newText) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'replace-text-missing-'));
  try {
    const bin = path.join(dir, 'driver');
    const build = spawnSync('go', ['build', '-o', bin, DRIVER], {encoding: 'utf8', timeout: 100000});
    assert.equal(build.status, 0, 'go build ' + DRIVER + '\n' + build.stdout + build.stderr);
    const input = {files: world.replaceFiles || [], path: file, old_text: oldText, new_text: newText};
    const r = spawnSync(bin, [], {input: JSON.stringify(input), encoding: 'utf8', timeout: 20000, maxBuffer: 1 << 24});
    assert.equal(r.status, 0, 'replace_text driver\n' + r.stdout + r.stderr);
    world.replaceResult = JSON.parse(r.stdout);
  } finally {
    fs.rmSync(dir, {recursive: true, force: true});
  }
}

Given(P + 'a workspace file {string} holding {string}', function (name, content) {
  this.replaceFiles = (this.replaceFiles || []).concat([{name, content: unescape(content)}]);
});

When(P + 'the model calls replace_text on {string} replacing {string} with {string}', {timeout: 120000}, function (file, oldText, newText) {
  runReplace(this, file, unescape(oldText), unescape(newText));
});

Then(P + 'the result text is {string}', function (text) {
  assert.equal(this.replaceResult.text, unescape(text), detail(this));
});

Then(P + 'the error kind is {string}', function (kind) {
  assert.equal(this.replaceResult.kind, kind, detail(this));
});

Then(P + 'the workspace has no entry {string}', function (name) {
  assert.ok(!this.replaceResult.entries.includes(name), 'entries after the call: ' + detail(this));
});

Then(P + 'the workspace file {string} still holds {string}', function (name, content) {
  assert.equal(this.replaceResult.contents[name], unescape(content), detail(this));
});
