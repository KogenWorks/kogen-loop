// Driver of the loop-replace-text-not-found-names-trimmed-match acceptance: it runs
// replace_text calls in order in a temporary workspace and prints what the model received
// for each and what the workspace holds afterwards.
// Input (stdin): {"files":[{"name":n,"content":s}],"calls":[{"path":p,"old_text":o,"new_text":n}]};
// output (stdout): {"results":[{"text":t,"kind":k}],"contents":{file:content}}.
package main

import (
	"context"
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"

	"github.com/KogenAI/kogen-loop/tools"
)

type file struct {
	Name    string `json:"name"`
	Content string `json:"content"`
}

type call struct {
	Path    string `json:"path"`
	OldText string `json:"old_text"`
	NewText string `json:"new_text"`
}

type input struct {
	Files []file `json:"files"`
	Calls []call `json:"calls"`
}

type result struct {
	Text string `json:"text"`
	Kind string `json:"kind"`
}

func must(err error) {
	if err != nil {
		panic(err)
	}
}

func main() {
	var in input
	must(json.NewDecoder(os.Stdin).Decode(&in))
	root, err := os.MkdirTemp("", "replace-trimmed-")
	must(err)
	defer os.RemoveAll(root)
	root, err = filepath.EvalSymlinks(root)
	must(err)
	for _, f := range in.Files {
		must(os.WriteFile(filepath.Join(root, f.Name), []byte(f.Content), 0o644))
	}
	t := tools.Tools{Root: root, Enabled: []string{tools.ReplaceTextTool}}
	results := []result{}
	for _, c := range in.Calls {
		res, err := t.RunClassified(context.Background(), tools.ReplaceTextTool, map[string]any{
			"path": c.Path, "old_text": c.OldText, "new_text": c.NewText,
		})
		must(err)
		results = append(results, result{Text: res.Text, Kind: res.ErrorKind})
	}
	contents := map[string]string{}
	for _, f := range in.Files {
		data, err := os.ReadFile(filepath.Join(root, f.Name))
		must(err)
		contents[f.Name] = string(data)
	}
	out, err := json.Marshal(map[string]any{"results": results, "contents": contents})
	must(err)
	fmt.Println(string(out))
}
