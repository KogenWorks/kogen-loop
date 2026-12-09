// Driver of the loop-replace-text-refuses-oversized-file acceptance: it runs one
// replace_text call in a temporary workspace and prints what the model received and what
// the workspace files hold afterwards.
// Input (stdin): {"files":[{"name":n,"prefix":s,"a":count}],"path":p,"old_text":o,"new_text":n};
// each file holds prefix followed by count letters "a".
// Output (stdout): {"text":t,"kind":k,"files":{name:{"size":n,"unchanged":bool,"head":first 16 bytes}}}.
package main

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"

	"github.com/KogenAI/kogen-loop/tools"
)

type file struct {
	Name   string `json:"name"`
	Prefix string `json:"prefix"`
	A      int    `json:"a"`
}

type input struct {
	Files   []file `json:"files"`
	Path    string `json:"path"`
	OldText string `json:"old_text"`
	NewText string `json:"new_text"`
}

func must(err error) {
	if err != nil {
		panic(err)
	}
}

func main() {
	var in input
	must(json.NewDecoder(os.Stdin).Decode(&in))
	root, err := os.MkdirTemp("", "replace-text-")
	must(err)
	defer os.RemoveAll(root)
	before := map[string][]byte{}
	for _, f := range in.Files {
		content := append([]byte(f.Prefix), bytes.Repeat([]byte("a"), f.A)...)
		must(os.WriteFile(filepath.Join(root, f.Name), content, 0o644))
		before[f.Name] = content
	}
	args := map[string]any{"path": in.Path, "old_text": in.OldText, "new_text": in.NewText}
	t := tools.Tools{Root: root, Enabled: []string{"replace_text"}}
	res, err := t.RunClassified(context.Background(), "replace_text", args)
	must(err)
	files := map[string]any{}
	for name, was := range before {
		now, err := os.ReadFile(filepath.Join(root, name))
		must(err)
		files[name] = map[string]any{"size": len(now), "unchanged": bytes.Equal(now, was), "head": string(now[:min(16, len(now))])}
	}
	out, err := json.Marshal(map[string]any{"text": res.Text, "kind": res.ErrorKind, "files": files})
	must(err)
	fmt.Println(string(out))
}
