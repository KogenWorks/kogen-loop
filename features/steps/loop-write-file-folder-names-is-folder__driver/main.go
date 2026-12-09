// Driver of the loop-write-file-folder-names-is-folder acceptance: it seeds a temporary
// workspace, runs one write_file call and prints what the model received and what the
// workspace held before and after the call.
// Input (stdin): {"dirs":[name],"files":{name:{"content":s,"readonly":bool}},"links":{name:target},"path":p,"content":s}.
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
	Content  string `json:"content"`
	Readonly bool   `json:"readonly"`
}

type input struct {
	Dirs    []string          `json:"dirs"`
	Files   map[string]file   `json:"files"`
	Links   map[string]string `json:"links"`
	Path    string            `json:"path"`
	Content string            `json:"content"`
}

func must(err error) {
	if err != nil {
		panic(err)
	}
}

// snapshot describes every entry below root: "dir", "file:<content>" or "link:<target>".
func snapshot(root string) map[string]string {
	out := map[string]string{}
	must(filepath.WalkDir(root, func(p string, d fs.DirEntry, err error) error {
		if err != nil || p == root {
			return err
		}
		rel, err := filepath.Rel(root, p)
		must(err)
		rel = filepath.ToSlash(rel)
		switch {
		case d.Type()&fs.ModeSymlink != 0:
			target, err := os.Readlink(p)
			must(err)
			out[rel] = "link:" + target
		case d.IsDir():
			out[rel] = "dir"
		default:
			b, err := os.ReadFile(p)
			must(err)
			out[rel] = "file:" + string(b)
		}
		return nil
	}))
	return out
}

func main() {
	var in input
	must(json.NewDecoder(os.Stdin).Decode(&in))
	root, err := os.MkdirTemp("", "write-folder-")
	must(err)
	defer os.RemoveAll(root)
	root, err = filepath.EvalSymlinks(root)
	must(err)
	for _, d := range in.Dirs {
		must(os.MkdirAll(filepath.Join(root, d), 0o755))
	}
	for name, f := range in.Files {
		full := filepath.Join(root, name)
		must(os.MkdirAll(filepath.Dir(full), 0o755))
		must(os.WriteFile(full, []byte(f.Content), 0o644))
		if f.Readonly {
			must(os.Chmod(full, 0o444))
		}
	}
	for name, target := range in.Links {
		must(os.Symlink(target, filepath.Join(root, name)))
	}
	before := snapshot(root)
	t := tools.Tools{Root: root, Enabled: []string{"write_file"}}
	res, err := t.RunClassified(context.Background(), "write_file", map[string]any{"path": in.Path, "content": in.Content})
	must(err)
	out, err := json.Marshal(map[string]any{"text": res.Text, "kind": res.ErrorKind, "before": before, "after": snapshot(root)})
	must(err)
	fmt.Println(string(out))
}
