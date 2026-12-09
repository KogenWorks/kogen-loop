'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {Given, When, Then} = require('@cucumber/cucumber');

const P = 'loop-list-files-empty-folder-names-folder: ';
const DRIVER = 'features/steps/loop-list-files-empty-folder-names-folder__driver/main.go';

function unescape(s) {
  return s.replace(/\\n/g, '\n');
}

function setup(world) {
  world.lf = world.lf || {dirs: [], files: {}};
  return world.lf;
}

function detail(world) {
  return JSON.stringify(world.lfResult);
}

function run(world, input) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'list-files-driver-'));
  try {
    const bin = path.join(dir, 'driver');
    const build = spawnSync('go', ['build', '-o', bin, DRIVER], {encoding: 'utf8', timeout: 100000});
    assert.equal(build.status, 0, 'go build ' + DRIVER + '\n' + build.stdout + build.stderr);
    const r = spawnSync(bin, [], {input: JSON.stringify(input), encoding: 'utf8', timeout: 10000});
    assert.equal(r.status, 0, 'list_files driver\n' + r.stdout + r.stderr);
    world.lfResult = JSON.parse(r.stdout);
  } finally {
    fs.rmSync(dir, {recursive: true, force: true});
  }
}

Given(P + 'a repository with no files', function () {
  setup(this);
});

Given(P + 'a repository holding the file {string} with content {string}', function (file, content) {
  setup(this).files[file] = unescape(content);
});

Given(P + 'a folder {string} that holds nothing', function (folder) {
  setup(this).dirs.push(folder);
});

Given(P + 'a file {string} with content {string}', function (file, content) {
  setup(this).files[file] = unescape(content);
});

When(P + 'the model calls list_files with path {string}', {timeout: 120000}, function (p) {
  run(this, Object.assign({path: p}, setup(this)));
});

When(P + 'the model calls list_files with no path', {timeout: 120000}, function () {
  run(this, Object.assign({}, setup(this)));
});

Then(P + 'the result text is exactly {string}', function (text) {
  assert.equal(this.lfResult.text, text, detail(this));
});

Then(P + 'the result is not an error', function () {
  assert.equal(this.lfResult.kind, '', detail(this));
});
