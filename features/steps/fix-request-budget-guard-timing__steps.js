'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawn, spawnSync} = require('node:child_process');
const {setTimeout: sleep} = require('node:timers/promises');
const {Given, When, Then} = require('@cucumber/cucumber');

const guardRun = '^TestRequestBudgetGuard$';
const guardFile = path.resolve('conformance/request_budget_test.go');
const defects = {
  'never cancels after silence': ['cancel(cause)', '_ = cause'],
  'cancels with the wrong cause': ['cancel(cause)', 'cancel(context.DeadlineExceeded)'],
  'ignores progress and cancels anyway': ['timer.Reset(window)', '_ = window'],
};

function tempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'fix-request-budget-guard-timing-'));
}

function go(args) {
  const r = spawnSync('go', args, {encoding: 'utf8', timeout: 280000});
  assert.equal(r.error, undefined, 'could not run go ' + args.join(' '));
  return {status: r.status, output: r.stdout + r.stderr};
}

Given('the conformance test binary is built', {timeout: 300000}, function () {
  this.guardBinary = path.join(tempDir(), 'conformance.test');
  const r = go(['test', '-c', '-o', this.guardBinary, './conformance']);
  assert.equal(r.status, 0, r.output);
});

When('TestRequestBudgetGuard runs {int} times while its process is repeatedly frozen', {timeout: 120000}, async function (count) {
  const child = spawn(this.guardBinary, ['-test.run', guardRun, '-test.count', String(count), '-test.v', '-test.timeout', '90s'], {cwd: 'conformance'});
  let output = '';
  child.stdout.on('data', (d) => { output += d; });
  child.stderr.on('data', (d) => { output += d; });
  let exited = false;
  const closed = new Promise((resolve) => child.on('close', (status) => { exited = true; resolve(status); }));
  try {
    while (!exited) {
      child.kill('SIGSTOP');
      await sleep(150);
      child.kill('SIGCONT');
      await sleep(20);
    }
  } finally {
    child.kill('SIGCONT');
  }
  this.guardResult = {status: await closed, output};
});

Then('all {int} guard test runs pass', function (count) {
  const {status, output} = this.guardResult;
  assert.equal(status, 0, output);
  assert.equal((output.match(/^--- PASS: TestRequestBudgetGuard /gm) || []).length, count, output);
});

When('go test runs TestRequestBudgetGuard {int} times over all packages', {timeout: 300000}, function (count) {
  this.guardResult = go(['test', '-run', guardRun, '-count', String(count), './...']);
});

Then('the go test run succeeds', function () {
  assert.equal(this.guardResult.status, 0, this.guardResult.output);
});

Given('a guard that {}', function (defect) {
  const [from, to] = defects[defect];
  const parts = fs.readFileSync(guardFile, 'utf8').split(from);
  assert.equal(parts.length, 2, 'the defect must apply to exactly one place: ' + from);
  const dir = tempDir();
  const broken = path.join(dir, 'request_budget_test.go');
  fs.writeFileSync(broken, parts.join(to));
  this.guardOverlay = path.join(dir, 'overlay.json');
  fs.writeFileSync(this.guardOverlay, JSON.stringify({Replace: {[guardFile]: broken}}));
});

When('TestRequestBudgetGuard runs against that guard', {timeout: 300000}, function () {
  this.guardResult = go(['test', '-overlay', this.guardOverlay, '-run', guardRun, '-count', '1', './conformance']);
});

Then('the guard test fails with {string}', function (message) {
  const {status, output} = this.guardResult;
  assert.notEqual(status, 0, output);
  assert.ok(output.includes(message), output);
});

Then('no Go file outside the tests differs from the last commit', function () {
  const git = (args) => {
    const r = spawnSync('git', args, {encoding: 'utf8'});
    assert.equal(r.status, 0, r.stderr);
    return r.stdout.split('\n').filter(Boolean);
  };
  const changed = [...git(['diff', '--name-only', 'HEAD', '--', '*.go']), ...git(['ls-files', '--others', '--exclude-standard', '--', '*.go'])];
  assert.deepEqual(changed.filter((f) => !f.endsWith('_test.go')), []);
});
