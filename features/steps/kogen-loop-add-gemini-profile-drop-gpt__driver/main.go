package main

import (
	"encoding/json"
	"fmt"
	"os"

	"github.com/KogenAI/kogen-loop/provider"
)

func main() {
	enc := json.NewEncoder(os.Stdout)
	if err := enc.Encode(provider.Profiles()); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}
