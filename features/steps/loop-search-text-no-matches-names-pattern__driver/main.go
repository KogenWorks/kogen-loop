// Driver of the loop-search-text-no-matches-names-pattern acceptance: it seeds a temporary
// Git repository, runs one search_text call and prints what the model received.
// Input (stdin): {"files":{name:content},"pattern":p,"path":q} where an absent "path"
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
	Files   map[string]string `json:"files"`
	Pattern string            `json:"pattern"`
	Path    *string           `json:"path"`
}

func must(err error) {
	if err != nil {
		panic(err)
	}
}

func main() {
	var in input
	must(json.NewDecoder(os.Stdin).Decode(&in))
	root, err := os.MkdirTemp("", "search-text-")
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
	for name, content := range in.Files {
		full := filepath.Join(root, name)
		must(os.MkdirAll(filepath.Dir(full), 0o755))
		must(os.WriteFile(full, []byte(content), 0o644))
	}
	args := map[string]any{"pattern": in.Pattern}
	if in.Path != nil {
		args["path"] = *in.Path
	}
	t := tools.Tools{Root: root, Enabled: []string{"search_text"}}
	res, err := t.RunClassified(context.Background(), "search_text", args)
	must(err)
	out, err := json.Marshal(map[string]any{"text": res.Text, "kind": res.ErrorKind})
	must(err)
	fmt.Println(string(out))
}
