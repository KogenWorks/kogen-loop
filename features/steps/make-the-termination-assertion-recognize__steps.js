'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {Given, When, Then, After} = require('@cucumber/cucumber');

const TEST_NAME = 'TestTerminateEndsPromptlyWhenTheGroupExitsOnSIGTERM';
const DRIVER = 'features/steps/make-the-termination-assertion-recognize__driver/driver_test.go.txt';
const HOOK = 'func Terminate(groups []int) {\n';

// The overlay replaces sys.go by a copy whose Terminate first calls terminateHook (declared by the
// driver) and puts the driver in the sys package, so the unchanged termination latency test runs
// against a group the driver leaves in a chosen state. Nothing in the checkout is written.
function overlay() {
  const dir = spawnSync('go', ['list', '-f', '{{.Dir}}', './sys'], {encoding: 'utf8'});
  assert.equal(dir.status, 0, 'go list ./sys failed: ' + dir.stdout + dir.stderr);
  const sysDir = dir.stdout.trim();
  const src = fs.readFileSync(path.join(sysDir, 'sys.go'), 'utf8');
  assert.equal(src.split(HOOK).length, 2, 'sys.go must declare Terminate exactly once');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'make-the-termination-assertion-recognize-'));
  fs.writeFileSync(path.join(tmp, 'sys.go'), src.replace(HOOK, HOOK + '\tif terminateHook != nil {\n\t\tterminateHook(groups)\n\t\treturn\n\t}\n'));
  fs.writeFileSync(path.join(tmp, 'overlay.json'), JSON.stringify({Replace: {
    [path.join(sysDir, 'sys.go')]: path.join(tmp, 'sys.go'),
    [path.join(sysDir, 'zz_make_the_termination_assertion_recognize_driver_test.go')]: path.resolve(DRIVER),
  }}));
  return tmp;
}

Given('make-the-termination-assertion-recognize: the termination latency test and the group-state driver are available', function () {
  assert.equal(process.platform, 'linux', 'the driver reads /proc, so it needs Linux');
  assert.ok(fs.readFileSync('sys/terminate_latency_test.go', 'utf8').includes('func ' + TEST_NAME + '('), TEST_NAME + ' is missing from sys/terminate_latency_test.go');
  assert.ok(fs.existsSync(DRIVER), DRIVER + ' is missing');
});

When('make-the-termination-assertion-recognize: the termination latency test runs with the group left with {string}', {timeout: 110000}, function (state) {
  const mode = {'only zombie members': 'zombies', 'a zombie member and a sleeping member': 'mixed'}[state];
  assert.ok(mode, 'unknown group state ' + state);
  const tmp = overlay();
  this.mtarGroupsFile = path.join(tmp, 'groups');
  const args = ['test', '-overlay', path.join(tmp, 'overlay.json'), './sys', '-run', '^' + TEST_NAME + '$', '-count=1', '-v', '-timeout=90s'];
  const r = spawnSync('go', args, {env: {...process.env, MTAR_MODE: mode, MTAR_GROUPS: this.mtarGroupsFile}, encoding: 'utf8', timeout: 100000, maxBuffer: 16 * 1024 * 1024});
  this.mtarRun = {
    r,
    detail: `command: go ${args.join(' ')} (MTAR_MODE=${mode}); status ${r.status}; error ${r.error || 'none'}\n${r.stdout}\n${r.stderr}`,
  };
  assert.ok(!r.error, this.mtarRun.detail);
});

Then('make-the-termination-assertion-recognize: the termination latency test passes', function () {
  const {r, detail} = this.mtarRun;
  assert.ok(!/MTAR-HOOK-ERROR/.test(r.stdout + r.stderr), 'the driver could not set up the group: ' + detail);
  assert.ok(new RegExp('--- PASS: ' + TEST_NAME + ' ').test(r.stdout), TEST_NAME + ' did not run and pass: ' + detail);
  assert.equal(r.status, 0, detail);
});

Then('make-the-termination-assertion-recognize: the termination latency test fails because the group is still active', function () {
  const {r, detail} = this.mtarRun;
  const out = r.stdout + r.stderr;
  assert.ok(!/MTAR-HOOK-ERROR/.test(out), 'the driver could not set up the group: ' + detail);
  assert.ok(new RegExp('--- FAIL: ' + TEST_NAME + ' ').test(r.stdout), TEST_NAME + ' did not run and fail (a group with a live member must stay active): ' + detail);
  assert.notEqual(r.status, 0, detail);
  const pgid = fs.readFileSync(this.mtarGroupsFile, 'utf8').split('\n').filter(Boolean)[0];
  assert.ok(new RegExp('\\b' + pgid + '\\b').test(r.stdout), 'the failure does not name the group ' + pgid + ' left active: ' + detail);
  assert.ok(!/was not reaped|did not start|median Terminate took/.test(out), 'the test failed for a reason other than the group state: ' + detail);
});

// The group a failed run leaves behind still has a sleeping member.
After(function () {
  if (!this.mtarGroupsFile || !fs.existsSync(this.mtarGroupsFile)) return;
  for (const g of fs.readFileSync(this.mtarGroupsFile, 'utf8').split('\n').filter(Boolean)) {
    try { process.kill(-Number(g), 'SIGKILL'); } catch (e) { /* the group is already gone */ }
  }
});
