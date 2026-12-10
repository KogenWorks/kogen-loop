'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {Given, When, Then} = require('@cucumber/cucumber');

const MODEL = 'kogen-loop-no-hard-limit-fixture';
// Every conversation size the feature sends; one go test run observes them all.
const SIZES = [600000, 1000000, 1000001];

let observations; // bytes -> observation, filled by the one go test run

// One local profile row next to the catalog's own rows, installed only through Go's overlay:
// the repository's provider/profiles.json is never changed. The provider is chatgpt and the
// model name is not in the catalog, so no request leaves the machine (a local fake serves it).
// Its target is the former 524288-byte ceiling; its documented context is 1,000,000 tokens.
function runAll() {
  const root = process.cwd();
  const workspace = fs.mkdtempSync(path.join(os.tmpdir(), 'no-hard-limit-'));
  try {
    const catalog = JSON.parse(fs.readFileSync(path.join(root, 'provider/profiles.json'), 'utf8'));
    const template = catalog.profiles.find(p => p.provider === 'chatgpt');
    assert.ok(template, 'the catalog has no chatgpt profile to copy settings from');
    const row = JSON.parse(JSON.stringify(template));
    row.id = MODEL;
    row.model = MODEL;
    row.qualifications = [];
    row.limits = {context_tokens: 1000000, max_input_tokens: null, max_output_tokens: 128000, input_bytes: 524288, reserve_tokens: 131072};
    catalog.profiles.push(row);
    fs.writeFileSync(path.join(workspace, 'profiles.json'), JSON.stringify(catalog, null, 2));
    const collector = path.resolve(__dirname, 'kogen-loop-no-hard-limit__collector/no_hard_limit_test.go.txt');
    const overlay = path.join(workspace, 'overlay.json');
    fs.writeFileSync(overlay, JSON.stringify({Replace: {
      [path.resolve(root, 'provider/profiles.json')]: path.join(workspace, 'profiles.json'),
      [path.resolve(root, 'loop/no_hard_limit_acceptance_test.go')]: collector,
    }}));
    const name = 'TestNoHardLimitAcceptance';
    const args = ['test', '-json', '-count=1', '-timeout=90s', '-overlay', overlay, './loop', '-run', `^${name}$`];
    const r = spawnSync('go', args, {
      cwd: root, encoding: 'utf8', timeout: 100000, maxBuffer: 64 * 1024 * 1024,
      env: {...process.env, PWD: root, NHL_CASE: JSON.stringify({model: MODEL, sizes: SIZES})},
    });
    const label = `go ${args.join(' ')}`;
    assert.equal(r.error, undefined, `${label}: ${r.error}`);
    const events = r.stdout.trim().split('\n').filter(Boolean).map(line => {
      try { return JSON.parse(line); } catch (e) { return {Action: 'raw', Output: line + '\n'}; }
    });
    const count = action => events.filter(e => e.Test === name && e.Action === action).length;
    assert.equal(r.status, 0, `${label}: exit ${r.status}\n${r.stdout.slice(-1500)}\n${r.stderr.slice(-1500)}`);
    assert.equal(count('run'), 1, `${label}: ${name} did not run exactly once`);
    assert.equal(count('pass'), 1, `${label}: ${name} did not pass`);
    const text = events.filter(e => e.Action === 'output' && e.Test === name).map(e => e.Output).join('');
    const lines = text.split('\n').filter(l => l.startsWith('NHLOBS '));
    assert.equal(lines.length, SIZES.length, `${label}: expected ${SIZES.length} NHLOBS lines in\n${text}`);
    const found = {};
    for (const l of lines) {
      const o = JSON.parse(l.slice(7));
      found[o.rendered] = o;
    }
    return found;
  } finally {
    fs.rmSync(workspace, {recursive: true, force: true});
  }
}

function observe(model, bytes) {
  assert.equal(model, MODEL, `unknown fixture model ${model}`);
  assert.ok(SIZES.includes(bytes), `no fixture case for ${bytes} bytes`);
  if (!observations) observations = runAll();
  assert.ok(observations[bytes], `no observation for ${bytes} bytes`);
  return observations[bytes];
}

function hasNumber(text, n) {
  return new RegExp(`(^|[^0-9])${n}([^0-9]|$)`).test(text);
}

Given('kogen-loop-no-hard-limit: the local fixture model profile is installed', function () {
  assert.ok(fs.existsSync(path.join(process.cwd(), 'provider/profiles.json')), 'provider/profiles.json is missing');
});

When('kogen-loop-no-hard-limit: a conversation of {int} bytes with nothing to condense is sent to model {string}', {timeout: 119000}, function (bytes, model) {
  this.obs = observe(model, bytes);
});

Then('kogen-loop-no-hard-limit: the input size target in force is {int} bytes', function (bytes) {
  assert.equal(this.obs.target, bytes, `input size target in force ${this.obs.target}: ${JSON.stringify(this.obs)}`);
});

Then('kogen-loop-no-hard-limit: the request is sent whole in one request', function () {
  const o = this.obs;
  assert.ok(o.whole && o.requests === 1 && o.condensed === 0 && o.error === '', `not sent whole in one request: ${JSON.stringify(o)}`);
});

Then('kogen-loop-no-hard-limit: the request is refused and nothing is sent', function () {
  const o = this.obs;
  assert.ok(!o.whole && o.error !== '' && o.requests === 0, `not refused with nothing sent: ${JSON.stringify(o)}`);
});

Then('kogen-loop-no-hard-limit: the refusal names the request size and the context size {int}', function (context) {
  const o = this.obs;
  assert.ok(o.error !== '', `no refusal: ${JSON.stringify(o)}`);
  assert.ok(hasNumber(o.error, o.rendered), `the refusal does not name the request size ${o.rendered}: ${o.error}`);
  assert.ok(hasNumber(o.error, context), `the refusal does not name the context size ${context}: ${o.error}`);
});

// The configured command of a check, read from .kogen/project.yaml (single-quoted YAML scalar).
function configuredCommand(name) {
  const text = fs.readFileSync(path.join(process.cwd(), '.kogen/project.yaml'), 'utf8');
  const m = new RegExp(`- name: ${name}\\s*\\n\\s*run: '((?:[^']|'')*)'`).exec(text);
  assert.ok(m, `.kogen/project.yaml has no check named ${name}`);
  return m[1].replace(/''/g, "'");
}

Then('kogen-loop-no-hard-limit: the project declares the checks {string}, {string}, {string} and {string}', function (a, b, c, d) {
  for (const name of [a, b, c, d]) assert.ok(configuredCommand(name), `check ${name} has no command`);
});

Then('kogen-loop-no-hard-limit: the configured check {string} passes', {timeout: 100000}, function (name) {
  const command = configuredCommand(name);
  const r = spawnSync('/bin/sh', ['-c', command], {
    cwd: process.cwd(), encoding: 'utf8', timeout: 95000, maxBuffer: 64 * 1024 * 1024,
  });
  assert.equal(r.error, undefined, `${name} (${command}): ${r.error}`);
  assert.equal(r.status, 0, `${name} (${command}) exited ${r.status}\n${r.stdout.slice(-2000)}\n${r.stderr.slice(-2000)}`);
});
