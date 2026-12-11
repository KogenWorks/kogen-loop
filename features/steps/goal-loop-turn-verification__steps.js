'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {Given, When, Then} = require('@cucumber/cucumber');

const P = 'goal-loop-turn-verification: ';
const DRIVER = 'features/steps/goal-loop-turn-verification__driver/main.go';

let binDir, binary;
function build() {
  if (binary) return binary;
  binDir = fs.mkdtempSync(path.join(os.tmpdir(), 'goal-loop-bin-'));
  process.on('exit', () => fs.rmSync(binDir, {recursive: true, force: true}));
  const out = path.join(binDir, 'driver');
  const built = spawnSync('go', ['build', '-o', out, DRIVER], {encoding: 'utf8', timeout: 90000});
  assert.equal(built.status, 0, 'go build ' + DRIVER + ' failed:\n' + built.stdout + built.stderr + (built.error || ''));
  binary = out;
  return binary;
}

function observe(world) {
  if (!world.observed) {
    assert.ok(world.script, 'the scenario names no script');
    const r = spawnSync(build(), [], {input: JSON.stringify(world.script), encoding: 'utf8', timeout: 60000, maxBuffer: 1 << 24});
    assert.equal(r.status, 0, 'goal loop driver failed:\n' + r.stdout + r.stderr + (r.error || ''));
    world.observed = JSON.parse(r.stdout);
  }
  return world.observed;
}

function phase(world, n) {
  const p = observe(world)[n];
  assert.ok(p, 'phase ' + n + ' was not run');
  return p;
}

function request(world, n, k) {
  const p = phase(world, n);
  assert.ok(p.requests.length >= k, 'phase ' + n + ' sent ' + p.requests.length + ' requests, request ' + k + ' is missing');
  return p.requests[k - 1];
}

function lastMessage(req) {
  const m = req.input[req.input.length - 1];
  assert.equal(m.role, 'user', 'the last item of the request is not a user message: ' + JSON.stringify(m));
  return m.content;
}

Given(P + 'the script is:', function (doc) {
  this.script = JSON.parse(doc);
});

When(P + 'the goal loop runs the script', function () {
  assert.ok(this.script, 'the scenario names no script');
});

Then(P + 'phase {int} ends {word}', function (n, outcome) {
  const p = phase(this, n);
  assert.equal(p.outcome, outcome, 'phase ' + n + ' outcome (error ' + JSON.stringify(p.error) + ')');
});

Then(P + 'phase {int} returns no error', function (n) {
  assert.equal(phase(this, n).error, '');
});

Then(P + 'phase {int} sent {int} model requests', function (n, count) {
  assert.equal(phase(this, n).requests.length, count, 'phase ' + n + ' model requests');
});

Then(P + 'phase {int} ran the goal {int} times', function (n, count) {
  assert.equal(phase(this, n).goal_calls, count, 'phase ' + n + ' goal runs');
});

Then(P + 'phase {int} opened {int} conversations', function (n, count) {
  assert.equal(phase(this, n).conversations, count, 'phase ' + n + ' conversations');
});

Then(P + 'phase {int} request {int} ends with the user message:', function (n, k, doc) {
  assert.equal(lastMessage(request(this, n, k)), doc);
});

Then(P + 'phase {int} request {int} is the single user message:', function (n, k, doc) {
  const req = request(this, n, k);
  assert.equal(req.input.length, 1, 'request ' + k + ' of phase ' + n + ' input: ' + JSON.stringify(req.input));
  assert.equal(lastMessage(req), doc);
});

Then(P + 'phase {int} request {int} has effort {word}', function (n, k, effort) {
  assert.equal(request(this, n, k).effort, effort);
});

Then(P + 'phase {int} request {int} does not contain {string}', function (n, k, text) {
  assert.ok(!JSON.stringify(request(this, n, k).input).includes(text), 'request ' + k + ' of phase ' + n + ' contains ' + text);
});

Then(P + 'phase {int} reports the unmet list:', function (n, doc) {
  assert.deepEqual(phase(this, n).unmet, JSON.parse(doc));
});

Then(P + 'phase {int} reports stuck with reason {string} and affected:', function (n, reason, doc) {
  const p = phase(this, n);
  assert.deepEqual(p.stuck, {reason, affected: JSON.parse(doc)});
});
