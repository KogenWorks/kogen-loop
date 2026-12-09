'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {Given, When, Then} = require('@cucumber/cucumber');

const P = 'loop-replace-text-not-found-names-trimmed-match: ';
const DRIVER = 'features/steps/loop-replace-text-not-found-names-trimmed-match__driver/main.go';

// A step text writes a newline as backslash-n and a tab as backslash-t.
function unescape(s) {
  return s.replace(/\\n/g, '\n').replace(/\\t/g, '\t');
}

function detail(world) {
  return JSON.stringify(world.replaceOutput);
}

function last(world) {
  const results = world.replaceOutput.results;
  return results[results.length - 1];
}

// Every call so far runs again, in order, on a fresh workspace, so each step sees the
// result of the latest call and the files after all calls.
function run(world, file, oldText, newText) {
  world.replaceCalls = (world.replaceCalls || []).concat([{path: file, old_text: oldText, new_text: newText}]);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'replace-trimmed-'));
  try {
    const bin = path.join(dir, 'driver');
    const build = spawnSync('go', ['build', '-o', bin, DRIVER], {encoding: 'utf8', timeout: 100000});
    assert.equal(build.status, 0, 'go build ' + DRIVER + '\n' + build.stdout + build.stderr);
    const input = {files: world.replaceFiles || [], calls: world.replaceCalls};
    const r = spawnSync(bin, [], {input: JSON.stringify(input), encoding: 'utf8', timeout: 20000, maxBuffer: 1 << 24});
    assert.equal(r.status, 0, 'replace_text driver\n' + r.stdout + r.stderr);
    world.replaceOutput = JSON.parse(r.stdout);
  } finally {
    fs.rmSync(dir, {recursive: true, force: true});
  }
}

Given(P + 'a workspace file {string} holding {string}', function (name, content) {
  this.replaceFiles = (this.replaceFiles || []).concat([{name, content: unescape(content)}]);
});

When(P + 'the model calls replace_text with path {string}, old_text {string} and new_text {string}', {timeout: 120000}, function (file, oldText, newText) {
  run(this, file, unescape(oldText), unescape(newText));
});

Then(P + 'the result text is {string}', function (text) {
  assert.equal(last(this).text, unescape(text), detail(this));
});

Then(P + 'the result text does not start with {string}', function (prefix) {
  assert.ok(!last(this).text.startsWith(prefix), detail(this));
});

Then(P + 'the result text contains {string}', function (part) {
  assert.ok(last(this).text.includes(part), detail(this));
});

Then(P + 'the error kind is {string}', function (kind) {
  assert.equal(last(this).kind, kind, detail(this));
});

Then(P + 'the workspace file {string} still holds {string}', function (name, content) {
  assert.equal(this.replaceOutput.contents[name], unescape(content), detail(this));
});
