'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {Given, When, Then, After} = require('@cucumber/cucumber');

// A consumer program in its own module that resolves github.com/KogenAI/kogen-loop to this
// checkout. It makes the constant uses of the released consumers: kogen-review's
// `const reviewCeiling = tools.InputBudgetBytes`, kogen-shaping's
// `2 * tools.InputBudgetBytes` and its provider ceiling. It then reports what tools.Measure says.
const consumerSource = `package main

import (
	"encoding/json"
	"fmt"
	"os"
	"strings"

	"github.com/KogenAI/kogen-loop/provider"
	"github.com/KogenAI/kogen-loop/tools"
)

const reviewCeiling = tools.InputBudgetBytes
const probeOutputMaxBytes = 2 * tools.InputBudgetBytes
const providerCeiling int = provider.InputBudgetBytes

func measure(n int) map[string]string {
	m, err := tools.Measure(map[string]any{"x": strings.Repeat("a", n-8)})
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
	return map[string]string{
		"rendered": fmt.Sprint(m.RenderedBytes),
		"budget":   fmt.Sprint(m.InputBudgetBytes),
		"fits":     fmt.Sprint(m.Fits),
	}
}

func main() {
	out := map[string]any{
		"reviewCeiling":       fmt.Sprint(reviewCeiling),
		"probeOutputMaxBytes": fmt.Sprint(probeOutputMaxBytes),
		"providerCeiling":     fmt.Sprint(providerCeiling),
		"defaultBudget":       fmt.Sprint(provider.DefaultInputBudgetBytes),
		"over524288":          measure(600000),
		"atDefault":           measure(provider.DefaultInputBudgetBytes),
		"pastDefault":         measure(provider.DefaultInputBudgetBytes + 1),
	}
	if err := json.NewEncoder(os.Stdout).Encode(out); err != nil {
		os.Exit(1)
	}
}
`;

const goEnv = () => ({...process.env, GOFLAGS: '-mod=mod', GOWORK: 'off', GOPROXY: 'off', GOTOOLCHAIN: 'local'});

Given('release-held-kogen-loop: a consumer program that takes its ceilings from tools.InputBudgetBytes and provider.InputBudgetBytes', function () {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'release-held-kogen-loop-'));
  fs.writeFileSync(path.join(dir, 'main.go'), consumerSource);
  fs.writeFileSync(path.join(dir, 'go.mod'),
    `module consumer\n\ngo 1.27.2\n\nrequire github.com/KogenAI/kogen-loop v0.0.0\n\nreplace github.com/KogenAI/kogen-loop => ${process.cwd()}\n`);
  this.consumer = {dir, build: null, run: null, report: null};
});

When('release-held-kogen-loop: the program is built against this checkout and run', function () {
  const c = this.consumer;
  const build = spawnSync('go', ['build', '-o', path.join(c.dir, 'consumer'), '.'],
    {cwd: c.dir, encoding: 'utf8', timeout: 100000, env: goEnv()});
  c.build = {status: build.status, error: build.error, output: `${build.stdout || ''}${build.stderr || ''}`};
  if (build.status !== 0) return;
  const run = spawnSync(path.join(c.dir, 'consumer'), [], {cwd: c.dir, encoding: 'utf8', timeout: 60000});
  c.run = {status: run.status, error: run.error, output: `${run.stdout || ''}${run.stderr || ''}`};
  if (run.status === 0) c.report = JSON.parse(run.stdout);
});

Then('release-held-kogen-loop: the build succeeds', function () {
  const b = this.consumer.build;
  assert.equal(b.error, undefined, `go build: ${b.error}`);
  assert.equal(b.status, 0, `go build of the consumer program against the checkout exited ${b.status}:\n${b.output}`);
  const r = this.consumer.run;
  assert.equal(r.error, undefined, `consumer program: ${r.error}`);
  assert.equal(r.status, 0, `consumer program exited ${r.status}:\n${r.output}`);
});

Then('release-held-kogen-loop: the program reports {string} as {string}', function (key, want) {
  const report = this.consumer.report;
  assert.ok(report, 'the consumer program produced no report');
  const got = key.split('.').reduce((v, k) => (v === undefined || v === null ? v : v[k]), report);
  assert.equal(got, want, `report ${key}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}; report ${JSON.stringify(report)}`);
});

// The loop module's own release checks that run inside the step limit: go build and go vet.
function goCheck(args) {
  const r = spawnSync('go', args, {cwd: process.cwd(), encoding: 'utf8', timeout: 100000, env: {...process.env, GOFLAGS: '-mod=mod', GOWORK: 'off', GOPROXY: 'off', GOTOOLCHAIN: 'local'}});
  assert.equal(r.error, undefined, `go ${args.join(' ')}: ${r.error}`);
  assert.equal(r.status, 0, `go ${args.join(' ')} exited ${r.status}:\n${r.stdout}${r.stderr}`);
}

Then('release-held-kogen-loop: the loop module passes go build', function () {
  goCheck(['build', '-o', '/dev/null', './...']);
});

Then('release-held-kogen-loop: the loop module passes go vet', function () {
  goCheck(['vet', './...']);
});

After(function () {
  if (this.consumer) fs.rmSync(this.consumer.dir, {recursive: true, force: true});
});
