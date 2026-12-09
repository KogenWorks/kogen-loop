'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {Given, When, Then} = require('@cucumber/cucumber');

const P = 'loop-replace-text-refuses-binary-file: ';
const DRIVER = 'features/steps/loop-replace-text-refuses-binary-file__driver/main.go';

function detail(world) {
  return JSON.stringify({text: String(world.replaceResult.text).slice(0, 300), kind: world.replaceResult.kind, files: world.replaceResult.files});
}

function normalizeHex(hex) {
  return hex.split(/\s+/).filter(Boolean).map((h) => h.toLowerCase()).join(' ');
}

function runReplace(world, file, oldText, newText) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'replace-text-binary-'));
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

function fileState(world, name) {
  const state = world.replaceResult.files[name];
  assert.ok(state, 'no workspace file ' + name + ': ' + detail(world));
  return state;
}

Given(P + 'a workspace file {string} holding the bytes {string}', function (name, hex) {
  this.replaceFiles = (this.replaceFiles || []).concat([{name, hex: normalizeHex(hex).split(' ').join('')}]);
});

Given(P + 'a workspace file {string} holding the text {string}', function (name, text) {
  this.replaceFiles = (this.replaceFiles || []).concat([{name, hex: Buffer.from(text, 'utf8').toString('hex')}]);
});

When(P + 'the model calls replace_text on {string} replacing {string} with {string}', {timeout: 120000}, function (file, oldText, newText) {
  runReplace(this, file, oldText, newText);
});

Then(P + 'the result text is {string}', function (text) {
  assert.equal(this.replaceResult.text, text, detail(this));
});

Then(P + 'the result text starts with {string}', function (text) {
  assert.ok(String(this.replaceResult.text).startsWith(text), detail(this));
});

Then(P + 'the result text does not contain {string}', function (text) {
  assert.ok(!String(this.replaceResult.text).includes(text), detail(this));
});

Then(P + 'the error kind is {string}', function (kind) {
  assert.equal(this.replaceResult.kind, kind, detail(this));
});

Then(P + 'the workspace file {string} is unchanged', function (name) {
  assert.equal(fileState(this, name).unchanged, true, detail(this));
});

Then(P + 'the workspace file {string} holds the bytes {string}', function (name, hex) {
  const got = fileState(this, name).hex.match(/../g) || [];
  assert.equal(got.join(' '), normalizeHex(hex), detail(this));
});

Then(P + 'the workspace file {string} reads {string}', function (name, text) {
  const got = Buffer.from(fileState(this, name).hex, 'hex').toString('utf8');
  assert.equal(got, text, detail(this));
});
