// Driver of the write-file-reports-bytes-and-created-or-replaced acceptance: it runs one
// write_file call in a temporary repository and prints what the model received and what the
// files hold afterwards.
// Input (stdin): {"files":{name:content},"protected":[path],"path":p,"content":s}.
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

type input struct {
	Files     map[string]string `json:"files"`
	Protected []string          `json:"protected"`
	Path      string            `json:"path"`
	Content   string            `json:"content"`
}

func must(err error) {
	if err != nil {
		panic(err)
	}
}

func main() {
	var in input
	must(json.NewDecoder(os.Stdin).Decode(&in))
	root, err := os.MkdirTemp("", "write-file-")
	must(err)
	defer os.RemoveAll(root)
	root, err = filepath.EvalSymlinks(root)
	must(err)
	for name, content := range in.Files {
		full := filepath.Join(root, name)
		must(os.MkdirAll(filepath.Dir(full), 0o755))
		must(os.WriteFile(full, []byte(content), 0o644))
	}
	t := tools.Tools{Root: root, Enabled: []string{"write_file"}, Protected: in.Protected}
	res, err := t.RunClassified(context.Background(), "write_file", map[string]any{"path": in.Path, "content": in.Content})
	must(err)
	after := map[string]string{}
	must(filepath.WalkDir(root, func(p string, d fs.DirEntry, err error) error {
		if err != nil || d.IsDir() {
			return err
		}
		b, err := os.ReadFile(p)
		must(err)
		rel, err := filepath.Rel(root, p)
		must(err)
		after[filepath.ToSlash(rel)] = string(b)
		return nil
	}))
	out, err := json.Marshal(map[string]any{"text": res.Text, "kind": res.ErrorKind, "files": after})
	must(err)
	fmt.Println(string(out))
}
