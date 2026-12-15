package main

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"reflect"

	"github.com/KogenAI/kogen-loop/loop"
	"github.com/KogenAI/kogen-loop/provider"
	"github.com/KogenAI/kogen-loop/tools"
)

type script struct {
	mode, root       string
	prefix, requests int
	fresh            []int
	delivered        []string
}

func (s *script) Request(ctx context.Context, r loop.Request) (*provider.Response, []any, error) {
	s.requests++
	n := s.requests
	if n > s.prefix+6 {
		return nil, nil, errors.New("script exhausted")
	}
	if reflect.DeepEqual(r.Input, []any{map[string]any{"role": "user", "content": "repair\n\nDiff so far:\nclean\n\nGoal not reached. Unmet items:\n- first\n- second"}}) {
		s.fresh = append(s.fresh, n)
	}
	name, args := "read_file", fmt.Sprintf(`{"path":"%c"}`, 'A'+(n-s.prefix-1)%2)
	if n <= s.prefix {
		switch s.mode {
		case "files":
			args = fmt.Sprintf(`{"path":"C%d"}`, n)
		case "ranges":
			args = fmt.Sprintf(`{"path":"C","end_line":%d}`, n)
		case "contents":
			args = `{"path":"C"}`
			if err := os.WriteFile(filepath.Join(s.root, "C"), []byte(fmt.Sprint(n)), 0600); err != nil {
				return nil, nil, err
			}
		case "evidence":
			name, args = "shell", `{"command":"check"}`
		}
	}
	if s.mode == "repair" && n == 5 {
		name, args = "write_file", `{"path":"A","content":"fixed"}`
	}
	item := map[string]any{"type": "function_call", "name": name, "arguments": args, "call_id": fmt.Sprint(n)}
	// The requester sends only a reset task, never earlier exchanges.
	return &provider.Response{Items: []map[string]any{item}, Usage: provider.Usage{Input: 1}}, []any{map[string]any{"role": "user", "content": "repair"}}, nil
}

func main() {
	root, err := os.MkdirTemp("", "goal-")
	must(err)
	defer os.RemoveAll(root)
	s := script{mode: os.Args[1], root: root}
	switch s.mode {
	case "files", "ranges", "contents", "evidence":
		s.prefix = 16
	}
	put := func(path, text string) { must(os.WriteFile(filepath.Join(root, path), []byte(text), 0600)) }
	put("A", "a")
	put("B", "b")
	put("C", "")
	for i := 1; i <= s.prefix; i++ {
		put(fmt.Sprint("C", i), "same")
	}
	read := func() (string, error) { b, e := os.ReadFile(filepath.Join(root, "A")); return string(b), e }
	checks, usage := 0, 0
	g := loop.GoalLoop{Requester: &s, Intent: "repair", Round: loop.Round{Tools: &tools.Tools{Root: root, Enabled: []string{"read_file", "write_file"}}}, Tree: func(context.Context) (string, error) { return read() }, Diff: func(context.Context) (string, error) { return "clean", nil }, Goal: func(context.Context) ([]string, error) {
		checks++
		a, e := read()
		if a == "fixed" {
			return nil, e
		}
		return []string{"first", "second"}, e
	}}
	if s.mode != "native" {
		g.Hooks.AfterResponse = func(_ context.Context, r *provider.Response, _ []any) error { usage += r.Usage.Input; return nil }
		g.Hooks.HandleCall = func(_ context.Context, c tools.Call) (loop.Handled, error) {
			if c.Name == "shell" {
				return loop.Handled{Handled: true, Output: tools.Output{Text: fmt.Sprint(s.requests)}}, nil
			}
			return loop.Handled{}, nil
		}
		g.Hooks.AfterCall = func(_ context.Context, _ tools.Call, o tools.Output, _ bool, _ []any) error {
			s.delivered = append(s.delivered, o.Text)
			return nil
		}
	}
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	if s.mode == "cancel" {
		g.Hooks.AfterResponse = func(_ context.Context, r *provider.Response, _ []any) error {
			usage += r.Usage.Input
			if s.requests == 5 {
				cancel()
			}
			return nil
		}
	}
	r, e := g.Run(ctx, nil)
	a, err := read()
	must(err)
	var failure string
	if errors.Is(e, context.Canceled) {
		failure = "canceled"
	} else if e != nil {
		failure = e.Error()
	}
	must(json.NewEncoder(os.Stdout).Encode([]any{failure, r.Outcome, r.Unmet, r.Turns, r.Conversations, s.fresh, s.requests, checks, usage, a, s.delivered}))
}
func must(err error) {
	if err != nil {
		panic(err)
	}
}
