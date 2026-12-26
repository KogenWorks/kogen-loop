const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { Given, Then } = require('@cucumber/cucumber');

function runShell(command) {
  return spawnSync('sh', ['-c', command], {
    cwd: process.cwd(),
    encoding: 'utf8',
    maxBuffer: 16 * 1024 * 1024,
  });
}

Given('living-spec-checked-by-every-build: the repository checkout is ready', function () {
  assert.ok(fs.existsSync(path.join(process.cwd(), '.kogen', 'project.yaml')), '.kogen/project.yaml must exist');
});

Then(
  'living-spec-checked-by-every-build: running the living-spec check script passes {int} scenarios',
  { timeout: 110000 },
  function (expectedCount) {
    const command = `test -x spec/check.sh && sh spec/check.sh && test "$(go test -v -count=1 -tags spec ./spec | grep -c '^    --- PASS: TestLivingSpec/')" -eq ${expectedCount}`;
    const result = runShell(command);
    assert.equal(
      result.status,
      0,
      `expected living-spec check command to exit 0 (got ${result.status})\ncommand: ${command}\nstdout:\n${result.stdout || ''}\nstderr:\n${result.stderr || ''}`
    );
  }
);

Then(
  'living-spec-checked-by-every-build: the living-spec directory contains {int} prose chapters, {int} feature chapters, and a README explaining {string}',
  function (proseCount, featureCount, readmePhrase) {
    const escapedPhrase = readmePhrase.replace(/'/g, "'\\''");
    const command = `test "$(ls spec/prose/*.md | wc -l)" -eq ${proseCount} && test "$(ls spec/features/*.feature | wc -l)" -eq ${featureCount} && grep -qi '${escapedPhrase}' spec/README.md`;
    const result = runShell(command);
    assert.equal(
      result.status,
      0,
      `expected living-spec layout check to exit 0 (got ${result.status})\ncommand: ${command}\nstdout:\n${result.stdout || ''}\nstderr:\n${result.stderr || ''}`
    );
  }
);

Then(
  'living-spec-checked-by-every-build: project configuration registers the {string} check with command {string}',
  function (checkName, checkCommand) {
    const escapedName = checkName.replace(/'/g, "'\\''");
    const escapedCmd = checkCommand.replace(/"/g, '\\"');
    const command = `grep -A1 'name: ${escapedName}' .kogen/project.yaml | grep -q "run: '${escapedCmd}'"`;
    const result = runShell(command);
    assert.equal(
      result.status,
      0,
      `expected .kogen/project.yaml check registration to exit 0 (got ${result.status})\ncommand: ${command}\nstdout:\n${result.stdout || ''}\nstderr:\n${result.stderr || ''}`
    );
  }
);
