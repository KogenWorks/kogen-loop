// Driver of the loop-replace-text-missing-file-not-found acceptance: it runs one
// replace_text call in a temporary workspace and prints what the model received and
// what the workspace holds afterwards.
// Input (stdin): {"files":[{"name":n,"content":s}],"path":p,"old_text":o,"new_text":n};
// output (stdout): {"text":t,"kind":k,"entries":[relative paths],"contents":{name:content}}.
package main

import (
	"context"
	"encoding/json"
	"fmt"
	"io/fs"
	"os"
	"path/filepath"

	"github.com/KogenAI/kogen-loop/tools"
)

type file struct {
	Name    string `json:"name"`
	Content string `json:"content"`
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
	for _, f := range in.Files {
		full := filepath.Join(root, f.Name)
		must(os.MkdirAll(filepath.Dir(full), 0o755))
		must(os.WriteFile(full, []byte(f.Content), 0o644))
	}
	args := map[string]any{"path": in.Path, "old_text": in.OldText, "new_text": in.NewText}
	t := tools.Tools{Root: root, Enabled: []string{"replace_text"}}
	res, err := t.RunClassified(context.Background(), "replace_text", args)
	must(err)
	entries := []string{}
	contents := map[string]string{}
	must(filepath.WalkDir(root, func(p string, d fs.DirEntry, err error) error {
		if err != nil {
			return err
		}
		if p == root {
			return nil
		}
		rel, err := filepath.Rel(root, p)
		if err != nil {
			return err
		}
		entries = append(entries, filepath.ToSlash(rel))
		if !d.IsDir() {
			data, err := os.ReadFile(p)
			if err != nil {
				return err
			}
			contents[filepath.ToSlash(rel)] = string(data)
		}
		return nil
	}))
	out, err := json.Marshal(map[string]any{"text": res.Text, "kind": res.ErrorKind, "entries": entries, "contents": contents})
	must(err)
	fmt.Println(string(out))
}
