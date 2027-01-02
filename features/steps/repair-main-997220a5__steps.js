const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { Given, Then } = require("@cucumber/cucumber");

function withTempDir(run) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "rm997-"));
  try {
    return run(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

function passes(cwd, env, pkg, list) {
  const names = list.split(",");
  const args = ["test", "-count=1", "-v", "-run", `^(${names.join("|")})$`, `./${pkg}`];
  const result = spawnSync("go", args, {
    cwd,
    env,
    encoding: "utf8",
    timeout: 110000,
    maxBuffer: 16 * 1024 * 1024,
  });
  const output = `${result.stdout || ""}${result.stderr || ""}`;
  const command = `go ${args.join(" ")}`;
  const missing = names.filter((name) => !new RegExp(`^--- PASS: ${name} \\(`, "m").test(output));
  assert.ok(
    result.status === 0 && missing.length === 0,
    `${command}: got exit ${result.status} and no pass for [${missing.join(", ")}], want exit 0 and a pass for [${names.join(", ")}]\n${output.slice(-4000)}`
  );
}

Given("repair-main-997220a5: the repository checkout is ready", function () {
  assert.ok(fs.existsSync("go.mod"), "got no go.mod, want the repository root");
});

Then(
  "repair-main-997220a5: with every shell command starting {int} seconds late, package {string} passes the tests {string}",
  { timeout: 115000 },
  function (seconds, pkg, list) {
    withTempDir((dir) => {
      const root = process.cwd();
      fs.cpSync(root, dir, {
        recursive: true,
        filter: (source) => ![".git", ".kogen"].includes(path.relative(root, source)),
      });
      const file = path.join(dir, "sys", "sys.go");
      const source = fs.readFileSync(file, "utf8");
      const start = 'exec.Command("/bin/sh", "-c", ';
      assert.ok(source.includes(start), `got no ${start} in sys/sys.go, want the shell start to delay`);
      fs.writeFileSync(file, source.replaceAll(start, `${start}"sleep ${seconds}; "+`));
      passes(dir, process.env, pkg, list);
    });
  }
);

Then(
  "repair-main-997220a5: with every sleep command taking {float} seconds longer, package {string} passes the tests {string}",
  { timeout: 115000 },
  function (seconds, pkg, list) {
    withTempDir((dir) => {
      fs.writeFileSync(path.join(dir, "sleep"), `#!/bin/sh\n/bin/sleep ${seconds}\nexec /bin/sleep "$@"\n`, { mode: 0o755 });
      const env = { ...process.env, PATH: `${dir}${path.delimiter}${process.env.PATH}` };
      passes(process.cwd(), env, pkg, list);
    });
  }
);
