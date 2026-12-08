'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {Given, When, Then} = require('@cucumber/cucumber');

const P = 'loop-replace-text-ambiguity-names-lines: ';
const DRIVER = 'features/steps/loop-replace-text-ambiguity-names-lines__driver/main.go';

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
  this.replaceOriginal = Object.assign({}, this.replaceFiles);
});

When(P + 'the model calls replace_text on {string} replacing {string} with {string}', {timeout: 120000}, function (file, oldText, newText) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'replace-text-ambiguity-'));
  try {
    const bin = path.join(dir, 'driver');
    const build = spawnSync('go', ['build', '-o', bin, DRIVER], {encoding: 'utf8', timeout: 100000});
    assert.equal(build.status, 0, 'go build ' + DRIVER + '\n' + build.stdout + build.stderr);
    this.replacePath = file;
    this.replaceOld = unescape(oldText);
    const input = {files: this.replaceFiles || {}, path: file, old: this.replaceOld, new: unescape(newText)};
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

function assertFileError(world) {
  const r = world.replaceResult;
  assert.equal(r.kind, 'file_error', detail(world));
  assert.ok(r.text.startsWith('error: ' + world.replacePath + ': '), detail(world));
  return r.text;
}

Then(P + 'the call fails with a file error whose text contains {string}', function (fragment) {
  const text = assertFileError(this);
  assert.ok(text.includes(fragment), 'text does not contain ' + JSON.stringify(fragment) + ': ' + detail(this));
});

// The integers of the error text, once the path prefix and the quoted old_text are removed,
// are the occurrence count and the listed line numbers and nothing else.
Then(P + 'the call fails with a file error stating the count {int} and listing exactly the line numbers {string}', function (count, lines) {
  const text = assertFileError(this);
  const rest = text.slice(('error: ' + this.replacePath + ': ').length).split(this.replaceOld).join(' ');
  const numbers = (rest.match(/\d+/g) || []).map(Number);
  const at = numbers.indexOf(count);
  assert.ok(at >= 0, 'the count ' + count + ' is not stated: ' + detail(this));
  numbers.splice(at, 1);
  const expected = lines.split(',').map((s) => Number(s.trim()));
  assert.deepEqual(numbers.sort((a, b) => a - b), expected, 'count ' + count + ', lines ' + lines + ': ' + detail(this));
});

Then(P + 'the error text says more occurrences exist', function () {
  const text = assertFileError(this);
  assert.match(text.slice(('error: ' + this.replacePath + ': ').length), /\bmore\b/i, detail(this));
});

Then(P + 'the file {string} reads {string}', function (name, content) {
  assert.equal(this.replaceResult.files[name], unescape(content), detail(this));
});

Then(P + 'the file {string} is byte identical to how it started', function (name) {
  assert.equal(this.replaceResult.files[name], this.replaceOriginal[name], detail(this));
});
