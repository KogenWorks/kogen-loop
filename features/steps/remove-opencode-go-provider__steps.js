'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {Given, When, Then, AfterAll} = require('@cucumber/cucumber');

const prefix = 'remove-opencode-go-provider: ';
const driverPackage = './features/steps/remove-opencode-go-provider__driver';
const savedCredsContent = '{"api_key":"SYNTHETIC-saved-opencode-go-key","provider":"opencode-go"}\n';

let scratchRoot;
let cliBin;
let driverBin;

function buildBinary(target, pkg) {
  const res = spawnSync('go', ['build', '-o', target, pkg], {encoding: 'utf8', timeout: 100000});
  assert.ifError(res.error);
  assert.equal(res.status, 0, 'go build ' + pkg + ': ' + res.stdout + res.stderr);
  return target;
}

function mkScratch(label) {
  return fs.mkdtempSync(path.join(scratchRoot, label + '-'));
}

function runDriver(payload) {
  const res = spawnSync(driverBin, [], {
    encoding: 'utf8',
    input: JSON.stringify(payload),
    timeout: 30000,
  });
  assert.ifError(res.error);
  assert.equal(res.status, 0, 'driver failed: ' + res.stdout + res.stderr);
  return JSON.parse(res.stdout);
}

Given(prefix + 'the CLI and provider driver are built from this checkout', {timeout: 115000}, function () {
  if (!cliBin) {
    scratchRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'kogen-remove-opencode-go-'));
    cliBin = buildBinary(path.join(scratchRoot, 'kogen-loop'), './cmd/kogen-loop');
    driverBin = buildBinary(path.join(scratchRoot, 'driver'), driverPackage);
  }
});

Given(prefix + 'a temporary HOME has a saved opencode-go credential file', function () {
  this.home = mkScratch('home');
  const credsDir = path.join(this.home, '.kogen', 'credentials');
  fs.mkdirSync(credsDir, {recursive: true, mode: 0o700});
  this.credsPath = path.join(credsDir, 'opencode-go.json');
  fs.writeFileSync(this.credsPath, savedCredsContent, {mode: 0o600});
});

When(prefix + 'I run kogen-loop capabilities with the json flag', function () {
  const res = spawnSync(cliBin, ['capabilities', '--json'], {encoding: 'utf8', timeout: 30000});
  assert.ifError(res.error);
  assert.equal(res.status, 0, 'capabilities failed: ' + res.stdout + res.stderr);
  this.capabilities = JSON.parse(res.stdout);
});

Then(prefix + 'the capabilities provider list is {string}', function (expected) {
  const want = expected.split(', ');
  assert.deepEqual(this.capabilities.providers, want, 'capabilities providers mismatch');
});

When(prefix + 'I run kogen-loop with a task selecting provider {string}', function (providerName) {
  const root = mkScratch('root');
  const home = mkScratch('cli-home');
  const task = {
    protocol: 'kogen-loop/v1',
    root,
    role: {provider: providerName, model: 'kimi-k3', effort: 'high', base_url: ''},
    instructions: '',
    prompt: 'check refusal',
    goal: 'true',
    tools: ['read_file', 'write_file', 'list_files', 'search_text', 'shell'],
    protected: [],
    excluded: [],
    terminal: ['finish'],
    deadline_seconds: 0,
    session: {dir: '', resume: false},
    requires: [],
  };
  const res = spawnSync(cliBin, ['run', '--task', '-'], {
    encoding: 'utf8',
    input: JSON.stringify(task),
    cwd: root,
    timeout: 30000,
    env: {HOME: home, TMPDIR: scratchRoot, PATH: process.env.PATH, KOGEN_PROVIDER_URL: 'http://127.0.0.1:1'},
  });
  assert.ifError(res.error);
  assert.equal(res.signal, null, 'CLI terminated by signal');
  const events = res.stdout.split('\n').filter(Boolean).map(line => JSON.parse(line));
  const errEvent = events.find(e => e.type === 'error');
  assert.ok(errEvent, 'no error event emitted; stdout=' + res.stdout + ' stderr=' + res.stderr);
  this.cliRefusal = {
    exit: res.status,
    class: errEvent.class,
    reason: errEvent.reason,
    detail: errEvent.detail,
  };
});

When(prefix + 'I create a library session for provider {string}', function (providerName) {
  const root = mkScratch('session-root');
  this.sessionResult = runDriver({mode: 'session', root, provider: providerName});
});

Then(prefix + 'the CLI refuses with exit code {int}, class {string}, reason {string}, and detail {string}', function (exitCode, cls, reason, detail) {
  assert.deepEqual(this.cliRefusal, {exit: exitCode, class: cls, reason, detail}, 'CLI refusal mismatch');
});

Then(prefix + 'the library session fails with exit code {int}, class {string}, reason {string}, and detail {string}', function (exitCode, cls, reason, detail) {
  assert.deepEqual(this.sessionResult.error, {exit: exitCode, class: cls, reason, detail}, 'library session refusal mismatch');
});

When(prefix + 'I inspect provider catalog, lookup, status, and login for {string}', function (providerName) {
  this.inspectResult = runDriver({mode: 'inspect', home: this.home, provider: providerName});
});

Then(prefix + 'provider catalog names are {string} and lookup of {string} is false', function (expected, providerName) {
  assert.deepEqual(this.inspectResult.catalog, expected.split(', '), 'provider catalog names mismatch');
  assert.equal(this.inspectResult.lookup, false, 'Lookup(' + providerName + ') must be false');
});

Then(prefix + 'provider status lines are {string}, {string}, {string}', function (l1, l2, l3) {
  assert.deepEqual(this.inspectResult.status, [l1, l2, l3], 'provider status lines mismatch');
});

Then(prefix + 'provider login for {string} fails with exit code {int}, class {string}, reason {string}, and detail {string}', function (_name, exitCode, cls, reason, detail) {
  assert.deepEqual(this.inspectResult.login, {exit: exitCode, class: cls, reason, detail}, 'provider login refusal mismatch');
});

When(prefix + 'I exercise Render, Respond, CheckLogin, and RequireLogin for provider {string} against a local loopback server', function (providerName) {
  this.selectResult = runDriver({mode: 'select', home: this.home, provider: providerName});
});

Then(prefix + 'each selection call fails with exit code {int}, class {string}, reason {string}, and detail {string}', function (exitCode, cls, reason, detail) {
  const want = {exit: exitCode, class: cls, reason, detail};
  for (const field of ['render', 'respond', 'check_login', 'require_login']) {
    assert.deepEqual(this.selectResult[field], want, field + ' mismatch');
  }
});

Then(prefix + 'zero HTTP requests reached the local server', function () {
  assert.equal(this.selectResult.http_requests, 0, 'expected zero HTTP requests to local server');
});

Then(prefix + 'the saved opencode-go credential file is unchanged', function () {
  assert.equal(fs.existsSync(this.credsPath), true, 'saved opencode-go credential file was deleted');
  assert.equal(fs.readFileSync(this.credsPath, 'utf8'), savedCredsContent, 'saved opencode-go credential file contents changed');
});

AfterAll(function () {
  if (scratchRoot) {
    fs.rmSync(scratchRoot, {recursive: true, force: true});
  }
});
