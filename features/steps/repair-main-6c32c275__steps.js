const assert = require("assert");
const { execFileSync } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { Given, Then } = require("@cucumber/cucumber");

const driverSrc = path.join("features", "steps", "repair-main-6c32c275__driver", "main.go");

function runDriver(mode) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "repair-main-6c32c275-"));
  const bin = path.join(dir, "driver");
  try {
    execFileSync("go", ["build", "-o", bin, driverSrc], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
    execFileSync(bin, [mode], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  } catch (err) {
    const out = `${err.stdout || ""}${err.stderr || ""}`.trim();
    throw new Error(`driver ${mode} failed: ${out || err.message}`);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

function runGoTest(pkg, testName) {
  const args = ["test", "-v", "-count=1", "-run", `^${testName}$`, pkg];
  let out = "";
  try {
    out = execFileSync("go", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  } catch (err) {
    const combined = `${err.stdout || ""}${err.stderr || ""}`.trim();
    throw new Error(`go ${args.join(" ")} failed for ${testName}: ${combined || err.message}`);
  }
  assert.ok(
    out.includes(`--- PASS: ${testName}`),
    `expected ${testName} to run and pass in ${pkg} (go ${args.join(" ")}), got:\n${out}`
  );
}

Given(
  "repair-main-6c32c275: {word} exists and {word} passes in {word}",
  { timeout: 60000 },
  function (relPath, testName, pkg) {
    assert.ok(fs.existsSync(relPath), `missing repository test file: ${relPath}`);
    runGoTest(pkg, testName);
  }
);

Then(
  "repair-main-6c32c275: check {word} finds no tight wall-clock deadline",
  { timeout: 60000 },
  function (mode) {
    runDriver(mode);
  }
);
