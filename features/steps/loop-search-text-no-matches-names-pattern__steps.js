'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {Given, When, Then} = require('@cucumber/cucumber');

const P = 'loop-search-text-no-matches-names-pattern: ';
const DRIVER = 'features/steps/loop-search-text-no-matches-names-pattern__driver/main.go';

function unescape(s) {
  return s.replace(/\\n/g, '\n');
}

function setup(world) {
  world.st = world.st || {files: {}};
  return world.st;
}

function detail(world) {
  return JSON.stringify(world.stResult);
}

function run(world, input) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'search-text-driver-'));
  try {
    const bin = path.join(dir, 'driver');
    const build = spawnSync('go', ['build', '-o', bin, DRIVER], {encoding: 'utf8', timeout: 100000});
    assert.equal(build.status, 0, 'go build ' + DRIVER + '\n' + build.stdout + build.stderr);
    const r = spawnSync(bin, [], {input: JSON.stringify(input), encoding: 'utf8', timeout: 10000});
    assert.equal(r.status, 0, 'search_text driver\n' + r.stdout + r.stderr);
    world.stResult = JSON.parse(r.stdout);
  } finally {
    fs.rmSync(dir, {recursive: true, force: true});
  }
}

Given(P + 'a repository holding the file {string} with content {string}', function (file, content) {
  setup(this).files[file] = unescape(content);
});

Given(P + 'a file {string} with content {string}', function (file, content) {
  setup(this).files[file] = unescape(content);
});

When(P + 'the model calls search_text with pattern {string} and no path', {timeout: 120000}, function (pattern) {
  run(this, {files: setup(this).files, pattern});
});

When(P + 'the model calls search_text with pattern {string} and path {string}', {timeout: 120000}, function (pattern, p) {
  run(this, {files: setup(this).files, pattern, path: p});
});

Then(P + 'the result text is exactly {string}', function (text) {
  assert.equal(this.stResult.text, text, detail(this));
});

Then(P + 'the result text does not contain {string}', function (text) {
  assert.ok(!this.stResult.text.includes(text), 'result contains ' + JSON.stringify(text) + ': ' + detail(this));
});

Then(P + 'the result is not an error', function () {
  assert.equal(this.stResult.kind, '', detail(this));
});
