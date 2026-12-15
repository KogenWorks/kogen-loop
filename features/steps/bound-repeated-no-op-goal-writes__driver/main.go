package main

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"strings"

	"github.com/KogenAI/kogen-loop/loop"
	"github.com/KogenAI/kogen-loop/provider"
	"github.com/KogenAI/kogen-loop/tools"
)

const failure = "failed: Even numbers (line 3)"

type script struct {
	turns []string
	n     int
	fresh string
}

func (s *script) Request(_ context.Context, r loop.Request) (*provider.Response, []any, error) {
	if s.n == len(s.turns) {
		return nil, nil, errors.New("script exhausted")
	}
	if len(r.Input) == 1 && s.n > 0 {
		m, _ := r.Input[0].(map[string]any)
		if m["content"] == "is-even\n\nDiff so far:\nbad\n\nGoal not reached. Unmet items:\n- "+failure {
			s.fresh += fmt.Sprint(s.n + 1)
		}
	}
	resp := &provider.Response{}
	for i, ch := range s.turns[s.n] {
		name := map[rune]string{'w': "write_file", 'x': "write_file", 'r': "read_file", 'b': "report_blocker", 'f': "finish", 's': "stuck"}[ch]
		args := map[rune]string{'w': `{"path":"even","content":"bad"}`, 'x': `{"path":"even","content":"fixed"}`, 'r': `{"path":"even"}`, 'b': `{"reason":"blocked"}`, 's': `{"reason":"blocked","affected":["even"]}`, 'f': `{}`}[ch]
		resp.Items = append(resp.Items, map[string]any{"type": "function_call", "call_id": fmt.Sprintf("%d-%d", s.n, i), "name": name, "arguments": args})
	}
	s.n++
	return resp, r.Input, nil
}

func main() {
	dir, err := os.MkdirTemp("", "goal-")
	if err != nil {
		panic(err)
	}
	defer os.RemoveAll(dir)
	path := filepath.Join(dir, "even")
	if err := os.WriteFile(path, []byte("bad"), 0600); err != nil {
		panic(err)
	}
	tree := func(context.Context) (string, error) { b, e := os.ReadFile(path); return string(b), e }
	s := &script{turns: strings.Fields(os.Args[1])}
	calls, checks := "", 0
	g := loop.GoalLoop{Requester: s, Intent: "is-even", Tree: tree, Diff: tree, Round: loop.Round{Tools: &tools.Tools{Root: dir, Enabled: []string{"write_file", "read_file"}}}, Goal: func(ctx context.Context) ([]string, error) {
		checks++
		v, e := tree(ctx)
		if e != nil {
			return nil, e
		}
		if v == "fixed" {
			return nil, nil
		}
		return []string{failure}, nil
	}, Hooks: loop.Hooks{HandleCall: func(_ context.Context, c tools.Call) (loop.Handled, error) {
		return loop.Handled{Handled: c.Name == "report_blocker", Output: tools.Output{Text: "noted"}}, nil
	}, AfterCall: func(_ context.Context, c tools.Call, o tools.Output, _ bool, _ []any) error {
		if c.Name == "write_file" && !strings.HasPrefix(o.Text, "ok: replaced even") || c.Name == "read_file" && !strings.Contains(o.Text, "bad") {
			return fmt.Errorf("tool: %s", o.Text)
		}
		calls += map[string]string{"write_file": "w", "read_file": "r", "report_blocker": "b", "finish": "f", "stuck": "s"}[c.Name]
		return nil
	}}}
	result, err := g.Run(context.Background(), nil)
	if err != nil {
		fmt.Println(err)
		return
	}
	if err := json.NewEncoder(os.Stdout).Encode([]any{result.Outcome, result.Unmet, result.Turns, result.Conversations, s.fresh, calls, checks}); err != nil {
		panic(err)
	}
}
