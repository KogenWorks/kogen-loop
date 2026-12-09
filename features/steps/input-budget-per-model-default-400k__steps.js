'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {Given, When, Then, After} = require('@cucumber/cucumber');

let workspace;

// Three local profile rows next to the catalog's own rows, installed only through Go's overlay:
// the repository's provider/profiles.json is never changed. The provider is chatgpt and the
// model names are not in the catalog, so no request leaves the machine (a local fake serves it).
function overlayFile() {
  if (workspace) return path.join(workspace, 'overlay.json');
  workspace = fs.mkdtempSync(path.join(os.tmpdir(), 'input-budget-'));
  const root = process.cwd();
  const catalog = JSON.parse(fs.readFileSync(path.join(root, 'provider/profiles.json'), 'utf8'));
  const template = catalog.profiles.find(p => p.provider === 'chatgpt');
  assert.ok(template, 'the catalog has no chatgpt profile to copy settings from');
  const row = (model, limits) => {
    const r = JSON.parse(JSON.stringify(template));
    r.id = model;
    r.model = model;
    r.qualifications = [];
    r.limits = {context_tokens: null, max_input_tokens: null, max_output_tokens: 128000, reserve_tokens: 131072, ...limits};
    return r;
  };
  catalog.profiles.push(
    row('input-budget-fixture-1200k', {input_bytes: 1200000}),
    row('input-budget-fixture-1638k', {input_bytes: 1638400}),
    // context 1,000,000 tokens minus the 131,072-token output reserve is below the budget.
    row('input-budget-fixture-limited', {input_bytes: 1638400, context_tokens: 1000000}));
  fs.writeFileSync(path.join(workspace, 'profiles.json'), JSON.stringify(catalog, null, 2));
  const collector = path.resolve(__dirname, 'input-budget-per-model-default-400k__collector/input_budget_test.go.txt');
  fs.writeFileSync(path.join(workspace, 'overlay.json'), JSON.stringify({Replace: {
    [path.resolve(root, 'provider/profiles.json')]: path.join(workspace, 'profiles.json'),
    [path.resolve(root, 'loop/input_budget_acceptance_test.go')]: collector,
  }}));
  return path.join(workspace, 'overlay.json');
}

function observe(model, bytes) {
  const root = process.cwd();
  const overlay = overlayFile();
  const args = ['test', '-json', '-count=1', '-timeout=100s', '-overlay', overlay, './loop', '-run', '^TestInputBudgetPerModelAcceptance$'];
  const r = spawnSync('go', args, {
    cwd: root, encoding: 'utf8', timeout: 110000, maxBuffer: 64 * 1024 * 1024,
    env: {...process.env, PWD: root, IB_CASE: JSON.stringify({model, bytes})},
  });
  const label = `go ${args.join(' ')} (model ${model}, ${bytes} bytes)`;
  assert.equal(r.error, undefined, `${label}: ${r.error}`);
  const events = r.stdout.trim().split('\n').filter(Boolean).map(line => {
    try { return JSON.parse(line); } catch (e) { return {Action: 'raw', Output: line + '\n'}; }
  });
  const name = 'TestInputBudgetPerModelAcceptance';
  const count = action => events.filter(e => e.Test === name && e.Action === action).length;
  assert.equal(r.status, 0, `${label}: exit ${r.status}\n${r.stdout.slice(-1500)}\n${r.stderr.slice(-1500)}`);
  assert.equal(count('run'), 1, `${label}: ${name} did not run exactly once`);
  assert.equal(count('pass'), 1, `${label}: ${name} did not pass`);
  const text = events.filter(e => e.Action === 'output' && e.Test === name).map(e => e.Output).join('');
  const lines = text.split('\n').filter(l => l.startsWith('IBOBS '));
  assert.equal(lines.length, 1, `${label}: expected one IBOBS line in\n${text}`);
  return JSON.parse(lines[0].slice(6));
}

Given('input-budget-per-model-default-400k: the local fixture model profiles are installed', function () {
  overlayFile();
});

When('input-budget-per-model-default-400k: a conversation of {int} bytes is sent to model {string}', {timeout: 119000}, function (bytes, model) {
  this.obs = observe(model, bytes);
});

Then('input-budget-per-model-default-400k: the input budget in force is {int} bytes', function (bytes) {
  assert.equal(this.obs.limit, bytes, `input budget in force ${this.obs.limit}: ${JSON.stringify(this.obs)}`);
});

Then('input-budget-per-model-default-400k: the conversation is sent whole in one request', function () {
  const o = this.obs;
  assert.ok(o.whole && o.requests === 1 && o.condensed === 0 && o.error === '', `not sent whole: ${JSON.stringify(o)}`);
});

Then('input-budget-per-model-default-400k: the conversation is condensed before it is sent', function () {
  const o = this.obs;
  assert.ok(!o.whole && o.condensed === 1 && o.requests >= 2 && o.error === '', `not condensed: ${JSON.stringify(o)}`);
});

After(function () {
  if (workspace) fs.rmSync(workspace, {recursive: true, force: true});
  workspace = undefined;
});
