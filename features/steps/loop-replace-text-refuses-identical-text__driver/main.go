// Driver of the loop-replace-text-refuses-identical-text acceptance: it runs one replace_text
// call in a temporary repository and prints what the model received and what the files hold.
// Input (stdin): {"files":{name:content},"mtimes":{name:RFC3339},"path":p,"old":s,"new":s}.
package main

import (
	"context"
	"encoding/json"
	"fmt"
	"io/fs"
	"os"
	"path/filepath"
	"time"

	"github.com/KogenAI/kogen-loop/tools"
)

type input struct {
	Files  map[string]string `json:"files"`
	Mtimes map[string]string `json:"mtimes"`
	Path   string            `json:"path"`
	Old    string            `json:"old"`
	New    string            `json:"new"`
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
	for name, content := range in.Files {
		full := filepath.Join(root, name)
		must(os.MkdirAll(filepath.Dir(full), 0o755))
		must(os.WriteFile(full, []byte(content), 0o644))
	}
	for name, stamp := range in.Mtimes {
		at, err := time.Parse(time.RFC3339, stamp)
		must(err)
		must(os.Chtimes(filepath.Join(root, name), at, at))
	}
	args := map[string]any{"path": in.Path, "old_text": in.Old, "new_text": in.New}
	t := tools.Tools{Root: root, Enabled: []string{"replace_text"}}
	res, err := t.RunClassified(context.Background(), "replace_text", args)
	must(err)
	after := map[string]string{}
	mtimes := map[string]string{}
	must(filepath.WalkDir(root, func(p string, d fs.DirEntry, err error) error {
		if err != nil || d.IsDir() {
			return err
		}
		b, err := os.ReadFile(p)
		must(err)
		st, err := d.Info()
		must(err)
		rel, err := filepath.Rel(root, p)
		must(err)
		after[filepath.ToSlash(rel)] = string(b)
		mtimes[filepath.ToSlash(rel)] = st.ModTime().UTC().Format(time.RFC3339Nano)
		return nil
	}))
	out, err := json.Marshal(map[string]any{"text": res.Text, "kind": res.ErrorKind, "class": res.MalformedClass, "files": after, "mtimes": mtimes})
	must(err)
	fmt.Println(string(out))
}
