'use strict';

const assert = require('node:assert/strict');
const {spawnSync} = require('node:child_process');
const path = require('node:path');
const {When, Then} = require('@cucumber/cucumber');

const driverPath = path.resolve('features/steps/kogen-loop-add-gemini-profile-drop-gpt__driver');

function runGo(args) {
  const result = spawnSync('go', args, {encoding: 'utf8', timeout: 120000});
  assert.equal(result.error, undefined, 'failed to invoke go ' + args.join(' '));
  return result;
}

When('I load the provider profile catalog', {timeout: 120000}, function () {
  const result = runGo(['run', driverPath]);
  assert.equal(result.status, 0, result.stdout + result.stderr);
  this.geminiProfileCatalog = JSON.parse(result.stdout);
});

Then('the catalog contains a valid Gemini profile entry with efforts, limits, settings, qualifications, and evidence', function () {
  const catalog = this.geminiProfileCatalog;
  assert.equal(catalog.schema_version, 1);
  assert.ok(Array.isArray(catalog.profiles) && catalog.profiles.length > 0, 'profiles catalog must be non-empty');

  const gemini = catalog.profiles.find((p) => p.provider === 'gemini');
  assert.ok(gemini, 'expected a profile with provider "gemini"');
  assert.ok(typeof gemini.id === 'string' && gemini.id.length > 0, 'gemini profile id must be non-empty');
  assert.ok(typeof gemini.model === 'string' && gemini.model.length > 0, 'gemini profile model must be non-empty');
  assert.ok(typeof gemini.route === 'string' && gemini.route.startsWith('https://'), 'gemini profile route must be https');
  assert.ok(Array.isArray(gemini.documented_efforts) && gemini.documented_efforts.length > 0, 'gemini documented_efforts must be non-empty');

  assert.ok(gemini.limits && typeof gemini.limits === 'object', 'gemini limits must be present');
  assert.ok(Number.isInteger(gemini.limits.context_tokens) && gemini.limits.context_tokens > 0, 'gemini context_tokens must be positive');
  assert.ok(Number.isInteger(gemini.limits.max_output_tokens) && gemini.limits.max_output_tokens > 0, 'gemini max_output_tokens must be positive');
  assert.ok(Number.isInteger(gemini.limits.reserve_tokens) && gemini.limits.reserve_tokens > 0, 'gemini reserve_tokens must be positive');

  assert.ok(gemini.settings && typeof gemini.settings === 'object', 'gemini settings must be present');
  for (const field of ['wire', 'effort', 'reasoning', 'output', 'tools', 'schema', 'replay', 'cache', 'images']) {
    assert.ok(typeof gemini.settings[field] === 'string' && gemini.settings[field].length > 0, `gemini settings.${field} must be non-empty`);
  }

  const efforts = new Set(gemini.documented_efforts);
  assert.ok(Array.isArray(gemini.evidence) && gemini.evidence.length > 0, 'gemini evidence must be non-empty');
  const evidenceIds = new Set(gemini.evidence.map((e) => e.id).filter((id) => typeof id === 'string' && id.length > 0));
  assert.equal(evidenceIds.size, gemini.evidence.length, 'gemini evidence entries must have unique non-empty ids');

  assert.ok(Array.isArray(gemini.qualifications) && gemini.qualifications.length > 0, 'gemini qualifications must be non-empty');
  for (const q of gemini.qualifications) {
    assert.ok(typeof q.role === 'string' && q.role.length > 0, 'qualification role must be non-empty');
    assert.ok(efforts.has(q.effort), `qualification effort ${q.effort} must be in documented_efforts`);
    assert.ok(Array.isArray(q.evidence_ids) && q.evidence_ids.length > 0, 'qualification evidence_ids must be non-empty');
    for (const id of q.evidence_ids) {
      assert.ok(evidenceIds.has(id), `qualification evidence_id ${id} must exist in evidence`);
    }
  }
});

Then('the first profile model is not {string}', function (forbiddenModel) {
  const catalog = this.geminiProfileCatalog;
  assert.ok(Array.isArray(catalog.profiles) && catalog.profiles.length > 0, 'profiles catalog must be non-empty');
  assert.notEqual(catalog.profiles[0].model, forbiddenModel, `default profile model must not be ${forbiddenModel}`);
});

When('I run the Go provider test suite', {timeout: 120000}, function () {
  this.geminiProviderTestResult = runGo(['test', '-v', '-count=1', './provider']);
});

Then('the Go test run succeeds with executed tests', function () {
  const result = this.geminiProviderTestResult;
  const output = result.stdout + result.stderr;
  assert.equal(result.status, 0, output);
  const executed = (output.match(/^--- PASS: /gm) || []).length;
  assert.ok(executed > 0, 'expected executed tests > 0, got:\n' + output);
});
