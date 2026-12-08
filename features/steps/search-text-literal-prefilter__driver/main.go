//go:build ignore

// Acceptance collector for search-text-literal-prefilter. It runs one search_text call, either
// with a recording Git runner (mode "record": every Git call is recorded and answers status 1)
// or on a real repository root (mode "real"), and prints what happened as JSON. The JS steps
// and the Gherkin own the expectations. It is not part of the product module.
package main

import (
	"context"
	"encoding/json"
	"fmt"
	"os"

	"github.com/KogenAI/kogen-loop/sys"
	"github.com/KogenAI/kogen-loop/tools"
)

type request struct {
	Mode    string `json:"mode"`
	Root    string `json:"root"`
	Pattern string `json:"pattern"`
}

type recorder struct{ calls [][]string }

func (r *recorder) Run(args ...string) (tools.GitResult, error) {
	r.calls = append(r.calls, append([]string{}, args...))
	return tools.GitResult{Status: 1}, nil
}
func (r *recorder) Head() string                          { return "" }
func (r *recorder) Tree(string, []string) (string, error) { return "", nil }

func main() {
	var req request
	if err := json.NewDecoder(os.Stdin).Decode(&req); err != nil {
		fmt.Fprintln(os.Stderr, "driver input:", err)
		os.Exit(2)
	}
	root := req.Root
	rec := &recorder{}
	tl := &tools.Tools{Enabled: []string{tools.SearchTextTool}}
	if req.Mode == "record" {
		dir, err := os.MkdirTemp("", "stlp-root-")
		if err != nil {
			fmt.Fprintln(os.Stderr, "driver root:", err)
			os.Exit(2)
		}
		defer os.RemoveAll(dir)
		root = dir
		tl.Repo = rec
	}
	tl.Root = root
	tl.Session = sys.NewWith(os.Environ(), root)
	out, err := tl.RunClassified(context.Background(), "search_text", map[string]any{"pattern": req.Pattern})
	res := map[string]any{"text": out.Text, "error_kind": out.ErrorKind, "calls": rec.calls}
	if err != nil {
		res["error"] = err.Error()
	}
	if err := json.NewEncoder(os.Stdout).Encode(res); err != nil {
		fmt.Fprintln(os.Stderr, "driver output:", err)
		os.Exit(2)
	}
}
