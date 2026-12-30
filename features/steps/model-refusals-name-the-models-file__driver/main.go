package main

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"

	"github.com/KogenAI/kogen-loop/provider"
	"github.com/KogenAI/kogen-loop/sys"
)

type output struct {
	Label  string   `json:"label"`
	Exit   int      `json:"exit"`
	Detail string   `json:"detail"`
	Lines  []string `json:"lines"`
	Render string   `json:"render"`
}

func emit(label string, err error) {
	if err == nil {
		fmt.Fprintf(os.Stderr, "%s: expected error, got nil\n", label)
		os.Exit(2)
	}
	se, ok := err.(*sys.Error)
	if !ok {
		fmt.Fprintf(os.Stderr, "%s: expected *sys.Error, got %T: %v\n", label, err, err)
		os.Exit(2)
	}
	out := output{
		Label:  label,
		Exit:   se.Exit,
		Detail: se.Detail,
		Lines:  se.Lines,
		Render: se.Render(),
	}
	if err := json.NewEncoder(os.Stdout).Encode(out); err != nil {
		fmt.Fprintf(os.Stderr, "encode: %v\n", err)
		os.Exit(2)
	}
}

func main() {
	if len(os.Args) != 3 {
		fmt.Fprintln(os.Stderr, "usage: driver <refusal|unknown-provider|missing-base-url> <arg>")
		os.Exit(2)
	}
	cmd, arg := os.Args[1], os.Args[2]
	home, err := os.MkdirTemp("", "kogen-refusal-driver-*")
	if err != nil {
		fmt.Fprintf(os.Stderr, "mkdirtemp: %v\n", err)
		os.Exit(2)
	}
	defer os.RemoveAll(home)
	s := sys.NewWith([]string{"HOME=" + home}, home)
	c := &provider.Client{}
	input := []any{map[string]any{"role": "user", "content": []any{map[string]any{"type": "input_text", "text": "x"}}}}

	switch cmd {
	case "refusal":
		srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			w.Header().Set("Content-Type", "application/json")
			w.WriteHeader(http.StatusBadRequest)
			_, _ = w.Write([]byte(`{"error":{"code":"model_not_found","type":"invalid_request_error","message":"model 'no-such-model' not found"}}`))
		}))
		defer srv.Close()
		var ctxMap map[string]any
		if arg != "none" {
			ctxMap = map[string]any{"role": arg}
		}
		req := provider.Request{
			Role:         provider.Role{Provider: "openai-compatible", Model: "no-such-model", Effort: "high", BaseURL: srv.URL + "/v1"},
			Instructions: "p",
			Input:        input,
			Context:      ctxMap,
		}
		_, err := c.Respond(context.Background(), s, req, nil)
		emit(arg, err)
	case "unknown-provider":
		role := provider.Role{Provider: "nobody", Model: "m", Effort: "high"}
		req := provider.Request{Role: role, Instructions: "p", Input: input}
		switch arg {
		case "CheckLogin":
			emit(arg, c.CheckLogin(context.Background(), s, role))
		case "RequireLogin":
			emit(arg, provider.RequireLogin(home, []provider.Role{role}))
		case "Render":
			_, err := c.Render(req)
			emit(arg, err)
		case "Respond":
			_, err := c.Respond(context.Background(), s, req, nil)
			emit(arg, err)
		default:
			fmt.Fprintf(os.Stderr, "unknown entry %q\n", arg)
			os.Exit(2)
		}
	case "missing-base-url":
		role := provider.Role{Provider: "openai-compatible", Model: "m", Effort: "high"}
		req := provider.Request{Role: role, Instructions: "p", Input: input}
		switch arg {
		case "CheckLogin":
			emit(arg, c.CheckLogin(context.Background(), s, role))
		case "Respond":
			_, err := c.Respond(context.Background(), s, req, nil)
			emit(arg, err)
		default:
			fmt.Fprintf(os.Stderr, "unknown entry %q\n", arg)
			os.Exit(2)
		}
	default:
		fmt.Fprintf(os.Stderr, "unknown command %q\n", cmd)
		os.Exit(2)
	}
}
