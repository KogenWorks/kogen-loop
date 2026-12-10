package main

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"strconv"
	"strings"
	"time"

	"github.com/KogenAI/kogen-loop/loop"
	"github.com/KogenAI/kogen-loop/provider"
	"github.com/KogenAI/kogen-loop/sys"
)

type transport struct{ hits int }

func (t *transport) RoundTrip(*http.Request) (*http.Response, error) {
	t.hits++
	return &http.Response{StatusCode: 200, Header: make(http.Header), Body: io.NopCloser(strings.NewReader(`{"choices":[{"message":{"role":"assistant","content":"answer"},"finish_reason":"stop"}]}`))}, nil
}

func main() {
	if len(os.Args) != 3 {
		fmt.Fprintln(os.Stderr, "expected kind and value")
		os.Exit(2)
	}
	kind, value := os.Args[1], os.Args[2]
	var limits provider.RequestBudgetLimits
	reserved := 0
	switch kind {
	case "deadline":
		var err error
		limits.Deadline, err = time.Parse(time.RFC3339, value)
		if err != nil {
			panic(err)
		}
	case "input":
		limits.MaxInputBytes, _ = strconv.Atoi(value)
	case "requests":
		limits.MaxRequests, _ = strconv.Atoi(value)
		reserved = limits.MaxRequests
	default:
		panic("unknown kind")
	}
	b, err := provider.NewRequestBudget(limits, reserved, nil)
	if err != nil {
		panic(err)
	}
	home, err := os.MkdirTemp("", "limit-refusal-home-")
	if err != nil {
		panic(err)
	}
	defer os.RemoveAll(home)
	t := &transport{}
	now := time.Date(2040, 1, 1, 0, 0, 0, 0, time.UTC)
	c := &provider.Client{HTTP: &http.Client{Transport: t}, Now: func() time.Time { return now }}
	s := sys.NewWith([]string{"HOME=" + home}, home)
	d := loop.Direct{Client: c, Session: s, Budget: b}
	_, _, err = d.Request(context.Background(), loop.Request{
		Role:         provider.Role{Provider: "openai-compatible", Model: "fixture", BaseURL: "http://127.0.0.1:12345"},
		Instructions: "policy", Input: []any{map[string]any{"role": "user", "content": "do it"}},
	})
	out := map[string]any{"hits": t.hits, "reserved": b.Snapshot().Reserved}
	if e, ok := sys.AsError(err); ok {
		out["class"], out["reason"], out["detail"], out["exit"] = e.Class, e.Reason, e.Detail, e.Exit
	} else if err != nil {
		out["other_error"] = err.Error()
	}
	if err := json.NewEncoder(os.Stdout).Encode(out); err != nil {
		panic(err)
	}
}
