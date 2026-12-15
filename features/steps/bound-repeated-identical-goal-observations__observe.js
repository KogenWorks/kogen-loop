const assert = require('node:assert/strict');
function compare(actual, expected) {
  assert.deepStrictEqual(JSON.parse(actual), JSON.parse(expected));
}
if (require.main === module) {
  try { compare(process.argv[2], process.argv[3]); }
  catch { console.log('different'); process.exitCode = 1; }
} else {
  const {Then} = require('@cucumber/cucumber');
  const {execFileSync} = require('node:child_process');
  Then('bound-repeated-identical-goal-observations: {word} returns the expected record', function(mode, expected) {
    const actual = execFileSync('go', ['run', './features/steps/bound-repeated-identical-goal-observations__driver', mode], {encoding:'utf8'});
    compare(actual, expected);
  });
}
