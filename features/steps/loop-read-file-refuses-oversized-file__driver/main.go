// Driver of the loop-read-file-refuses-oversized-file acceptance: it runs one read_file
// call in a temporary workspace and prints what the model received.
// Input (stdin): {"files":[{"name":n,"prefix":s,"a":count}],"path":p,"start_line":n|null,"end_line":n|null};
// each file holds prefix followed by count letters "a".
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
	Files     []file `json:"files"`
	Path      string `json:"path"`
	StartLine *int64 `json:"start_line"`
	EndLine   *int64 `json:"end_line"`
}

func must(err error) {
	if err != nil {
		panic(err)
	}
}

func main() {
	var in input
	must(json.NewDecoder(os.Stdin).Decode(&in))
	root, err := os.MkdirTemp("", "read-file-")
	must(err)
	defer os.RemoveAll(root)
	for _, f := range in.Files {
		content := append([]byte(f.Prefix), bytes.Repeat([]byte("a"), f.A)...)
		must(os.WriteFile(filepath.Join(root, f.Name), content, 0o644))
	}
	args := map[string]any{"path": in.Path}
	if in.StartLine != nil {
		args["start_line"] = *in.StartLine
	}
	if in.EndLine != nil {
		args["end_line"] = *in.EndLine
	}
	t := tools.Tools{Root: root, Enabled: []string{"read_file"}}
	res, err := t.RunClassified(context.Background(), "read_file", args)
	must(err)
	out, err := json.Marshal(map[string]any{"text": res.Text, "kind": res.ErrorKind})
	must(err)
	fmt.Println(string(out))
}
