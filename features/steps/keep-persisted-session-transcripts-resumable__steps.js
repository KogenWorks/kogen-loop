'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {Given, When, Then} = require('@cucumber/cucumber');

const P = 'keep-persisted-session-transcripts-resumable: ';
const DRIVER = path.resolve('features/steps/keep-persisted-session-transcripts-resumable__driver/driver_test.go.txt');
let observed;

// Runs the driver as a test inside package loop (through a go overlay): it saves a small checkpoint,
// then saves one transcript whose encoded size is the resume limit plus delta, and reports what it saw.
function run(delta) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'keep-persisted-'));
  const out = path.join(dir, 'observed.json');
  const overlay = path.join(dir, 'overlay.json');
  fs.writeFileSync(overlay, JSON.stringify({Replace: {[path.resolve('loop/keep_persisted_acceptance_test.go')]: DRIVER}}));
  const args = ['test', '-count=1', '-timeout=100s', '-overlay', overlay, './loop', '-run', '^TestKeepPersistedAcceptance$'];
  const r = spawnSync('go', args, {
    env: {...process.env, KPS_DELTA: String(delta), KPS_OUT: out},
    encoding: 'utf8', timeout: 110000, maxBuffer: 16 * 1024 * 1024
  });
  assert.ok(fs.existsSync(out), `go ${args.join(' ')} exited ${r.status} without writing its observations:\n${r.stdout}${r.stderr}`);
  observed = JSON.parse(fs.readFileSync(out, 'utf8'));
}

Given(P + 'a session whose previous save left a small transcript in its directory', function () {
  observed = undefined;
});

When(P + 'the session saves a transcript one byte over the resume limit', function () {
  run(1);
});

When(P + 'the session saves a transcript exactly at the resume limit', function () {
  run(0);
});

Then(P + 'the save returns an error', function () {
  assert.ok(observed.error, `the save returned no error for a transcript of ${observed.target_size} bytes over the limit of ${observed.limit}`);
});

Then(P + 'the error names the transcript size and the limit', function () {
  assert.ok(observed.error, 'the save returned no error');
  assert.ok(observed.error.includes(String(observed.target_size)), `error ${JSON.stringify(observed.error)} lacks the size ${observed.target_size}`);
  assert.ok(observed.error.includes(String(observed.limit)), `error ${JSON.stringify(observed.error)} lacks the limit ${observed.limit}`);
});

Then(P + 'the transcript file is byte-identical to the previous save', function () {
  assert.equal(observed.file_is_checkpoint, true, `the transcript file is ${observed.file_size} bytes, the previous save was ${observed.checkpoint_size} bytes`);
  assert.deepEqual(observed.directory, ['session.json']);
});

Then(P + 'the transcript file still opens through the resume entry point', function () {
  assert.equal(observed.resumed, true, `resume failed: ${observed.resume_error}`);
});

Then(P + 'the save returns no error', function () {
  assert.equal(observed.error, undefined, `the save of ${observed.target_size} bytes failed: ${observed.error}`);
});

Then(P + 'the transcript file is exactly as large as the resume limit', function () {
  assert.equal(observed.file_size, observed.limit);
});
