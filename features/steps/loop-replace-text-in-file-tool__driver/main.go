// Driver of the loop-replace-text-in-file-tool acceptance: it runs one replace_text call
// in a temporary repository and prints what the model received and what the files hold.
// Input (stdin): {"files":{name:content},"protected":[name],"path":p,"old":s,"new":s}.
package main

import (
	"context"
	"encoding/json"
	"fmt"
	"io/fs"
	"os"
	"path/filepath"
	"strings"

	"github.com/KogenAI/kogen-loop/tools"
)

type input struct {
	Files     map[string]string `json:"files"`
	Protected []string          `json:"protected"`
	Path      string            `json:"path"`
	Old       string            `json:"old"`
	New       string            `json:"new"`
}

func must(err error) {
	if err != nil {
		panic(err)
	}
}

// argName is the one parameter of the replace_text definition whose name holds word, so the
// driver follows the definition instead of assuming a spelling.
func argName(def map[string]any, word string) string {
	props, _ := def["parameters"].(map[string]any)["properties"].(map[string]any)
	found := ""
	for name := range props {
		if strings.Contains(strings.ToLower(name), word) {
			if found != "" {
				panic("replace_text definition has several parameters naming " + word)
			}
			found = name
		}
	}
	if found == "" {
		panic("replace_text definition has no parameter naming " + word)
	}
	return found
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
	args := map[string]any{"path": in.Path}
	// Today's code has no definition: the call is then an unknown tool whatever it carries.
	if def, ok := tools.Definition("replace_text"); ok {
		args[argName(def, "old")] = in.Old
		args[argName(def, "new")] = in.New
	}
	t := tools.Tools{Root: root, Enabled: []string{"replace_text"}, Protected: in.Protected}
	res, err := t.RunClassified(context.Background(), "replace_text", args)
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
