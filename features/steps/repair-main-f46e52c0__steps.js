const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { Given, Then } = require("@cucumber/cucumber");

function runDriver(mode) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "repair-main-f46e52c0-"));
  const bin = path.join(dir, "driver");
  try {
    execFileSync(
      "go",
      ["build", "-o", bin, "./features/steps/repair-main-f46e52c0__driver"],
      { encoding: "utf8", stdio: "pipe" }
    );
    return execFileSync(bin, [mode], { encoding: "utf8", stdio: "pipe" });
  } catch (err) {
    const out = [err.stdout || "", err.stderr || ""].join("\n").trim();
    assert.fail(`driver ${mode} failed: ${out || err.message}`);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

Given("repair-main-f46e52c0: the repository checkout is ready", function () {
  assert.ok(fs.existsSync("go.mod"), "go.mod not found");
});

Then("repair-main-f46e52c0: the shell lifecycle hang guards exceed their short deadlines", function () {
  runDriver("shell-lifecycle");
});

Then("repair-main-f46e52c0: the shell empty handle wait exceeds its short deadline", function () {
  runDriver("shell-empty-handle");
});

Then("repair-main-f46e52c0: the provider stream timeouts exceed their short deadlines", function () {
  runDriver("provider-stream");
});

Then("repair-main-f46e52c0: the contract provider budget guard no longer fails at twenty seconds", function () {
  runDriver("contract-provider");
});

Then("repair-main-f46e52c0: the contract sys hang guards exceed their short deadlines", function () {
  runDriver("contract-sys");
});
