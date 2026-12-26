const { Given, When, Then } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

function escapeRegExp(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function runGuardCheck(scope) {
  const cwd = process.cwd();
  const driverSrc = path.join(
    cwd,
    'features',
    'steps',
    'load-sensitive-tests-are-reliable__driver',
    'main.go'
  );
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kogen-loop-guard-'));
  try {
    const binPath = path.join(tmpDir, 'check_guards');
    const build = spawnSync('go', ['build', '-o', binPath, driverSrc], {
      cwd,
      encoding: 'utf8',
      timeout: 60000,
    });
    if (build.status !== 0) {
      return {
        status: build.status,
        output: `go build guard checker failed:\n${build.stdout || ''}${build.stderr || ''}`,
      };
    }
    const run = spawnSync(binPath, [scope], {
      cwd,
      encoding: 'utf8',
      timeout: 30000,
    });
    return {
      status: run.status,
      output: `${run.stdout || ''}${run.stderr || ''}`,
    };
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

function runWithSysOverlay(pkg, pattern, marker, replacement) {
  const cwd = process.cwd();
  const sysPath = path.join(cwd, 'sys', 'sys.go');
  const orig = fs.readFileSync(sysPath, 'utf8');
  assert.ok(orig.includes(marker), `sys/sys.go does not contain expected marker ${JSON.stringify(marker)}`);
  const modified = orig.replace(marker, replacement);
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kogen-loop-overlay-'));
  try {
    const copyPath = path.join(tmpDir, 'sys.go');
    const overlayPath = path.join(tmpDir, 'overlay.json');
    fs.writeFileSync(copyPath, modified, 'utf8');
    fs.writeFileSync(
      overlayPath,
      JSON.stringify({ Replace: { 'sys/sys.go': copyPath } }),
      'utf8'
    );
    const args = ['test', '-count=1', '-v', '-overlay', overlayPath, pkg, '-run', pattern];
    const res = spawnSync('go', args, {
      cwd,
      encoding: 'utf8',
      timeout: 110000,
    });
    const output = `${res.stdout || ''}${res.stderr || ''}`;
    return {
      defined: true,
      cmd: `go test -count=1 -v -overlay FILE ${pkg} -run '${pattern}'`,
      pkg,
      pattern,
      status: res.status,
      signal: res.signal,
      error: res.error ? String(res.error) : null,
      output,
    };
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

function checkAndRunTests(pkg, testNames) {
  const cwd = process.cwd();
  const listRes = spawnSync('go', ['test', '-list', '.', pkg], {
    cwd,
    encoding: 'utf8',
    timeout: 60000,
  });
  const listOutput = `${listRes.stdout || ''}${listRes.stderr || ''}`;
  if (listRes.status !== 0) {
    return {
      defined: false,
      listError: true,
      cmd: `go test -list . ${pkg}`,
      pkg,
      status: listRes.status,
      signal: listRes.signal,
      error: listRes.error ? String(listRes.error) : null,
      output: listOutput,
    };
  }
  const available = new Set(
    listOutput
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.startsWith('Test'))
  );
  const missing = testNames.filter((name) => !available.has(name));
  if (missing.length > 0) {
    return {
      defined: false,
      missing,
      cmd: `go test -list . ${pkg}`,
      pkg,
      status: 1,
      signal: null,
      error: null,
      output: listOutput,
    };
  }
  const pattern =
    testNames.length === 1 ? `^${testNames[0]}$` : `^(${testNames.join('|')})$`;
  const args = ['test', '-count=1', '-v', pkg, '-run', pattern];
  const res = spawnSync('go', args, {
    cwd,
    encoding: 'utf8',
    timeout: 110000,
  });
  return {
    defined: true,
    cmd: `go test -count=1 -v ${pkg} -run '${pattern}'`,
    pkg,
    pattern,
    status: res.status,
    signal: res.signal,
    error: res.error ? String(res.error) : null,
    output: `${res.stdout || ''}${res.stderr || ''}`,
  };
}

function classifyTestOutcome(output, testName) {
  const esc = escapeRegExp(testName);
  if (new RegExp(`^--- PASS: ${esc}(?:\\s|$)`, 'm').test(output)) {
    return 'passed';
  }
  if (new RegExp(`^--- SKIP: ${esc}(?:\\s|$)`, 'm').test(output)) {
    return 'skipped';
  }
  if (new RegExp(`^--- FAIL: ${esc}(?:\\s|$)`, 'm').test(output)) {
    return 'failed';
  }
  if (output.includes('[no tests to run]') || output.includes('testing: warning: no tests to run')) {
    return 'ran zero times (absent)';
  }
  return 'absent (did not run)';
}

function assertTestPassed(run, testName) {
  assert.ok(run, `no go test run recorded before checking ${testName}`);
  if (run.defined === false) {
    const reason = run.listError
      ? `package test listing failed (exit=${run.status})`
      : `absent (not defined in ${run.pkg})`;
    assert.fail(
      `required test ${testName} is not available in ${run.pkg} (${run.cmd}): outcome=${reason}`
    );
  }
  const outcome = classifyTestOutcome(run.output, testName);
  assert.equal(
    outcome,
    'passed',
    `required test ${testName} did not pass in ${run.pkg} (${run.cmd}): outcome=${outcome}, exit=${run.status}, error=${run.error}\n${run.output}`
  );
  assert.equal(
    run.status,
    0,
    `go test exited ${run.status} (signal=${run.signal}, error=${run.error}) while checking ${testName} in ${run.pkg} (${run.cmd}):\n${run.output}`
  );
}

Given('load-sensitive-tests-are-reliable: the repository checkout is ready', function () {
  const sysPath = path.join(process.cwd(), 'sys', 'sys.go');
  assert.ok(fs.existsSync(sysPath), `expected ${sysPath} to exist in repository checkout`);
});

When(
  'load-sensitive-tests-are-reliable: I run go test on {string} matching {string} with a 120ms delay at the start of Terminate',
  { timeout: 115000 },
  function (pkg, pattern) {
    this.lastRun = runWithSysOverlay(
      pkg,
      pattern,
      'func Terminate(groups []int) {',
      'func Terminate(groups []int) {\n\ttime.Sleep(120 * time.Millisecond)'
    );
  }
);

When(
  'load-sensitive-tests-are-reliable: I run go test on {string} matching {string} with a 200ms delay before started in runCaptured',
  { timeout: 115000 },
  function (pkg, pattern) {
    this.lastRun = runWithSysOverlay(
      pkg,
      pattern,
      '\tif started != nil {',
      '\ttime.Sleep(200 * time.Millisecond)\n\tif started != nil {'
    );
  }
);

Then(
  'load-sensitive-tests-are-reliable: the go test run passes and runs {string}',
  function (testName) {
    assertTestPassed(this.lastRun, testName);
  }
);

When(
  'load-sensitive-tests-are-reliable: I verify the sys no-proc process-group absence check',
  { timeout: 115000 },
  function () {
    this.lastRun = checkAndRunTests('./sys', ['TestLatencyGroupGoneWithoutProc']);
  }
);

Then(
  'load-sensitive-tests-are-reliable: the sys package passes its no-proc process-group absence check',
  function () {
    assertTestPassed(this.lastRun, 'TestLatencyGroupGoneWithoutProc');
  }
);

When(
  'load-sensitive-tests-are-reliable: I verify the contract mid-scan reap process-group check',
  { timeout: 115000 },
  function () {
    this.lastRun = checkAndRunTests('./contract', ['TestGroupGoneAfterAReapDuringTheScan']);
  }
);

Then(
  'load-sensitive-tests-are-reliable: the contract package passes its mid-scan reap process-group check',
  function () {
    assertTestPassed(this.lastRun, 'TestGroupGoneAfterAReapDuringTheScan');
  }
);

When(
  'load-sensitive-tests-are-reliable: I verify the conformance silence and progress guard checks',
  { timeout: 115000 },
  function () {
    this.guardCheck = runGuardCheck('conformance');
    this.lastRun = checkAndRunTests('./conformance', [
      'TestProcWaitAllowsProgressAndStopsSilence',
      'TestRequestBudgetGuard',
    ]);
  }
);

Then(
  'load-sensitive-tests-are-reliable: the conformance package passes both silence and progress guard checks',
  function () {
    assert.ok(this.guardCheck, 'no conformance guard check was executed');
    assert.equal(
      this.guardCheck.status,
      0,
      `conformance hang guard check failed:\n${this.guardCheck.output}`
    );
    assertTestPassed(this.lastRun, 'TestProcWaitAllowsProgressAndStopsSilence');
    assertTestPassed(this.lastRun, 'TestRequestBudgetGuard');
  }
);

When(
  'load-sensitive-tests-are-reliable: I verify the sys backoff doubling check',
  { timeout: 115000 },
  function () {
    this.lastRun = checkAndRunTests('./sys', ['TestBackoffDoublesToTheCap']);
  }
);

Then(
  'load-sensitive-tests-are-reliable: the sys package passes its backoff doubling check',
  function () {
    assertTestPassed(this.lastRun, 'TestBackoffDoublesToTheCap');
  }
);

When(
  'load-sensitive-tests-are-reliable: I check the updated test files for removed fixed short timeouts',
  { timeout: 115000 },
  function () {
    const cmd =
      "! grep -qE '(10|60|90) ?\\* ?time\\.Second' tools/shell_after_test.go conformance/request_budget_test.go && ! grep -q 'deadline.*10 \\* time\\.Second' contract/sys_test.go && ! grep -q 'case <-time\\.After(60 \\* time\\.Second)' conformance/harness_test.go";
    const res = spawnSync('sh', ['-c', cmd], {
      cwd: process.cwd(),
      encoding: 'utf8',
      timeout: 30000,
    });
    let details = '';
    if (res.status !== 0) {
      const diag = spawnSync(
        'sh',
        [
          '-c',
          "grep -nE '(10|60|90) ?\\* ?time\\.Second' tools/shell_after_test.go conformance/request_budget_test.go; grep -n 'deadline.*10 \\* time\\.Second' contract/sys_test.go; grep -n 'case <-time\\.After(60 \\* time\\.Second)' conformance/harness_test.go; true",
        ],
        { cwd: process.cwd(), encoding: 'utf8', timeout: 30000 }
      );
      details = `${diag.stdout || ''}${diag.stderr || ''}`;
    }
    this.timeoutCheck = {
      cmd,
      status: res.status,
      details,
    };
    this.allGuardCheck = runGuardCheck('all');
  }
);

Then(
  'load-sensitive-tests-are-reliable: no removed fixed short timeout remains in the updated test files',
  function () {
    assert.ok(this.timeoutCheck, 'no timeout check was executed');
    assert.equal(
      this.timeoutCheck.status,
      0,
      `removed fixed short timeouts still present:\n${this.timeoutCheck.details}`
    );
    assert.ok(this.allGuardCheck, 'no hang guard bound check was executed');
    assert.equal(
      this.allGuardCheck.status,
      0,
      `hang guard bound check failed:\n${this.allGuardCheck.output}`
    );
  }
);
