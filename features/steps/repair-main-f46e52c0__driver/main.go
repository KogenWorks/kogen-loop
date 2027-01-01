package main

import (
	"fmt"
	"go/ast"
	"go/parser"
	"go/token"
	"os"
	"strconv"
	"time"
)

func main() {
	if len(os.Args) != 2 {
		fmt.Fprintln(os.Stderr, "usage: driver <mode>")
		os.Exit(2)
	}
	var err error
	switch os.Args[1] {
	case "shell-lifecycle":
		err = checkShellLifecycle("conformance/shell_lifecycle_test.go")
	case "shell-empty-handle":
		err = checkShellEmptyHandle("conformance/shell_empty_handle_test.go")
	case "provider-stream":
		err = checkProviderStream("conformance/provider_stream_test.go")
	case "contract-provider":
		err = checkContractProvider("contract/provider_test.go")
	case "contract-sys":
		err = checkContractSys("contract/sys_test.go")
	default:
		err = fmt.Errorf("unknown mode %q", os.Args[1])
	}
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}

func parseFile(path string) (*token.FileSet, *ast.File, map[string]time.Duration, error) {
	fset := token.NewFileSet()
	f, err := parser.ParseFile(fset, path, nil, 0)
	if err != nil {
		return nil, nil, nil, err
	}
	consts := map[string]time.Duration{}
	for _, decl := range f.Decls {
		gd, ok := decl.(*ast.GenDecl)
		if !ok || gd.Tok != token.CONST {
			continue
		}
		for _, spec := range gd.Specs {
			vs, ok := spec.(*ast.ValueSpec)
			if !ok {
				continue
			}
			for i, name := range vs.Names {
				if i < len(vs.Values) {
					if d, ok := evalDuration(vs.Values[i], consts); ok {
						consts[name.Name] = d
					}
				}
			}
		}
	}
	return fset, f, consts, nil
}

func evalDuration(expr ast.Expr, consts map[string]time.Duration) (time.Duration, bool) {
	switch e := expr.(type) {
	case *ast.Ident:
		d, ok := consts[e.Name]
		return d, ok
	case *ast.SelectorExpr:
		id, ok := e.X.(*ast.Ident)
		if !ok || id.Name != "time" {
			return 0, false
		}
		switch e.Sel.Name {
		case "Minute":
			return time.Minute, true
		case "Second":
			return time.Second, true
		case "Millisecond":
			return time.Millisecond, true
		}
	case *ast.BasicLit:
		if e.Kind == token.INT {
			v, err := strconv.ParseInt(e.Value, 10, 64)
			if err == nil {
				return time.Duration(v), true
			}
		}
	case *ast.BinaryExpr:
		if e.Op == token.MUL {
			if l, ok := evalDuration(e.X, consts); ok {
				if r, ok := evalDuration(e.Y, consts); ok {
					return l * r, true
				}
			}
		}
		if e.Op == token.ADD {
			if l, ok := evalDuration(e.X, consts); ok {
				if r, ok := evalDuration(e.Y, consts); ok {
					return l + r, true
				}
			}
		}
	}
	return 0, false
}

func findFunc(f *ast.File, name string) *ast.FuncDecl {
	for _, decl := range f.Decls {
		fd, ok := decl.(*ast.FuncDecl)
		if ok && fd.Name.Name == name {
			return fd
		}
	}
	return nil
}

func isSelectorCall(call *ast.CallExpr, pkg, sel string) bool {
	s, ok := call.Fun.(*ast.SelectorExpr)
	if !ok || s.Sel.Name != sel {
		return false
	}
	if pkg == "" {
		return true
	}
	id, ok := s.X.(*ast.Ident)
	return ok && id.Name == pkg
}

func isIdentCall(call *ast.CallExpr, name string) bool {
	id, ok := call.Fun.(*ast.Ident)
	return ok && id.Name == name
}

func isTimeNowAdd(call *ast.CallExpr) bool {
	s, ok := call.Fun.(*ast.SelectorExpr)
	if !ok || s.Sel.Name != "Add" || len(call.Args) != 1 {
		return false
	}
	inner, ok := s.X.(*ast.CallExpr)
	return ok && isSelectorCall(inner, "time", "Now")
}

func checkShellLifecycle(path string) error {
	fset, f, consts, err := parseFile(path)
	if err != nil {
		return err
	}
	for _, name := range []string{
		"TestShellLifecycleSuccessCleanup",
		"TestShellLifecycleImplicitSessionCleanup",
		"TestShellLifecycleFailureCleanup",
		"TestShellLifecycleKilledHostDescendants",
	} {
		fn := findFunc(f, name)
		if fn == nil {
			return fmt.Errorf("missing %s in %s", name, path)
		}
		found := 0
		var bad error
		ast.Inspect(fn.Body, func(n ast.Node) bool {
			call, ok := n.(*ast.CallExpr)
			if !ok || !isSelectorCall(call, "", "waitGone") || len(call.Args) != 2 {
				return true
			}
			found++
			d, ok := evalDuration(call.Args[1], consts)
			if !ok || d <= 10*time.Second {
				bad = fmt.Errorf("%s (%s): waitGone duration got %v, want > 10s", name, fset.Position(call.Pos()), d)
				return false
			}
			return true
		})
		if bad != nil {
			return bad
		}
		if found == 0 {
			return fmt.Errorf("%s: no waitGone calls found", name)
		}
	}

	sr := findFunc(f, "startupRound")
	if sr == nil {
		return fmt.Errorf("missing startupRound in %s", path)
	}
	var srErr error
	afterCount := 0
	noLiveCount := 0
	ast.Inspect(sr.Body, func(n ast.Node) bool {
		call, ok := n.(*ast.CallExpr)
		if !ok {
			return true
		}
		if isSelectorCall(call, "time", "After") && len(call.Args) == 1 {
			afterCount++
			d, ok := evalDuration(call.Args[0], consts)
			if !ok || d <= 10*time.Second {
				srErr = fmt.Errorf("startupRound (%s): time.After duration got %v, want > 10s", fset.Position(call.Pos()), d)
				return false
			}
		}
		if isIdentCall(call, "noLiveMembers") && len(call.Args) == 3 {
			noLiveCount++
			d, ok := evalDuration(call.Args[2], consts)
			if !ok || d <= 10*time.Second {
				srErr = fmt.Errorf("startupRound (%s): noLiveMembers duration got %v, want > 10s", fset.Position(call.Pos()), d)
				return false
			}
		}
		return true
	})
	if srErr != nil {
		return srErr
	}
	if afterCount == 0 || noLiveCount == 0 {
		return fmt.Errorf("startupRound: found %d time.After and %d noLiveMembers calls", afterCount, noLiveCount)
	}

	ds := findFunc(f, "TestShellLifecycleDeadlineStartup")
	if ds == nil {
		return fmt.Errorf("missing TestShellLifecycleDeadlineStartup in %s", path)
	}
	keptTimeout := false
	ast.Inspect(ds.Body, func(n ast.Node) bool {
		call, ok := n.(*ast.CallExpr)
		if ok && isSelectorCall(call, "context", "WithTimeout") && len(call.Args) == 2 {
			if d, ok := evalDuration(call.Args[1], consts); ok && d == 800*time.Millisecond {
				keptTimeout = true
			}
		}
		return true
	})
	if !keptTimeout {
		return fmt.Errorf("TestShellLifecycleDeadlineStartup: missing 800ms input timeout")
	}

	kh := findFunc(f, "TestShellLifecycleKilledHostDescendants")
	keptEscalation := false
	ast.Inspect(kh.Body, func(n ast.Node) bool {
		be, ok := n.(*ast.BinaryExpr)
		if ok && be.Op == token.LSS {
			if d, ok := evalDuration(be.Y, consts); ok && d == 3*time.Second {
				keptEscalation = true
			}
		}
		return true
	})
	if !keptEscalation {
		return fmt.Errorf("TestShellLifecycleKilledHostDescendants: missing 3s SIGKILL escalation check")
	}
	return nil
}

func checkShellEmptyHandle(path string) error {
	fset, f, consts, err := parseFile(path)
	if err != nil {
		return err
	}
	fn := findFunc(f, "TestShellLifecycleHandleRetrieval")
	if fn == nil {
		return fmt.Errorf("missing TestShellLifecycleHandleRetrieval in %s", path)
	}
	found := 0
	var bad error
	ast.Inspect(fn.Body, func(n ast.Node) bool {
		call, ok := n.(*ast.CallExpr)
		if !ok || !isTimeNowAdd(call) {
			return true
		}
		found++
		d, ok := evalDuration(call.Args[0], consts)
		if !ok || d <= 10*time.Second {
			bad = fmt.Errorf("TestShellLifecycleHandleRetrieval (%s): time.Now().Add duration got %v, want > 10s", fset.Position(call.Pos()), d)
			return false
		}
		return true
	})
	if bad != nil {
		return bad
	}
	if found == 0 {
		return fmt.Errorf("TestShellLifecycleHandleRetrieval: no time.Now().Add calls found")
	}
	return nil
}

func checkProviderStream(path string) error {
	fset, f, consts, err := parseFile(path)
	if err != nil {
		return err
	}
	for _, name := range []string{"TestProviderStreamConformance", "runStreamAnthropic"} {
		fn := findFunc(f, name)
		if fn == nil {
			return fmt.Errorf("missing %s in %s", name, path)
		}
		minLimit := 10 * time.Second
		if name == "runStreamAnthropic" {
			minLimit = 15 * time.Second
		}
		var bad error
		ast.Inspect(fn.Body, func(n ast.Node) bool {
			call, ok := n.(*ast.CallExpr)
			if !ok || !isSelectorCall(call, "context", "WithTimeout") || len(call.Args) != 2 {
				return true
			}
			d, ok := evalDuration(call.Args[1], consts)
			if !ok || d <= minLimit {
				bad = fmt.Errorf("%s (%s): context.WithTimeout duration got %v, want > %v", name, fset.Position(call.Pos()), d, minLimit)
				return false
			}
			return true
		})
		if bad != nil {
			return bad
		}
	}
	return nil
}

func checkContractProvider(path string) error {
	fset, f, consts, err := parseFile(path)
	if err != nil {
		return err
	}
	fn := findFunc(f, "TestProviderRespondWaitText")
	if fn == nil {
		return fmt.Errorf("missing TestProviderRespondWaitText in %s", path)
	}
	var bad error
	ast.Inspect(fn.Body, func(n ast.Node) bool {
		be, ok := n.(*ast.BinaryExpr)
		if !ok || be.Op != token.GTR {
			return true
		}
		call, ok := be.X.(*ast.CallExpr)
		if !ok || !isSelectorCall(call, "time", "Since") {
			return true
		}
		d, ok := evalDuration(be.Y, consts)
		if !ok || d <= 20*time.Second {
			bad = fmt.Errorf("TestProviderRespondWaitText (%s): time.Since guard got %v, want > 20s", fset.Position(be.Pos()), d)
			return false
		}
		return true
	})
	return bad
}

func checkContractSys(path string) error {
	fset, f, consts, err := parseFile(path)
	if err != nil {
		return err
	}
	ws := findFunc(f, "TestSessionWatchSignalsTurnsASignalIntoAnInterrupt")
	if ws == nil {
		return fmt.Errorf("missing TestSessionWatchSignalsTurnsASignalIntoAnInterrupt in %s", path)
	}
	wsFound := 0
	var wsErr error
	ast.Inspect(ws.Body, func(n ast.Node) bool {
		call, ok := n.(*ast.CallExpr)
		if !ok || !isSelectorCall(call, "time", "After") || len(call.Args) != 1 {
			return true
		}
		wsFound++
		d, ok := evalDuration(call.Args[0], consts)
		if !ok || d <= 10*time.Second {
			wsErr = fmt.Errorf("TestSessionWatchSignalsTurnsASignalIntoAnInterrupt (%s): time.After duration got %v, want > 10s", fset.Position(call.Pos()), d)
			return false
		}
		return true
	})
	if wsErr != nil {
		return wsErr
	}
	if wsFound == 0 {
		return fmt.Errorf("TestSessionWatchSignalsTurnsASignalIntoAnInterrupt: no time.After calls found")
	}

	z := findFunc(f, "TestWaitGoneCountsAnUnreapedZombieAsGone")
	if z == nil {
		return fmt.Errorf("missing TestWaitGoneCountsAnUnreapedZombieAsGone in %s", path)
	}
	zFound := 0
	var zErr error
	ast.Inspect(z.Body, func(n ast.Node) bool {
		call, ok := n.(*ast.CallExpr)
		if !ok || !isTimeNowAdd(call) {
			return true
		}
		zFound++
		d, ok := evalDuration(call.Args[0], consts)
		if !ok || d <= 5*time.Second {
			zErr = fmt.Errorf("TestWaitGoneCountsAnUnreapedZombieAsGone (%s): time.Now().Add duration got %v, want > 5s", fset.Position(call.Pos()), d)
			return false
		}
		return true
	})
	if zErr != nil {
		return zErr
	}
	if zFound == 0 {
		return fmt.Errorf("TestWaitGoneCountsAnUnreapedZombieAsGone: no time.Now().Add calls found")
	}
	return nil
}
