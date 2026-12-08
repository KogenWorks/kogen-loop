'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {Given, When, Then} = require('@cucumber/cucumber');

const DRIVER = 'features/steps/loop-replace-text-in-file-tool__driver/main.go';

// A step text writes a newline as the two characters \n.
function unescape(s) {
  return s.replace(/\\n/g, '\n');
}

function detail(world) {
  return JSON.stringify(world.replaceResult);
}

Given('loop-replace-text-in-file-tool: a repository file {string} holds {string}', function (name, content) {
  this.replaceFiles = this.replaceFiles || {};
  this.replaceFiles[name] = unescape(content);
  this.replaceOriginal = Object.assign({}, this.replaceFiles);
});

Given('loop-replace-text-in-file-tool: the file {string} is part of the approved acceptance baseline', function (name) {
  this.replaceProtected = (this.replaceProtected || []).concat([name]);
});

When('loop-replace-text-in-file-tool: the model calls replace_text on {string} replacing {string} with {string}', {timeout: 120000}, function (file, oldText, newText) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'replace-text-driver-'));
  try {
    const bin = path.join(dir, 'driver');
    const build = spawnSync('go', ['build', '-o', bin, DRIVER], {encoding: 'utf8', timeout: 100000});
    assert.equal(build.status, 0, 'go build ' + DRIVER + '\n' + build.stdout + build.stderr);
    const input = {files: this.replaceFiles || {}, protected: this.replaceProtected || [], path: file, old: unescape(oldText), new: unescape(newText)};
    const r = spawnSync(bin, [], {input: JSON.stringify(input), encoding: 'utf8', timeout: 10000});
    assert.equal(r.status, 0, 'replace_text driver\n' + r.stdout + r.stderr);
    this.replaceResult = JSON.parse(r.stdout);
  } finally {
    fs.rmSync(dir, {recursive: true, force: true});
  }
});

Then('loop-replace-text-in-file-tool: the call returns {string}', function (text) {
  assert.equal(this.replaceResult.text, text, detail(this));
  assert.equal(this.replaceResult.kind, '', detail(this));
});

Then('loop-replace-text-in-file-tool: the call fails with a file error whose text contains {string}', function (fragment) {
  const r = this.replaceResult;
  assert.equal(r.kind, 'file_error', detail(this));
  assert.ok(r.text.startsWith('error: '), detail(this));
  assert.ok(r.text.includes(fragment), 'text does not contain ' + JSON.stringify(fragment) + ': ' + detail(this));
});

Then('loop-replace-text-in-file-tool: the call is refused with {string}', function (text) {
  assert.deepEqual({text: this.replaceResult.text, kind: this.replaceResult.kind}, {text, kind: 'protected'}, detail(this));
});

Then('loop-replace-text-in-file-tool: the file {string} reads {string}', function (name, content) {
  assert.equal(this.replaceResult.files[name], unescape(content), detail(this));
});

Then('loop-replace-text-in-file-tool: the file {string} is byte identical to how it started', function (name) {
  assert.equal(this.replaceResult.files[name], this.replaceOriginal[name], detail(this));
});

Then('loop-replace-text-in-file-tool: the repository holds no other file than {string}', function (name) {
  assert.deepEqual(Object.keys(this.replaceResult.files).sort(), [name], detail(this));
});
