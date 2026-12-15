//go:build ignore

package main

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"github.com/KogenAI/kogen-loop/loop"
	"github.com/KogenAI/kogen-loop/provider"
	"github.com/KogenAI/kogen-loop/tools"
	"os"
)

type key struct{}
type script struct {
	mode     string
	n, clock int
	events   []string
}

func (s *script) Request(ctx context.Context, r loop.Request) (*provider.Response, []any, error) {
	s.n++
	i := s.n
	m, _ := r.Input[len(r.Input)-1].(map[string]any)
	if m["role"] != "user" || len(m) != 2 {
		panic("expected user feedback")
	}
	content := m["content"].(string)
	s.events = append(s.events, fmt.Sprintf("%s:%d:%s", r.Owner, len(r.Input), content))
	if i > len(s.mode) {
		return nil, nil, errors.New("unexpected request")
	}
	kind := s.mode[i-1]
	if kind == '!' {
		return nil, nil, endError{}
	}
	item := map[string]any{"type": "message", "role": "assistant", "content": []any{map[string]any{"type": "output_text", "text": "done"}}}
	if kind == 'r' {
		item = map[string]any{"type": "function_call", "name": "read", "call_id": "c-read", "arguments": `{"summary":"x"}`}
	}
	s.clock += i
	return &provider.Response{ID: fmt.Sprint(i), Items: []map[string]any{item}, Usage: provider.Usage{Input: 10 * i, Cached: i, Output: 3 * i, Reasoning: i}}, r.Input, nil
}

type endError struct{}

func (endError) Error() string { return "recording ended" }
func main() {
	s := script{mode: os.Args[1]}
	base := context.WithValue(context.Background(), key{}, "original")
	ctx, cancel := context.WithCancel(base)
	defer cancel()
	checks, start, elapsed := 0, 0, 0
	var total provider.Usage
	g := loop.GoalLoop{Requester: &s, Round: loop.Round{Owner: "build"}, Intent: "Intent", Goal: func(context.Context) ([]string, error) {
		checks++
		s.events = append(s.events, "check")
		if checks == len(s.mode) && s.mode[checks-1] == 'g' {
			return nil, nil
		}
		return []string{"A", "B"}, nil
	}, Tree: func(context.Context) (string, error) {
		if s.mode[0] == 'e' {
			return fmt.Sprint(min(checks, 3)), nil
		}
		return "T", nil
	}, Diff: func(context.Context) (string, error) {
		if s.mode[0] == 'c' {
			cancel()
		}
		return fmt.Sprintf("D%d", checks), nil
	}, Hooks: loop.Hooks{
		BeforeRequest: func(ctx context.Context, _ []any) error {
			start = s.clock
			s.events = append(s.events, fmt.Sprint(ctx.Value(key{})))
			return nil
		},
		AfterResponse: func(ctx context.Context, r *provider.Response, _ []any) error {
			elapsed += s.clock - start
			total = total.Add(r.Usage)
			s.events = append(s.events, fmt.Sprint(ctx.Value(key{}), ":", r.ID, ":", s.clock-start, ":", r.Usage.Input))
			return nil
		},
		HandleCall: func(_ context.Context, c tools.Call) (loop.Handled, error) {
			s.events = append(s.events, c.Name)
			return loop.Handled{Handled: true}, nil
		}}}
	var res loop.GoalResult
	var err error
	if s.mode[0] == 's' {
		res, err = g.Resume(ctx)
	} else {
		res, err = g.Run(ctx, []any{map[string]any{"role": "user", "content": "start"}})
	}
	status := string(res.Outcome)
	if errors.Is(err, endError{}) && status == "" {
		status = "end"
	} else if errors.Is(err, context.Canceled) && status == "" {
		status = "cancelled"
	} else if err != nil {
		status = "error:" + err.Error()
	}
	json.NewEncoder(os.Stdout).Encode([]any{s.events, status, res.Unmet, res.Turns, res.Conversations, elapsed, total.Input, total.Cached, total.Output, total.Reasoning})
}
