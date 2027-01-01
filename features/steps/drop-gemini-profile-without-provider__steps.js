'use strict';

const assert = require('node:assert/strict');
const {spawnSync} = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {Given, When, Then, After} = require('@cucumber/cucumber');

const driverPackage = './features/steps/drop-gemini-profile-without-provider__driver';

function runGo(args, cwd) {
  const result = spawnSync('go', args, {cwd, encoding: 'utf8', timeout: 500000});
  assert.ifError(result.error);
  return result;
}

When('drop-gemini: I read the profile list', {timeout: 600000}, function () {
  const result = runGo(['run', driverPackage], process.cwd());
  assert.equal(result.status, 0, result.stdout + result.stderr);
  this.dropGeminiListing = JSON.parse(result.stdout);
});

Then('drop-gemini: no profile or listing line names {string}', function (name) {
  const {catalog, text} = this.dropGeminiListing;
  assert.ok(catalog.profiles.length > 0, 'profile list is empty');
  assert.deepEqual(catalog.profiles.filter((p) => p.provider === name), []);
  assert.ok(!text.includes(name), text);
});

Then('drop-gemini: the profiles are {string} in that order', function (ids) {
  assert.deepEqual(this.dropGeminiListing.catalog.profiles.map((p) => p.id), ids.split(', '));
});

Then('drop-gemini: the Claude profile is the one from before', function () {
  const claude = this.dropGeminiListing.catalog.profiles.find((p) => p.provider === 'anthropic');
  assert.deepEqual(claude, {
    id: 'anthropic-sonnet-5-5',
    provider: 'anthropic',
    model: 'claude-sonnet-5-5',
    route: 'https://api.anthropic.com/v1/messages',
    documented_efforts: ['low', 'medium', 'high', 'xhigh', 'max'],
    limits: {context_tokens: 1000000, max_input_tokens: null, max_output_tokens: 128000, input_bytes: 0, reserve_tokens: 131072},
    settings: {
      wire: 'messages',
      stream: true,
      effort: 'output_config.effort',
      reasoning: 'adaptive',
      output: 'max_tokens',
      tools: 'auto',
      schema: 'input_schema',
      replay: 'signed-messages',
      cache: 'ephemeral-breakpoints',
      images: 'unsupported',
      strict_tools: '',
    },
    qualifications: [{role: 'review', effort: 'medium', evidence_ids: ['go-live-2026-10-24']}],
    evidence: [{
      id: 'go-live-2026-10-24',
      source_tree: '7e708f1c81a8d9d68956e422f2935b3959fc7639',
      archive_sha256: 'eaa60cc4383f25180542bf97f572b653a773dbc46538a48f816e519c0b76beee',
      landed_commit: 'bd800096ab51c34a8a4ce4fca7696122f0152b5b',
    }],
  });
});

Given('drop-gemini: a copy of this checkout with an added profile for provider {string}', function (provider) {
  this.dropGeminiCopy = fs.mkdtempSync(path.join(os.tmpdir(), 'drop-gemini-copy-'));
  fs.cpSync(process.cwd(), this.dropGeminiCopy, {
    recursive: true,
    filter: (source) => path.basename(source) !== '.git',
  });
  const file = path.join(this.dropGeminiCopy, 'provider', 'profiles.json');
  const catalog = JSON.parse(fs.readFileSync(file, 'utf8'));
  const claude = catalog.profiles.find((p) => p.provider === 'anthropic');
  catalog.profiles.push({...claude, id: 'unreachable-profile', provider});
  fs.writeFileSync(file, JSON.stringify(catalog, null, 2));
});

When('drop-gemini: I run the provider tests in that copy', {timeout: 600000}, function () {
  this.dropGeminiTests = runGo(['test', '-count=1', './provider'], this.dropGeminiCopy);
});

Then('drop-gemini: the tests fail and name {string}', function (provider) {
  const {status, stdout, stderr} = this.dropGeminiTests;
  assert.notEqual(status, 0, stdout + stderr);
  assert.ok((stdout + stderr).includes(provider), stdout + stderr);
});

Then('drop-gemini: the compatibility listing starts with:', function (expected) {
  const {text} = this.dropGeminiListing;
  assert.ok(text.startsWith(expected + '\n'), text);
});

After(function () {
  if (this.dropGeminiCopy) {
    fs.rmSync(this.dropGeminiCopy, {recursive: true, force: true});
  }
});
