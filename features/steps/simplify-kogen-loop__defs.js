const { Then } = require('@cucumber/cucumber')
const { readFileSync } = require('node:fs')
const { createHash } = require('node:crypto')
const assert = require('node:assert/strict')

Then('simplify-kogen-loop: {string} matches the formatted deletion with SHA256 {string}', (path, expected) => {
  assert.equal(createHash('sha256').update(readFileSync(path)).digest('hex'), expected)
})
