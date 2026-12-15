// Exercise the public Session with real read_file calls and a local compatible provider.
package main

import (
	"context"
	"crypto/sha256"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"time"

	"github.com/KogenAI/kogen-loop/api"
	"github.com/KogenAI/kogen-loop/loop"
	"github.com/KogenAI/kogen-loop/provider"
	"github.com/KogenAI/kogen-loop/sys"
	"github.com/KogenAI/kogen-loop/tools"
)

type object = map[string]any

type fixture struct {
	Path      string `json:"path"`
	Lines     int    `json:"lines"`
	Width     int    `json:"width"`
	LastWidth int    `json:"last_width"`
}

type call struct {
	ID   string `json:"id"`
	Args object `json:"args"`
}

type input struct {
	File  fixture `json:"file"`
	Calls []call  `json:"calls"`
}

func must(err error) {
	if err != nil {
		panic(err)
	}
}

func main() {
	var in input
	decoder := json.NewDecoder(os.Stdin)
	decoder.UseNumber()
	must(decoder.Decode(&in))
	for _, c := range in.Calls {
		for k, v := range c.Args {
			if n, ok := v.(json.Number); ok {
				value, err := n.Int64()
				must(err)
				c.Args[k] = value
			}
		}
	}
	root, err := os.MkdirTemp("", "eof-cut-session-")
	must(err)
	defer os.RemoveAll(root)
	home, err := os.MkdirTemp("", "eof-cut-home-")
	must(err)
	defer os.RemoveAll(home)
	var text strings.Builder
	for i := 1; i <= in.File.Lines; i++ {
		width := in.File.Width
		if i == in.File.Lines && in.File.LastWidth != 0 {
			width = in.File.LastWidth
		}
		text.WriteString(strings.Repeat("x", width) + "\n")
	}
	must(os.WriteFile(filepath.Join(root, in.File.Path), []byte(text.String()), 0o600))

	// Reference only the unchanged tool delivery policy, not session metadata logic.
	t := &tools.Tools{Root: root, Enabled: []string{tools.ReadFileTool}}
	reference := object{}
	for _, c := range in.Calls {
		out, err := t.RunClassified(context.Background(), tools.ReadFileTool, c.Args)
		must(err)
		reference[c.ID] = tools.Cut(out.Text)
	}
	outputs := object{}
	requests := 0
	var serverError string
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != "POST" || r.URL.Path != "/v1/chat/completions" {
			serverError = "unexpected provider route: " + r.Method + " " + r.URL.Path
			http.Error(w, serverError, 400)
			return
		}
		var body struct {
			Messages []struct {
				Role    string `json:"role"`
				ID      string `json:"tool_call_id"`
				Content string `json:"content"`
			} `json:"messages"`
		}
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			serverError = err.Error()
			http.Error(w, serverError, 400)
			return
		}
		for _, m := range body.Messages {
			if m.Role == "tool" {
				outputs[m.ID] = m.Content
			}
		}
		requests++
		if requests > len(in.Calls)+1 {
			serverError = "script exhausted"
			http.Error(w, serverError, 400)
			return
		}
		id, name, args := "end", "finish", object{"summary": "done"}
		if requests <= len(in.Calls) {
			c := in.Calls[requests-1]
			id, name, args = c.ID, tools.ReadFileTool, c.Args
		}
		argBytes, err := json.Marshal(args)
		must(err)
		w.Header().Set("Content-Type", "application/json")
		must(json.NewEncoder(w).Encode(object{"choices": []any{object{
			"message": object{"role": "assistant", "content": nil, "tool_calls": []any{object{
				"id": id, "type": "function", "function": object{"name": name, "arguments": string(argBytes)},
			}}}, "finish_reason": "tool_calls",
		}}}))
	}))
	defer srv.Close()
	var events []object
	s, err := loop.NewSession(loop.SessionConfig{
		Root: root, Role: provider.Role{Provider: "openai-compatible", Model: "local", BaseURL: srv.URL + "/v1"},
		Enabled: []string{tools.ReadFileTool},
		Session: sys.NewWith([]string{"HOME=" + home, "PATH=" + os.Getenv("PATH")}, root),
		Emit: func(e api.Event) {
			if e.Type == api.EventToolResult {
				fields := object{}
				for _, key := range []string{"call_id", "cut", "omitted_lines", "recovers"} {
					if v, ok := e.Fields[key]; ok {
						fields[key] = v
					}
				}
				events = append(events, fields)
			}
		},
	})
	must(err)
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	result, err := s.Round(ctx, "read the fixture", func(context.Context) ([]string, error) {
		if requests <= len(in.Calls) {
			return []string{fmt.Sprintf("deliver %d more reads", len(in.Calls)+1-requests)}, nil
		}
		return nil, nil
	})
	must(err)
	if serverError != "" {
		panic(serverError)
	}
	observed := object{}
	for id, v := range outputs {
		text := v.(string)
		last := text[strings.LastIndexByte(text, '\n')+1:]
		observed[id] = object{
			"sha256":           fmt.Sprintf("%x", sha256.Sum256([]byte(text))),
			"reference_sha256": fmt.Sprintf("%x", sha256.Sum256([]byte(reference[id].(string)))),
			"last_line":        last,
		}
	}
	must(json.NewEncoder(os.Stdout).Encode(object{
		"events": events, "outputs": observed,
		"ending": result.Ending, "requests": requests,
		"terminal": fmt.Sprint(result.Terminal.Name),
	}))
}
