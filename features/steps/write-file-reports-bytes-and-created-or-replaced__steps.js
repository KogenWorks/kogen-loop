'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {Given, When, Then} = require('@cucumber/cucumber');

const P = 'write-file-reports-bytes-and-created-or-replaced: ';
const DRIVER = 'features/steps/write-file-reports-bytes-and-created-or-replaced__driver/main.go';

// A step text writes a newline as the two characters \n.
function unescape(s) {
  return s.replace(/\\n/g, '\n');
}

function detail(world) {
  return JSON.stringify(world.writeResult);
}

Given(P + 'a repository file {string} holds {string}', function (name, content) {
  this.writeFiles = this.writeFiles || {};
  this.writeFiles[name] = unescape(content);
});

Given(P + 'the approved baseline protects {string}', function (name) {
  this.writeProtected = (this.writeProtected || []).concat([name]);
});

When(P + 'the model calls write_file with path {string} and content {string}', {timeout: 120000}, function (file, content) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'write-file-report-'));
  try {
    const bin = path.join(dir, 'driver');
    const build = spawnSync('go', ['build', '-o', bin, DRIVER], {encoding: 'utf8', timeout: 100000});
    assert.equal(build.status, 0, 'go build ' + DRIVER + '\n' + build.stdout + build.stderr);
    const input = {files: this.writeFiles || {}, protected: this.writeProtected || [], path: file, content: unescape(content)};
    const r = spawnSync(bin, [], {input: JSON.stringify(input), encoding: 'utf8', timeout: 10000});
    assert.equal(r.status, 0, 'write_file driver\n' + r.stdout + r.stderr);
    this.writeResult = JSON.parse(r.stdout);
  } finally {
    fs.rmSync(dir, {recursive: true, force: true});
  }
});

Then(P + 'the result text contains {string}', function (fragment) {
  assert.ok(this.writeResult.text.includes(fragment), 'text does not contain ' + JSON.stringify(fragment) + ': ' + detail(this));
});

Then(P + 'the result text contains the word {string}', function (word) {
  const re = new RegExp('(^|[^A-Za-z])' + word + '([^A-Za-z]|$)');
  assert.ok(re.test(this.writeResult.text), 'text does not contain the word ' + JSON.stringify(word) + ': ' + detail(this));
});

Then(P + 'the result text does not contain the word {string}', function (word) {
  assert.ok(!this.writeResult.text.includes(word), 'text contains ' + JSON.stringify(word) + ': ' + detail(this));
});

Then(P + 'the result text begins with {string}', function (prefix) {
  assert.ok(this.writeResult.text.startsWith(prefix), 'text does not begin with ' + JSON.stringify(prefix) + ': ' + detail(this));
});

Then(P + 'the result text is not exactly {string}', function (text) {
  assert.notEqual(this.writeResult.text, text, detail(this));
});

Then(P + 'the file {string} reads {string}', function (name, content) {
  assert.equal(this.writeResult.files[name], unescape(content), detail(this));
});
