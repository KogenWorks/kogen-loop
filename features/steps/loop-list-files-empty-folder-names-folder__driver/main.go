// Driver of the loop-list-files-empty-folder-names-folder acceptance: it seeds a temporary
// Git repository, runs one list_files call and prints what the model received.
// Input (stdin): {"dirs":[name],"files":{name:content},"path":p} where an absent "path"
// means the call carries no path argument.
package main

import (
	"context"
	"encoding/json"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strings"

	"github.com/KogenAI/kogen-loop/tools"
)

type input struct {
	Dirs  []string          `json:"dirs"`
	Files map[string]string `json:"files"`
	Path  *string           `json:"path"`
}

func must(err error) {
	if err != nil {
		panic(err)
	}
}

func main() {
	var in input
	must(json.NewDecoder(os.Stdin).Decode(&in))
	root, err := os.MkdirTemp("", "list-files-")
	must(err)
	defer os.RemoveAll(root)
	root, err = filepath.EvalSymlinks(root)
	must(err)
	var env []string
	for _, kv := range os.Environ() {
		if !strings.HasPrefix(kv, "GIT_") {
			env = append(env, kv)
		}
	}
	env = append(env, "GIT_CONFIG_GLOBAL=/dev/null", "GIT_CONFIG_NOSYSTEM=1")
	cmd := exec.Command("git", "init", "-q")
	cmd.Dir = root
	cmd.Env = env
	if out, err := cmd.CombinedOutput(); err != nil {
		panic(string(out))
	}
	for _, d := range in.Dirs {
		must(os.MkdirAll(filepath.Join(root, d), 0o755))
	}
	for name, content := range in.Files {
		full := filepath.Join(root, name)
		must(os.MkdirAll(filepath.Dir(full), 0o755))
		must(os.WriteFile(full, []byte(content), 0o644))
	}
	args := map[string]any{}
	if in.Path != nil {
		args["path"] = *in.Path
	}
	t := tools.Tools{Root: root, Enabled: []string{"list_files"}}
	res, err := t.RunClassified(context.Background(), "list_files", args)
	must(err)
	out, err := json.Marshal(map[string]any{"text": res.Text, "kind": res.ErrorKind})
	must(err)
	fmt.Println(string(out))
}
