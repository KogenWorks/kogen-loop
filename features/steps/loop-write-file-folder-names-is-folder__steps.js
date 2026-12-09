'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {Given, When, Then} = require('@cucumber/cucumber');

const P = 'loop-write-file-folder-names-is-folder: ';
const DRIVER = 'features/steps/loop-write-file-folder-names-is-folder__driver/main.go';

function unescape(s) {
  return s.replace(/\\n/g, '\n');
}

function setup(world) {
  world.wf = world.wf || {dirs: [], files: {}, links: {}};
  return world.wf;
}

function detail(world) {
  return JSON.stringify(world.wfResult);
}

Given(P + 'a folder {string} holding a file {string} with content {string}', function (folder, file, content) {
  const s = setup(this);
  s.dirs.push(folder);
  s.files[file] = {content: unescape(content), readonly: false};
});

Given(P + 'a symlink {string} pointing to {string}', function (link, target) {
  setup(this).links[link] = target;
});

Given(P + 'a read-only file {string} holding {string}', function (file, content) {
  setup(this).files[file] = {content: unescape(content), readonly: true};
});

When(P + 'the model calls write_file with path {string} and content {string}', {timeout: 120000}, function (file, content) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'write-folder-driver-'));
  try {
    const bin = path.join(dir, 'driver');
    const build = spawnSync('go', ['build', '-o', bin, DRIVER], {encoding: 'utf8', timeout: 100000});
    assert.equal(build.status, 0, 'go build ' + DRIVER + '\n' + build.stdout + build.stderr);
    const input = Object.assign({path: file, content: unescape(content)}, setup(this));
    const r = spawnSync(bin, [], {input: JSON.stringify(input), encoding: 'utf8', timeout: 10000});
    assert.equal(r.status, 0, 'write_file driver\n' + r.stdout + r.stderr);
    this.wfResult = JSON.parse(r.stdout);
  } finally {
    fs.rmSync(dir, {recursive: true, force: true});
  }
});

Then(P + 'the result is an error of kind {string}', function (kind) {
  assert.equal(this.wfResult.kind, kind, detail(this));
});

Then(P + 'the result is not an error', function () {
  assert.equal(this.wfResult.kind, '', detail(this));
});

Then(P + 'the result text is exactly {string}', function (text) {
  assert.equal(this.wfResult.text, text, detail(this));
});

Then(P + 'the file {string} reads {string}', function (name, content) {
  assert.equal(this.wfResult.after[name], 'file:' + unescape(content), detail(this));
});

Then(P + 'the folder {string} exists', function (name) {
  assert.equal(this.wfResult.after[name], 'dir', detail(this));
});

Then(P + '{string} is still a symlink to {string}', function (name, target) {
  assert.equal(this.wfResult.after[name], 'link:' + target, detail(this));
});

Then(P + 'the workspace holds exactly the entries it held before the call', function () {
  assert.deepEqual(this.wfResult.after, this.wfResult.before, detail(this));
});
