'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {Given, When, Then} = require('@cucumber/cucumber');

const P = 'loop-replace-text-reports-line-on-success: ';
const DRIVER = 'features/steps/loop-replace-text-reports-line-on-success__driver/main.go';

// A step text writes a newline as the two characters \n.
function unescape(s) {
  return s.replace(/\\n/g, '\n');
}

function detail(world) {
  return JSON.stringify(world.replaceResult);
}

Given(P + 'a repository file {string} holds {string}', function (name, content) {
  this.replaceFiles = this.replaceFiles || {};
  this.replaceFiles[name] = unescape(content);
});

When(P + 'the model calls replace_text on {string} replacing {string} with {string}', {timeout: 120000}, function (file, oldText, newText) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'replace-text-line-'));
  try {
    const bin = path.join(dir, 'driver');
    const build = spawnSync('go', ['build', '-o', bin, DRIVER], {encoding: 'utf8', timeout: 100000});
    assert.equal(build.status, 0, 'go build ' + DRIVER + '\n' + build.stdout + build.stderr);
    const input = {files: this.replaceFiles || {}, path: file, old: unescape(oldText), new: unescape(newText)};
    const r = spawnSync(bin, [], {input: JSON.stringify(input), encoding: 'utf8', timeout: 10000});
    assert.equal(r.status, 0, 'replace_text driver\n' + r.stdout + r.stderr);
    this.replaceResult = JSON.parse(r.stdout);
  } finally {
    fs.rmSync(dir, {recursive: true, force: true});
  }
});

Then(P + 'the call returns {string}', function (text) {
  assert.equal(this.replaceResult.text, text, detail(this));
  assert.equal(this.replaceResult.kind, '', detail(this));
});

Then(P + 'the file {string} reads {string}', function (name, content) {
  assert.equal(this.replaceResult.files[name], unescape(content), detail(this));
});
