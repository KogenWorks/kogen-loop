const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
function run(script) {
  return execFileSync('go', ['run', './features/steps/bound-repeated-no-op-goal-writes__driver', script], {encoding:'utf8'}).trim();
}
function compare(actual, expected) {
  assert.deepEqual(JSON.parse(actual), JSON.parse(expected));
}
if (require.main === module) {
  const actual = run('s r r r r r x');
  try { compare(actual, process.argv[2]); }
  catch (err) { if (!(err instanceof assert.AssertionError)) throw err; console.log('trace mismatch'); process.exitCode = 1; }
} else {
  const {When, Then} = require('@cucumber/cucumber');
  When('bound-repeated-no-op-goal-writes: run {string}', {timeout: 120000}, function(script) { this.trace = run(script); });
  Then('bound-repeated-no-op-goal-writes: the trace equals', function(expected) { compare(this.trace, expected); });
}
