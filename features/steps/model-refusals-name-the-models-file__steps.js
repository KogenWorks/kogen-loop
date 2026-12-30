'use strict';

const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { Given, When, Then, After } = require('@cucumber/cucumber');

let builtBin = '';
let tempDir = '';

function ensureBin() {
  if (builtBin && fs.existsSync(builtBin)) {
    return builtBin;
  }
  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kogen-model-refusals-'));
  builtBin = path.join(tempDir, 'driver');
  execFileSync('go', ['build', '-o', builtBin, './features/steps/model-refusals-name-the-models-file__driver'], {
    stdio: 'pipe',
  });
  return builtBin;
}

function runDriver(args) {
  const stdout = execFileSync(ensureBin(), args, { encoding: 'utf8' });
  return JSON.parse(stdout);
}

After(function () {
  if (tempDir && fs.existsSync(tempDir)) {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
  tempDir = '';
  builtBin = '';
});

Given('model-refusals-name-the-models-file: the refusal driver binary is built', function () {
  ensureBin();
});

When('model-refusals-name-the-models-file: I trigger a model refusal for roles {string}', function (rolesCsv) {
  this.results = rolesCsv.split(',').map((role) => runDriver(['refusal', role]));
});

When('model-refusals-name-the-models-file: I trigger unknown provider across {string}', function (entriesCsv) {
  this.results = entriesCsv.split(',').map((entry) => runDriver(['unknown-provider', entry]));
});

When('model-refusals-name-the-models-file: I trigger missing base_url across {string}', function (entriesCsv) {
  this.results = entriesCsv.split(',').map((entry) => runDriver(['missing-base-url', entry]));
});

Then('model-refusals-name-the-models-file: each refusal exits 4 and keeps the provider error first line', function () {
  for (const r of this.results) {
    assert.equal(r.exit, 4, `role ${r.label}: expected exit 4, got ${r.exit}`);
    const first = r.render.split('\n')[0];
    assert.equal(
      first,
      'provider/model_unavailable: OpenAI-compatible refused HTTP 400; no route or model fallback',
      `role ${r.label}: unexpected first line ${JSON.stringify(first)}`
    );
  }
});

Then("model-refusals-name-the-models-file: each refusal's hint and selection lines name .kogen\\/models.yaml and .kogen\\/local\\/models.yaml without project.yaml", function () {
  for (const r of this.results) {
    const hintLines = r.lines.filter((l) => l.startsWith('model ') && l.includes('was sent to '));
    const selLines = r.lines.filter((l) => l.startsWith('selection '));
    assert.equal(hintLines.length, 1, `role ${r.label}: expected 1 hint line, got ${JSON.stringify(r.lines)}`);
    assert.equal(selLines.length, 1, `role ${r.label}: expected 1 selection line, got ${JSON.stringify(r.lines)}`);
    for (const line of [...hintLines, ...selLines]) {
      assert.match(line, /\.kogen\/models\.yaml/, `role ${r.label}: missing .kogen/models.yaml in ${JSON.stringify(line)}`);
      assert.match(line, /\.kogen\/local\/models\.yaml/, `role ${r.label}: missing .kogen/local/models.yaml in ${JSON.stringify(line)}`);
      assert.doesNotMatch(line, /project\.yaml/, `role ${r.label}: must not name project.yaml in ${JSON.stringify(line)}`);
    }
  }
});

Then('model-refusals-name-the-models-file: each selection line names models.<role>.model and models.<role>.effort', function () {
  for (const r of this.results) {
    const selLines = r.lines.filter((l) => l.startsWith('selection '));
    assert.equal(selLines.length, 1, `role ${r.label}: expected 1 selection line, got ${JSON.stringify(r.lines)}`);
    const want = `models.${r.label}.model / models.${r.label}.effort`;
    assert.ok(selLines[0].includes(want), `role ${r.label}: expected ${want} in ${JSON.stringify(selLines[0])}`);
  }
});

Then('model-refusals-name-the-models-file: no refusal line names shape_workers', function () {
  for (const r of this.results) {
    assert.doesNotMatch(r.render, /shape_workers/, `role ${r.label}: must not name shape_workers in ${JSON.stringify(r.render)}`);
  }
});

Then('model-refusals-name-the-models-file: each preflight error exits 4 and names .kogen\\/models.yaml and .kogen\\/local\\/models.yaml without project.yaml', function () {
  for (const r of this.results) {
    assert.equal(r.exit, 4, `${r.label}: expected exit 4, got ${r.exit}`);
    assert.match(r.detail, /\.kogen\/models\.yaml/, `${r.label}: missing .kogen/models.yaml in ${JSON.stringify(r.detail)}`);
    assert.match(r.detail, /\.kogen\/local\/models\.yaml/, `${r.label}: missing .kogen/local/models.yaml in ${JSON.stringify(r.detail)}`);
    assert.doesNotMatch(r.detail, /project\.yaml/, `${r.label}: must not name project.yaml in ${JSON.stringify(r.detail)}`);
  }
});

Then('model-refusals-name-the-models-file: each preflight error names the setting {string}', function (setting) {
  for (const r of this.results) {
    assert.ok(r.detail.includes(setting), `${r.label}: missing setting ${JSON.stringify(setting)} in ${JSON.stringify(r.detail)}`);
  }
});
