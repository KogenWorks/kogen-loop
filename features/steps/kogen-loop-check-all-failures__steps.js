'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {Given, When, Then, After} = require('@cucumber/cucumber');
const prefix = 'kogen-loop-check-all-failures: ';
const markers = ['go test ./...', 'go vet ./...'];
const directories = [];

function listFiles(root) {
  const found = [];
  const walk = dir => {
    for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (entry.isFile()) {
        const own = lines(fs.readFileSync(full, 'utf8'));
        if (markers.every(marker => own.includes(marker))) found.push(full);
      }
    }
  };
  walk(path.join(root, 'scripts'));
  return found;
}

function lines(text) {
  const all = text.split('\n');
  while (all.length > 0 && all[all.length - 1] === '') all.pop();
  return all;
}

Given(prefix + 'a temporary copy of the Makefile and the scripts directory', function () {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'kogen-loop-check-'));
  directories.push(directory);
  fs.copyFileSync('Makefile', path.join(directory, 'Makefile'));
  fs.cpSync('scripts', path.join(directory, 'scripts'), {recursive: true});
  this.checkDirectory = directory;
});

Given(prefix + 'the temporary command list is:', function (text) {
  assert.ok(this.checkDirectory, 'no temporary copy was made');
  this.commandListText = text;
});

When(prefix + 'I run make check in the temporary copy', {timeout: 60000}, function () {
  const found = listFiles(this.checkDirectory);
  if (found.length === 1) fs.writeFileSync(found[0], this.commandListText + '\n');
  const env = {...process.env};
  delete env.MAKEFLAGS;
  delete env.MAKELEVEL;
  delete env.MFLAGS;
  const result = spawnSync('make', ['check'], {cwd: this.checkDirectory, encoding: 'utf8', env, timeout: 50000});
  assert.ifError(result.error);
  assert.equal(result.signal, null, 'make check terminated by signal');
  this.checkResult = {status: result.status, stdout: result.stdout, stderr: result.stderr};
});

Then(prefix + 'the exit status is zero', function () {
  assert.equal(this.checkResult.status, 0,
    'make check exit status; stdout: ' + this.checkResult.stdout + ' stderr: ' + this.checkResult.stderr);
});

Then(prefix + 'the exit status is not zero', function () {
  assert.notEqual(this.checkResult.status, 0,
    'make check must exit non-zero; stdout: ' + this.checkResult.stdout + ' stderr: ' + this.checkResult.stderr);
});

Then(prefix + 'the output ends with the summary block:', function (expected) {
  const out = lines(this.checkResult.stdout);
  const at = out.lastIndexOf('check summary:');
  assert.ok(at >= 0, 'stdout has no line "check summary:": ' + this.checkResult.stdout);
  assert.deepEqual(out.slice(at), lines(expected), 'summary block of stdout: ' + this.checkResult.stdout);
});

Then(prefix + 'above the summary, the lines under {string} include {string}', function (header, wanted) {
  const out = lines(this.checkResult.stdout);
  const summaryAt = out.lastIndexOf('check summary:');
  assert.ok(summaryAt >= 0, 'stdout has no line "check summary:": ' + this.checkResult.stdout);
  const above = out.slice(0, summaryAt);
  const start = above.indexOf(header);
  assert.ok(start >= 0, 'no line ' + JSON.stringify(header) + ' above the summary: ' + this.checkResult.stdout);
  let end = above.length;
  for (let i = start + 1; i < above.length; i++) {
    if (above[i].startsWith('== FAIL ')) {
      end = i;
      break;
    }
  }
  assert.ok(above.slice(start + 1, end).includes(wanted),
    'output under ' + JSON.stringify(header) + ' lacks ' + JSON.stringify(wanted) + ': ' + this.checkResult.stdout);
});

Then(prefix + 'the repository command list is, in order:', function (expected) {
  const found = listFiles('.');
  assert.equal(found.length, 1,
    'exactly one file under scripts/ must hold the command list (a file with the lines go test ./... and go vet ./...); found: ' + JSON.stringify(found));
  assert.deepEqual(lines(fs.readFileSync(found[0], 'utf8')), lines(expected), 'command list ' + found[0]);
});

After(function () {
  while (directories.length > 0) fs.rmSync(directories.pop(), {recursive: true, force: true});
});
