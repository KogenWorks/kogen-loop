// Driver of the loop-replace-text-empty-old-text-checked-first acceptance: it runs one
// replace_text call in a temporary workspace and prints what the model received and what
// the workspace holds afterwards.
// Input (stdin): {"files":[{"name":n,"content":s}],"folders":[n],"path":p,"old_text":o,"new_text":n};
// output (stdout): {"text":t,"kind":k,"entries":[relative paths, folders with a trailing /],"contents":{file:content}}.
package main

import (
	"context"
	"encoding/json"
	"fmt"
	"io/fs"
	"os"
	"path/filepath"
	"sort"

	"github.com/KogenAI/kogen-loop/tools"
)

type file struct {
	Name    string `json:"name"`
	Content string `json:"content"`
}

type input struct {
	Files   []file   `json:"files"`
	Folders []string `json:"folders"`
	Path    string   `json:"path"`
	OldText string   `json:"old_text"`
	NewText string   `json:"new_text"`
}

func must(err error) {
	if err != nil {
		panic(err)
	}
}

func main() {
	var in input
	must(json.NewDecoder(os.Stdin).Decode(&in))
	root, err := os.MkdirTemp("", "replace-empty-first-")
	must(err)
	defer os.RemoveAll(root)
	for _, d := range in.Folders {
		must(os.MkdirAll(filepath.Join(root, d), 0o755))
	}
	for _, f := range in.Files {
		must(os.MkdirAll(filepath.Dir(filepath.Join(root, f.Name)), 0o755))
		must(os.WriteFile(filepath.Join(root, f.Name), []byte(f.Content), 0o644))
	}
	t := tools.Tools{Root: root, Enabled: []string{tools.ReplaceTextTool}}
	res, err := t.RunClassified(context.Background(), tools.ReplaceTextTool, map[string]any{
		"path": in.Path, "old_text": in.OldText, "new_text": in.NewText,
	})
	must(err)
	entries := []string{}
	contents := map[string]string{}
	must(filepath.WalkDir(root, func(p string, d fs.DirEntry, err error) error {
		if err != nil || p == root {
			return err
		}
		rel, err := filepath.Rel(root, p)
		if err != nil {
			return err
		}
		if d.IsDir() {
			entries = append(entries, rel+"/")
			return nil
		}
		data, err := os.ReadFile(p)
		if err != nil {
			return err
		}
		entries = append(entries, rel)
		contents[rel] = string(data)
		return nil
	}))
	sort.Strings(entries)
	out, err := json.Marshal(map[string]any{"text": res.Text, "kind": res.ErrorKind, "entries": entries, "contents": contents})
	must(err)
	fmt.Println(string(out))
}
