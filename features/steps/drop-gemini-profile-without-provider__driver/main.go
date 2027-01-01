package main

import (
	"encoding/json"
	"fmt"
	"os"

	"github.com/KogenAI/kogen-loop/provider"
)

func main() {
	listing := map[string]any{"catalog": provider.Profiles(), "text": provider.OfficialText()}
	if err := json.NewEncoder(os.Stdout).Encode(listing); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}
