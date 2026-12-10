'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawnSync, spawn} = require('node:child_process');

const P = 'track-cut-read-recovery-when-a-range-extends: ';
const BASE = '.kogen/intents/track-cut-read-recovery-when-a-range-extends/';
const DRIVER = 'features/steps/track-cut-read-recovery-when-a-range-extends__driver/main.go';
const CHECKS = {
  'go-format': 'test -z "$(gofmt -l .)"',
  'go-vet': 'go vet ./...',
  'go-build': 'go build -o /dev/null ./...',
};
// Bound parallelism in acceptance, without changing any configured check selection.
let packageJobs;
function startPackageChecks() {
  const listed = spawnSync('go', ['list', './...'], {encoding:'utf8', timeout:20000});
  assert.equal(listed.status, 0, 'go list ./...\n' + listed.stdout + listed.stderr);
  const prefix = 'github.com/KogenAI/kogen-loop/';
  const packages = listed.stdout.trim().split('\n').map(p => {
    assert.ok(p.startsWith(prefix), 'module package ' + p);
    return './' + p.slice(prefix.length);
  });
  const priority = ['./loop', './tools', './provider', './conformance', './cmd/kogen-loop'];
  packages.sort((a,b) => {
    const rank = p => priority.includes(p) ? priority.indexOf(p) : priority.length;
    return rank(a) - rank(b);
  });
  packageJobs = new Map();
  const queue = packages.map(pkg => {
    let resolve;
    packageJobs.set(pkg, new Promise(r => { resolve = r; }));
    return {pkg, resolve};
  });
  const worker = async () => {
    while (queue.length) {
      const {pkg, resolve} = queue.shift();
      const result = await new Promise(done => {
        const child = spawn('go', ['test', pkg], {stdio:['ignore','pipe','pipe']});
        let output = '';
        child.stdout.on('data', b => { output += b; });
        child.stderr.on('data', b => { output += b; });
        const kill = () => child.kill('SIGKILL');
        process.once('exit', kill);
        const timer = setTimeout(kill, 110000);
        child.on('error', e => { output += String(e); });
        child.on('close', (status, signal) => {
          clearTimeout(timer);
          process.removeListener('exit', kill);
          done({status, output, signal});
        });
      });
      resolve(result);
    }
  };
  for (let i = 0; i < 4; i++) worker();
}
let binary, binDir;
function run(input) {
  if (!binary) {
    binDir = fs.mkdtempSync(path.join(os.tmpdir(), 'eof-read-bin-'));
    binary = path.join(binDir, 'driver');
    const built = spawnSync('go', ['build', '-o', binary, DRIVER], {encoding:'utf8', timeout:90000});
    assert.equal(built.status, 0, 'go build ' + DRIVER + '\n' + built.stdout + built.stderr + (built.error || ''));
    process.on('exit', () => fs.rmSync(binDir, {recursive:true, force:true}));
  }
  const result = spawnSync(binary, [], {input:JSON.stringify(input), encoding:'utf8', timeout:20000, maxBuffer:1 << 20});
  assert.equal(result.status, 0, 'Session driver\n' + result.stdout + result.stderr + (result.error || ''));
  return JSON.parse(result.stdout);
}
function checkEnd(obs, calls) {
  assert.deepEqual({ending:obs.ending, terminal:obs.terminal, requests:obs.requests},
    {ending:'terminal', terminal:'finish', requests:calls + 1}, 'real session completed every scripted read and finish');
  assert.equal(obs.events.length, calls, 'one tool.result for every scripted read');
}
function checkEvents(obs, expected) {
  assert.deepEqual(obs.events, expected, 'exact cut metadata and recovered file-line counts');
}
function checkOutputs(obs, notices) {
  assert.deepEqual(Object.keys(obs.outputs).sort(), Object.keys(notices).sort(), 'model received every read result');
  for (const [id, notice] of Object.entries(notices)) {
    const got = obs.outputs[id];
    assert.match(got.sha256, /^[0-9a-f]{64}$/, 'model text fingerprint for ' + id);
    assert.equal(got.sha256, got.reference_sha256, 'complete model text equals the unchanged read_file response after normal Cut for ' + id);
    assert.equal(got.last_line, notice, 'model text ends with the original EOF notice for ' + id);
  }
}
function verify(f) {
  checkEnd(f.observation, f.input.calls.length);
  checkEvents(f.observation, f.events);
  checkOutputs(f.observation, f.notices);
}
function controls(mode) {
  const fixtures = JSON.parse(fs.readFileSync(BASE + 'observer-good.json', 'utf8'));
  fixtures.forEach(verify);
  if (mode === 'good') {
    console.log('EOF read observer accepted');
    return;
  }
  assert.equal(mode, 'bad', 'control mode');
  const cut = fixtures[0], recovered = fixtures[1];
  const mutate = (fixture, edit) => {
    const bad = structuredClone(fixture);
    edit(bad.observation);
    assert.throws(() => verify(bad), undefined, 'observer must reject changed evidence');
  };
  // Each mutation starts from known-good evidence: none is masked by missing-feature red.
  mutate(cut, o => { delete o.events[0].omitted_lines; });
  mutate(cut, o => { o.events[0].omitted_lines[1]++; });
  mutate(recovered, o => { delete o.events[1].recovers; });
  mutate(recovered, o => { o.events[1].recovers[0].lines++; });
  mutate(recovered, o => { o.events[1].recovers[0].call_id = 'recover'; });
  mutate(cut, o => { o.outputs.cut.last_line = ''; });
  mutate(recovered, o => { o.outputs.recover.last_line = ''; });
  mutate(cut, o => { o.outputs.cut.sha256 = '0'.repeat(64); });
  mutate(recovered, o => { delete o.outputs.recover; });
  mutate(cut, o => { o.ending = 'no_call'; });
  console.log('EOF read observer rejected all mutations');
  process.exitCode = 1;
}
if (require.main === module) {
  if (process.argv[2] === '--control') controls(process.argv[3]);
  else throw new Error('use --control good or --control bad');
} else {
  const {Given, When, Then} = require('@cucumber/cucumber');
  Given(P + 'the file and ranged calls are:', function (text) { this.eofInput = JSON.parse(text); });
  When(P + 'the public session executes those calls', {timeout:115000}, function () { this.eofObservation = run(this.eofInput); });
  Then(P + 'the session completes every read and finish', function () { checkEnd(this.eofObservation, this.eofInput.calls.length); });
  Then(P + 'the tool result metadata is exactly:', function (text) { checkEvents(this.eofObservation, JSON.parse(text)); });
  Then(P + 'the unchanged model texts end with these notices:', function (text) { checkOutputs(this.eofObservation, JSON.parse(text)); });
  Then(P + 'go-test passes for package {string}', {timeout:115000}, async function (pkg) {
    assert.match(pkg, /^\.\/[a-zA-Z0-9_/-]+$/, 'repository package selection');
    if (!packageJobs) startPackageChecks();
    assert.ok(packageJobs.has(pkg), 'configured go-test includes ' + pkg);
    const result = await packageJobs.get(pkg);
    assert.equal(result.status, 0, 'go test ' + pkg + '\n' + result.output + (result.signal || ''));
    this.eofTestPackages = (this.eofTestPackages || []).concat(pkg);
  });
  Then(P + 'the tested packages cover the configured go-test selection', function () {
    const listed = spawnSync('go', ['list', './...'], {encoding:'utf8', timeout:20000});
    assert.equal(listed.status, 0, 'go list ./...\n' + listed.stdout + listed.stderr);
    const prefix = 'github.com/KogenAI/kogen-loop/';
    const packages = listed.stdout.trim().split('\n').map(p => {
      assert.ok(p.startsWith(prefix), 'module package ' + p);
      return './' + p.slice(prefix.length);
    });
    assert.deepEqual((this.eofTestPackages || []).slice().sort(), packages.sort(), 'every configured go-test package ran once');
  });
  Then(P + 'configured check {string} passes', {timeout:115000}, function (name) {
    assert.ok(Object.hasOwn(CHECKS, name), 'configured check name ' + name);
    const command = CHECKS[name];
    const result = spawnSync('/bin/sh', ['-c', command], {encoding:'utf8', timeout:110000, maxBuffer:8 << 20});
    assert.equal(result.status, 0, name + ': ' + command + '\n' + result.stdout + result.stderr + (result.error || ''));
  });
}
