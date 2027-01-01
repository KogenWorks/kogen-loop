'use strict';
const { Given, When, Then, After } = require('@cucumber/cucumber');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const world = 'tightTestTimeLimits';

const lateness = {
  'a few seconds': { timedOut: 7, budget: 4, cancelled: 7, completed: 9 },
  '61 seconds': { timedOut: 61, budget: 61, cancelled: 61, completed: 61 }
};

function delayMethod(root, file, declaration, wrapper) {
  const target = path.join(root, file);
  const original = fs.readFileSync(target, 'utf8');
  assert.equal(original.split(declaration).length, 2, `one ${declaration} in ${file}`);
  const renamed = declaration.replace(/(\w+)\($/, 'unloaded$1(');
  fs.writeFileSync(target, original.replace(declaration, renamed));
  fs.writeFileSync(path.join(root, path.dirname(file), 'loaded_host.go'), wrapper);
}

function loadHost(root, late) {
  delayMethod(root, 'sys/sys.go', 'func (s *Session) Run(', `package sys

import "time"

func (s *Session) Run(command, dir string, opts Options) (Result, error) {
	result, err := s.unloadedRun(command, dir, opts)
	if command == "sleep 30" && result.TimedOut {
		time.Sleep(${late.timedOut} * time.Second)
	}
	return result, err
}
`);
  delayMethod(root, 'provider/respond.go', 'func (c *Client) Respond(', `package provider

import (
	"context"
	"strings"
	"time"

	"${modulePath(root)}/sys"
)

func (c *Client) Respond(ctx context.Context, s *sys.Session, req Request, obs Observer) (*Response, error) {
	response, err := c.unloadedRespond(ctx, s, req, obs)
	if err != nil && (strings.Contains(err.Error(), "ChatGPT response wait exceeded 1s") || strings.Contains(err.Error(), "ChatGPT response wait exceeded 2s")) {
		time.Sleep(${late.budget} * time.Second)
	}
	return response, err
}
`);
  delayMethod(root, 'tools/tools.go', 'func (t *Tools) RunContext(', `package tools

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"time"
)

func (t *Tools) RunContext(ctx context.Context, name string, args map[string]any) (Output, error) {
	output, err := t.unloadedRunContext(ctx, name, args)
	if errors.Is(err, context.Canceled) || errors.Is(err, context.DeadlineExceeded) {
		time.Sleep(${late.cancelled} * time.Second)
	}
	if strings.Contains(fmt.Sprint(output), "partial complete") {
		time.Sleep(${late.completed} * time.Second)
	}
	return output, err
}
`);
}

function modulePath(root) {
  return /^module (\S+)$/m.exec(fs.readFileSync(path.join(root, 'go.mod'), 'utf8'))[1];
}

function goTest(cwd, args) {
  return new Promise((resolve, reject) => {
    const child = spawn('go', ['test', '-timeout', '10m', ...args], { cwd });
    let output = '';
    child.stdout.on('data', chunk => { output += chunk; });
    child.stderr.on('data', chunk => { output += chunk; });
    child.on('error', reject);
    child.on('close', status => resolve({ status, output }));
  });
}

Given(/^a copy of the repository on a host where stops and completions arrive (a few seconds|61 seconds) late$/, function (delay) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'loaded-host-'));
  const source = process.cwd();
  fs.cpSync(source, root, {
    recursive: true,
    filter: entry => !['.git', '.kogen'].includes(path.relative(source, entry))
  });
  loadHost(root, lateness[delay]);
  this[world] = { root };
});

When('the sys, provider and tools tests run on that copy', { timeout: 660000 }, async function () {
  this[world].result = await goTest(this[world].root, ['-count=1', './sys', './provider', './tools']);
});

When('the whole test suite runs', { timeout: 660000 }, async function () {
  this[world] = { result: await goTest(process.cwd(), ['./...']) };
});

Then('those tests pass', function () {
  const { status, output } = this[world].result;
  assert.equal(status, 0, output);
});

function failurePlaces(output, file) {
  return new Set(output.split('\n')
    .map(line => line.trim())
    .filter(line => line.startsWith(`${file}:`) && line.includes(' after '))
    .map(line => line.split(':')[1]));
}

Then(/^those tests fail at (\d+) places? in "([^"]+)"$/, function (count, file) {
  const { status, output } = this[world].result;
  assert.notEqual(status, 0, output);
  assert.equal(failurePlaces(output, file).size, Number(count), output);
});

Then('those tests report no failure in {string}', function (file) {
  const { output } = this[world].result;
  assert.doesNotMatch(output, /\[build failed\]|\[setup failed\]|^panic:/m, output);
  for (const name of ['sys', 'provider', 'tools']) {
    assert.match(output, new RegExp(`^(ok|FAIL)\\s+\\S+/${name}\\s`, 'm'), output);
  }
  assert.equal(failurePlaces(output, file).size, 0, output);
});

After(function () {
  if (this[world]?.root) fs.rmSync(this[world].root, { recursive: true, force: true });
});
