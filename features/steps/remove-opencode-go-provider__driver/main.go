// Command driver exercises provider and loop entry points for remove-opencode-go-provider acceptance.
package main

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"sync/atomic"

	"github.com/KogenAI/kogen-loop/loop"
	"github.com/KogenAI/kogen-loop/provider"
	"github.com/KogenAI/kogen-loop/sys"
)

func errMap(err error) any {
	if err == nil {
		return nil
	}
	if se, ok := sys.AsError(err); ok {
		return map[string]any{
			"exit":   se.Exit,
			"class":  se.Class,
			"reason": se.Reason,
			"detail": se.Detail,
		}
	}
	return map[string]any{"raw": err.Error()}
}

func main() {
	var in struct {
		Mode     string `json:"mode"`
		Home     string `json:"home"`
		Root     string `json:"root"`
		Provider string `json:"provider"`
	}
	if err := json.NewDecoder(os.Stdin).Decode(&in); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(3)
	}

	var out map[string]any
	switch in.Mode {
	case "inspect":
		_, found := provider.Lookup(in.Provider)
		c := provider.NewClient("dev")
		c.Input = &provider.Input{Reader: strings.NewReader("SYNTHETIC-key\n")}
		s := sys.NewWith([]string{"HOME=" + in.Home, "PATH=" + os.Getenv("PATH")}, in.Home)
		loginErr := c.Login(context.Background(), s, in.Provider, nil)
		out = map[string]any{
			"catalog": provider.Names(),
			"lookup":  found,
			"status":  provider.Status(in.Home),
			"login":   errMap(loginErr),
		}
	case "select":
		var hits atomic.Int64
		srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
			hits.Add(1)
			w.Header().Set("Content-Type", "application/json")
			w.WriteHeader(http.StatusOK)
			_, _ = w.Write([]byte(`{"id":"chatcmpl-1","model":"m","choices":[{"message":{"role":"assistant","content":"ok"},"finish_reason":"stop"}]}`))
		}))
		defer srv.Close()

		c := provider.NewClient("dev")
		s := sys.NewWith([]string{
			"HOME=" + in.Home,
			"PATH=" + os.Getenv("PATH"),
			"KOGEN_PROVIDER_URL=" + srv.URL,
		}, in.Home)
		role := provider.Role{Provider: in.Provider, Model: "kimi-k3", Effort: "high"}
		req := provider.Request{
			Role:         role,
			Instructions: "policy",
			Input: []any{map[string]any{
				"role":    "user",
				"content": []any{map[string]any{"type": "input_text", "text": "hi"}},
			}},
		}
		_, renderErr := c.Render(req)
		_, respondErr := c.Respond(context.Background(), s, req, nil)
		checkErr := c.CheckLogin(context.Background(), s, role)
		requireErr := provider.RequireLogin(in.Home, []provider.Role{role})
		out = map[string]any{
			"render":        errMap(renderErr),
			"respond":       errMap(respondErr),
			"check_login":   errMap(checkErr),
			"require_login": errMap(requireErr),
			"http_requests": hits.Load(),
		}
	case "session":
		_, err := loop.NewSession(loop.SessionConfig{
			Root: in.Root,
			Role: provider.Role{Provider: in.Provider, Model: "m", Effort: "medium"},
		})
		out = map[string]any{"error": errMap(err)}
	default:
		fmt.Fprintln(os.Stderr, "unknown mode:", in.Mode)
		os.Exit(3)
	}
	_ = json.NewEncoder(os.Stdout).Encode(out)
}
