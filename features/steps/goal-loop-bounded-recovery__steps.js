const assert = require('node:assert/strict')
const { execFileSync } = require('node:child_process')

function run(script) {
  return JSON.parse(execFileSync('go', ['run', 'features/steps/goal-loop-bounded-recovery__driver/main.go', script], { encoding: 'utf8' }))
}

function compare(actual, expected) {
  assert.deepStrictEqual(actual, expected)
}

if (require.main === module) {
  const actual = run('ettg')
  const expected = [[
    'original', 'build:1:start', 'original:1:1:10', 'check',
    'original', 'build:3:Goal not reached. Unmet items:\n- A\n- B', 'original:2:2:20', 'check',
    'original', 'build:5:Goal not reached. Unmet items:\n- A\n- B\nNext open item: A', 'original:3:3:30', 'check',
    'original', 'build:1:Intent\n\nDiff so far:\nD3\n\nGoal not reached. Unmet items:\n- A\n- B', 'original:4:4:40', 'check'
  ], 'reached', null, 4, 2, 10, 100, 10, 30, 10]
  if (process.argv[2] === 'bad') actual[6] = 60
  try { compare(actual, expected) } catch (error) {
    if (!(error instanceof assert.AssertionError)) throw error
    console.log('trace mismatch')
    process.exitCode = 1
  }
} else {
  const { When, Then } = require('@cucumber/cucumber')
  When('goal-loop-bounded-recovery: the caller runs {string}', function (script) {
    this.trace = run(script)
  })
  Then('goal-loop-bounded-recovery: the attempt trace is', function (json) {
    compare(this.trace, JSON.parse(json))
  })
}
