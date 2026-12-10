'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawnSync} = require('node:child_process');

function check(row, actual) {
  const context = `${row.kind}=${row.value}: ${JSON.stringify(actual)}`;
  assert.equal(actual.class, 'provider', context);
  assert.equal(actual.reason, row.reason, context);
  assert.equal(actual.exit, 4, context);
  assert.equal(actual.hits, 0, context);
  assert.equal(actual.reserved, row.kind === 'requests' ? Number(row.value) : 0, context);
  const detail = String(actual.detail || '').toLowerCase();
  if (row.kind === 'deadline') {
    assert.match(detail, /deadline/, context);
    const [day, clock] = row.value.toLowerCase().split('t');
    assert.ok(detail.includes(day) && detail.includes(clock.slice(0, 8)), context);
  } else {
    assert.match(detail, row.kind === 'input' ? /(?:input|encoded request body)/ : /request/, context);
    assert.match(detail, row.kind === 'input' ? /bytes?/ : /requests?/, context);
    const escaped = row.value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    assert.match(detail, new RegExp(`(^|[^0-9])${escaped}([^0-9]|$)`), context);
  }
}

if (require.main === module) {
  const fixtures = [
    [{kind: 'deadline', value: '2030-04-05T06:07:08Z', reason: 'request_budget_deadline'}, 'deadline 2030-04-05T06:07:08Z has passed', ['deadline has passed', 'budget 2030-04-05T06:07:08Z has passed', 'request refused']],
    [{kind: 'input', value: '17', reason: 'request_budget_input_limit'}, 'encoded request body exceeds 17 bytes', ['encoded request body exceeds limit', 'limit 17 bytes', 'encoded request body exceeds 19 bytes']],
    [{kind: 'requests', value: '3', reason: 'request_budget_exhausted'}, 'stage budget of 3 requests exhausted', ['request budget exhausted', 'budget of 3 bytes exhausted', 'budget of 4 requests exhausted']],
  ];
  if (process.argv[2] === 'good') {
    for (const [row, detail] of fixtures) check(row, {class: 'provider', reason: row.reason, exit: 4, hits: 0, reserved: row.kind === 'requests' ? Number(row.value) : 0, detail});
    console.log('observer accepted named limits and values');
  } else if (process.argv[2] === 'bad') {
    for (const [row, , bad] of fixtures) for (const detail of bad) {
      const out = {class: 'provider', reason: row.reason, exit: 4, hits: 0, reserved: row.kind === 'requests' ? Number(row.value) : 0, detail};
      assert.throws(() => check(row, out), {code: 'ERR_ASSERTION'}, `${row.kind}: ${detail}`);
    }
    console.log('observer rejected missing names and values');
    process.exitCode = 1;
  } else throw new Error('expected good or bad');
} else {
  const {When, Then} = require('@cucumber/cucumber');
  When('refusals-name-their-limit: a direct loop request reaches each configured stage limit', {timeout: 110000}, function (table) {
    this.limitRows = table.hashes();
    this.limitObservations = [];
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'limit-refusals-'));
    try {
      const bin = path.join(dir, 'driver');
      const build = spawnSync('go', ['build', '-o', bin, './features/steps/refusals-name-their-limit__driver'], {encoding: 'utf8', timeout: 80000});
      if (build.error || build.status !== 0) {
        this.limitFailure = `go build: ${build.error || build.status}\n${build.stdout}\n${build.stderr}`;
        return;
      }
      for (const row of this.limitRows) {
        const r = spawnSync(bin, [row.kind, row.value], {encoding: 'utf8', timeout: 5000});
        if (r.error || r.status !== 0) {
          this.limitFailure = `${row.kind}=${row.value}: ${r.error || r.status}\n${r.stdout}\n${r.stderr}`;
          return;
        }
        try { this.limitObservations.push(JSON.parse(r.stdout)); }
        catch (e) { this.limitFailure = `invalid driver JSON: ${r.stdout}\n${r.stderr}\n${e}`; return; }
      }
    } finally { fs.rmSync(dir, {recursive: true, force: true}); }
  });
  Then('refusals-name-their-limit: each refusal identifies its limit and configured value without dispatch', function () {
    assert.ifError(this.limitFailure ? new Error(this.limitFailure) : null);
    assert.equal(this.limitObservations.length, this.limitRows.length);
    this.limitRows.forEach((row, i) => check(row, this.limitObservations[i]));
  });
}
