//go:build ignore

// Independent public-API collector for the goal loop. It reports observations; the JS
// observer and Gherkin own expectations. It is not part of the product module.
package main

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"

	"github.com/KogenAI/kogen-loop/loop"
	"github.com/KogenAI/kogen-loop/provider"
	"github.com/KogenAI/kogen-loop/sys"
	"github.com/KogenAI/kogen-loop/tools"
)

type phase struct {
	Mode      string             `json:"mode"`
	Responses [][]map[string]any `json:"responses"`
	Goals     [][]string         `json:"goals"`
	Trees     []string           `json:"trees"`
	Stronger  bool               `json:"stronger"`
}

type config struct {
	Files  map[string]string `json:"files"`
	Intent string            `json:"intent"`
	Diff   string            `json:"diff"`
	Phases []phase           `json:"phases"`
}

type seenRequest struct {
	Effort string `json:"effort"`
	Input  []any  `json:"input"`
	Tools  []any  `json:"tools"`
}

type recorder struct {
	cur  *phase
	seen []seenRequest
}

func (r *recorder) Request(ctx context.Context, req loop.Request) (*provider.Response, []any, error) {
	r.seen = append(r.seen, seenRequest{Effort: req.Role.Effort, Input: append([]any{}, req.Input...), Tools: req.Tools})
	i := len(r.seen) - 1
	if i >= len(r.cur.Responses) {
		return nil, nil, errors.New("responses exhausted")
	}
	return &provider.Response{ID: fmt.Sprintf("r%d", i+1), Items: r.cur.Responses[i]}, req.Input, nil
}

func main() {
	var c config
	if err := json.NewDecoder(os.Stdin).Decode(&c); err != nil {
		panic(err)
	}
	root, err := os.MkdirTemp("", "goal-loop-")
	if err != nil {
		panic(err)
	}
	defer os.RemoveAll(root)
	for p, text := range c.Files {
		if err := os.WriteFile(filepath.Join(root, p), []byte(text), 0600); err != nil {
			panic(err)
		}
	}
	s := sys.NewWith([]string{"HOME=" + root, "PATH=" + os.Getenv("PATH")}, root)
	rq := &recorder{}
	var cur *phase
	goalCalls, treeCalls := 0, 0
	g := &loop.GoalLoop{
		Round: loop.Round{
			Owner: "goal", Role: provider.Role{Provider: "chatgpt", Model: "fixture-model", Effort: "medium"},
			Instructions: "goal acceptance", Tools: &tools.Tools{Root: root, Session: s, Enabled: []string{"read_file"}},
		},
		Requester: rq,
		Goal: func(context.Context) ([]string, error) {
			if goalCalls >= len(cur.Goals) {
				return nil, errors.New("goals exhausted")
			}
			goalCalls++
			return cur.Goals[goalCalls-1], nil
		},
		Tree: func(context.Context) (string, error) {
			treeCalls++
			if len(cur.Trees) == 0 {
				return "T", nil
			}
			return cur.Trees[min(treeCalls, len(cur.Trees))-1], nil
		},
		Diff:   func(context.Context) (string, error) { return c.Diff, nil },
		Intent: c.Intent,
	}
	out := []map[string]any{}
	for i := range c.Phases {
		cur = &c.Phases[i]
		rq.cur, rq.seen = cur, nil
		goalCalls, treeCalls = 0, 0
		g.Stronger = nil
		if cur.Stronger {
			g.Stronger = &provider.Role{Provider: "chatgpt", Model: "fixture-model", Effort: "high"}
		}
		var res loop.GoalResult
		var runErr error
		if cur.Mode == "resume" {
			res, runErr = g.Resume(context.Background())
		} else {
			res, runErr = g.Run(context.Background(), []any{map[string]any{"role": "user", "content": "start"}})
		}
		errText := ""
		if runErr != nil {
			errText = runErr.Error()
		}
		out = append(out, map[string]any{
			"outcome": res.Outcome, "unmet": res.Unmet, "stuck": res.Stuck, "turns": res.Turns,
			"conversations": res.Conversations, "error": errText, "goal_calls": goalCalls, "requests": rq.seen,
		})
	}
	json.NewEncoder(os.Stdout).Encode(out)
}
