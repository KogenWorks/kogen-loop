// Driver of the loop-replace-text-refuses-binary-file acceptance: it runs one replace_text
// call in a temporary workspace and prints what the model received and what the workspace
// files hold afterwards.
// Input (stdin): {"files":[{"name":n,"hex":h}],"path":p,"old_text":o,"new_text":n}; each file
// holds the bytes spelled by the hexadecimal string h.
// Output (stdout): {"text":t,"kind":k,"files":{name:{"unchanged":bool,"hex":h}}}.
package main

import (
	"bytes"
	"context"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"

	"github.com/KogenAI/kogen-loop/tools"
)

type file struct {
	Name string `json:"name"`
	Hex  string `json:"hex"`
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
		content, err := hex.DecodeString(f.Hex)
		must(err)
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
		files[name] = map[string]any{"unchanged": bytes.Equal(now, was), "hex": hex.EncodeToString(now)}
	}
	out, err := json.Marshal(map[string]any{"text": res.Text, "kind": res.ErrorKind, "files": files})
	must(err)
	fmt.Println(string(out))
}
