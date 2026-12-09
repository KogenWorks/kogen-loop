// Driver of the loop-write-tools-refuse-empty-path acceptance: it runs one write_file or
// replace_text call in a temporary workspace and prints what the model received and what
// the workspace holds afterwards.
// Input (stdin): {"tool":t,"files":[{"name":n,"content":s}],"args":{...}};
// output (stdout): {"text":t,"kind":k,"entries":[relative paths, folders with a trailing /],"files":{path:content}}.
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
	Tool  string         `json:"tool"`
	Files []file         `json:"files"`
	Args  map[string]any `json:"args"`
}

func must(err error) {
	if err != nil {
		panic(err)
	}
}

func main() {
	var in input
	must(json.NewDecoder(os.Stdin).Decode(&in))
	root, err := os.MkdirTemp("", "write-empty-path-")
	must(err)
	defer os.RemoveAll(root)
	for _, f := range in.Files {
		must(os.WriteFile(filepath.Join(root, f.Name), []byte(f.Content), 0o644))
	}
	t := tools.Tools{Root: root, Enabled: []string{in.Tool}}
	res, err := t.RunClassified(context.Background(), in.Tool, in.Args)
	must(err)
	entries := []string{}
	files := map[string]string{}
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
		files[rel] = string(data)
		return nil
	}))
	sort.Strings(entries)
	out, err := json.Marshal(map[string]any{"text": res.Text, "kind": res.ErrorKind, "entries": entries, "files": files})
	must(err)
	fmt.Println(string(out))
}
