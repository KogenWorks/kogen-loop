'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {Given, When, Then, Before} = require('@cucumber/cucumber');

const P = 'loop-read-file-names-empty-file: ';
const driverSource = path.resolve('features/steps/loop-read-file-names-empty-file__driver/driver_test.go.txt');
const driverTarget = path.resolve('tools/loop_read_file_names_empty_file_driver_test.go');
let overlayDir;
let state;

function overlay() {
  if (!overlayDir) {
    overlayDir = fs.mkdtempSync(path.join(os.tmpdir(), 'loop-read-file-empty-'));
    fs.writeFileSync(path.join(overlayDir, 'overlay.json'), JSON.stringify({Replace: {[driverTarget]: driverSource}}));
  }
  return path.join(overlayDir, 'overlay.json');
}

// A feature string uses JSON escapes (\n, \t) for control characters.
function decode(s) {
  return JSON.parse('"' + s + '"');
}

function call(args) {
  assert.ok(state && state.content !== undefined, 'a workspace file must be set up first');
  const r = spawnSync('go', ['test', '-count=1', '-timeout=100s', '-v', '-overlay', overlay(), './tools',
    '-run', '^TestLoopReadFileNamesEmptyFileDriver$'], {
    env: {...process.env, LRFNEF_CASE: JSON.stringify({content: state.content, arguments: JSON.stringify(args)})},
    encoding: 'utf8', timeout: 110000, maxBuffer: 16 * 1024 * 1024
  });
  const out = (r.stdout || '') + (r.stderr || '');
  const line = (r.stdout || '').split('\n').find(l => l.startsWith('LRFNEF_RESULT '));
  assert.ok(line, 'driver printed no result; status ' + r.status + '\n' + out);
  state.result = JSON.parse(line.slice('LRFNEF_RESULT '.length));
}

Before(() => {
  state = {};
});

Given(P + 'a workspace file {string} whose content is {string}', (name, content) => {
  assert.equal(name, 'target.txt');
  state.content = decode(content);
});

When(P + 'the model reads that file with read_file and no line arguments', () => {
  call({path: 'target.txt'});
});

When(P + 'the model reads that file with read_file with start_line {int} and end_line {int}', (start, end) => {
  call({path: 'target.txt', start_line: start, end_line: end});
});

Then(P + 'the result text is exactly {string}', expected => {
  assert.equal(state.result.text, decode(expected));
});

Then(P + 'the result text does not contain {string}', text => {
  assert.ok(!state.result.text.includes(decode(text)), 'result contains ' + text + ': ' + JSON.stringify(state.result.text));
});

Then(P + 'the result is not an error', () => {
  assert.equal(state.result.errorKind, '', 'errorKind');
  assert.equal(state.result.malformedClass, '', 'malformedClass');
  assert.equal(state.result.typed, false, 'typed');
});
