//go:build ignore

// Acceptance collector for loop-search-text-refuses-empty-pattern. It runs one search_text call
// with the given JSON arguments on a real repository root and prints the classified result as
// JSON. The JS steps and the Gherkin own the expectations. It is not part of the product module.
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
	Root string         `json:"root"`
	Args map[string]any `json:"args"`
}

func main() {
	var req request
	if err := json.NewDecoder(os.Stdin).Decode(&req); err != nil {
		fmt.Fprintln(os.Stderr, "driver input:", err)
		os.Exit(2)
	}
	tl := &tools.Tools{Root: req.Root, Enabled: []string{tools.SearchTextTool}}
	tl.Session = sys.NewWith(os.Environ(), req.Root)
	out, err := tl.RunClassified(context.Background(), tools.SearchTextTool, req.Args)
	res := map[string]any{"text": out.Text, "error_kind": out.ErrorKind, "malformed_class": out.MalformedClass}
	if err != nil {
		res["error"] = err.Error()
	}
	if err := json.NewEncoder(os.Stdout).Encode(res); err != nil {
		fmt.Fprintln(os.Stderr, "driver output:", err)
		os.Exit(2)
	}
}
