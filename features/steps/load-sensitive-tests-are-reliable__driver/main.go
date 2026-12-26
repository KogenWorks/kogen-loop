package main

import (
	"fmt"
	"go/ast"
	"go/parser"
	"go/token"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"time"
)

func main() {
	scope := "all"
	if len(os.Args) > 1 {
		scope = os.Args[1]
	}
	var problems []string
	switch scope {
	case "conformance":
		problems = append(problems, checkHarness("conformance/harness_test.go")...)
		problems = append(problems, checkRequestBudget("conformance/request_budget_test.go")...)
	case "all":
		problems = append(problems, checkSys("sys/terminate_latency_test.go")...)
		problems = append(problems, checkTools("tools/shell_after_test.go")...)
		problems = append(problems, checkContract("contract/sys_test.go")...)
		problems = append(problems, checkHarness("conformance/harness_test.go")...)
		problems = append(problems, checkRequestBudget("conformance/request_budget_test.go")...)
	default:
		fmt.Fprintf(os.Stderr, "unknown scope %q\n", scope)
		os.Exit(2)
	}
	if len(problems) > 0 {
		for _, p := range problems {
			fmt.Println(p)
		}
		os.Exit(1)
	}
	fmt.Printf("ok: hang guards in %s are >= 60s and name their cause\n", scope)
}

func parseGo(path string) (*token.FileSet, *ast.File, error) {
	fset := token.NewFileSet()
	f, err := parser.ParseFile(fset, path, nil, 0)
	return fset, f, err
}

func collectDurations(file *ast.File) map[string]time.Duration {
	durs := map[string]time.Duration{}
	for pass := 0; pass < 4; pass++ {
		for _, decl := range file.Decls {
			gd, ok := decl.(*ast.GenDecl)
			if !ok || (gd.Tok != token.CONST && gd.Tok != token.VAR) {
				continue
			}
			for _, spec := range gd.Specs {
				vs, ok := spec.(*ast.ValueSpec)
				if !ok {
					continue
				}
				for i, name := range vs.Names {
					if i < len(vs.Values) {
						if d, ok := evalDuration(vs.Values[i], durs); ok {
							durs[name.Name] = d
						}
					}
				}
			}
		}
	}
	return durs
}

func evalDuration(expr ast.Expr, env map[string]time.Duration) (time.Duration, bool) {
	switch e := expr.(type) {
	case *ast.ParenExpr:
		return evalDuration(e.X, env)
	case *ast.Ident:
		d, ok := env[e.Name]
		return d, ok
	case *ast.SelectorExpr:
		if pkg, ok := e.X.(*ast.Ident); ok && pkg.Name == "time" {
			switch e.Sel.Name {
			case "Nanosecond":
				return time.Nanosecond, true
			case "Microsecond":
				return time.Microsecond, true
			case "Millisecond":
				return time.Millisecond, true
			case "Second":
				return time.Second, true
			case "Minute":
				return time.Minute, true
			case "Hour":
				return time.Hour, true
			}
		}
	case *ast.BinaryExpr:
		if e.Op == token.MUL {
			if n, ok := evalInt(e.X); ok {
				if d, ok := evalDuration(e.Y, env); ok {
					return time.Duration(n) * d, true
				}
			}
			if n, ok := evalInt(e.Y); ok {
				if d, ok := evalDuration(e.X, env); ok {
					return time.Duration(n) * d, true
				}
			}
		}
	}
	return 0, false
}

func evalInt(expr ast.Expr) (int64, bool) {
	switch e := expr.(type) {
	case *ast.BasicLit:
		if e.Kind == token.INT {
			v, err := strconv.ParseInt(e.Value, 0, 64)
			return v, err == nil
		}
	case *ast.ParenExpr:
		return evalInt(e.X)
	}
	return 0, false
}

func findFunc(file *ast.File, recv, name string) *ast.FuncDecl {
	for _, decl := range file.Decls {
		fd, ok := decl.(*ast.FuncDecl)
		if !ok || fd.Name.Name != name {
			continue
		}
		if recv == "" && fd.Recv == nil {
			return fd
		}
		if recv != "" && fd.Recv != nil && len(fd.Recv.List) > 0 {
			t := fd.Recv.List[0].Type
			if star, ok := t.(*ast.StarExpr); ok {
				t = star.X
			}
			if id, ok := t.(*ast.Ident); ok && id.Name == recv {
				return fd
			}
		}
	}
	return nil
}

func callName(c *ast.CallExpr) (string, string) {
	switch fn := c.Fun.(type) {
	case *ast.SelectorExpr:
		if id, ok := fn.X.(*ast.Ident); ok {
			return id.Name, fn.Sel.Name
		}
		return "", fn.Sel.Name
	case *ast.Ident:
		return "", fn.Name
	}
	return "", ""
}

func hasNonEmptyStringLit(node ast.Node) bool {
	found := false
	ast.Inspect(node, func(n ast.Node) bool {
		if found {
			return false
		}
		if lit, ok := n.(*ast.BasicLit); ok && lit.Kind == token.STRING {
			if s, err := strconv.Unquote(lit.Value); err == nil && strings.TrimSpace(s) != "" {
				found = true
				return false
			}
		}
		return true
	})
	return found
}

func checkDurationCalls(path string, fset *token.FileSet, fn *ast.FuncDecl, env map[string]time.Duration, minPoll time.Duration) []string {
	var probs []string
	ast.Inspect(fn.Body, func(n ast.Node) bool {
		c, ok := n.(*ast.CallExpr)
		if !ok {
			return true
		}
		pkg, sel := callName(c)
		var durExpr ast.Expr
		if pkg == "time" && (sel == "After" || sel == "NewTimer" || sel == "AfterFunc") && len(c.Args) >= 1 {
			durExpr = c.Args[0]
		} else if sel == "Add" && len(c.Args) == 1 {
			durExpr = c.Args[0]
		}
		if durExpr == nil {
			return true
		}
		if d, ok := evalDuration(durExpr, env); ok {
			if d >= minPoll && d < time.Minute {
				pos := fset.Position(c.Pos())
				probs = append(probs, fmt.Sprintf("%s:%d: hang guard duration %v in %s is under 60s", filepath.ToSlash(path), pos.Line, d, fn.Name.Name))
			}
		}
		return true
	})
	return probs
}

func checkSys(path string) []string {
	fset, file, err := parseGo(path)
	if err != nil {
		return []string{err.Error()}
	}
	env := collectDurations(file)
	fn := findFunc(file, "", "TestTerminateEndsPromptlyWhenTheGroupExitsOnSIGTERM")
	if fn == nil {
		return []string{path + ": missing TestTerminateEndsPromptlyWhenTheGroupExitsOnSIGTERM"}
	}
	return checkDurationCalls(path, fset, fn, env, time.Second)
}

func checkTools(path string) []string {
	fset, file, err := parseGo(path)
	if err != nil {
		return []string{err.Error()}
	}
	env := collectDurations(file)
	var probs []string
	for _, name := range []string{"next", "appears", "captured", "finished", "shellWaitOf", "TestShellWaitRecordsWhyEachWaitEnded"} {
		fn := findFunc(file, "", name)
		if fn == nil {
			fn = findFunc(file, "shellClock", name)
		}
		if fn == nil {
			continue
		}
		probs = append(probs, checkDurationCalls(path, fset, fn, env, time.Second)...)
	}
	return probs
}

func checkContract(path string) []string {
	fset, file, err := parseGo(path)
	if err != nil {
		return []string{err.Error()}
	}
	env := collectDurations(file)
	var probs []string
	if fn := findFunc(file, "", "waitGone"); fn != nil {
		probs = append(probs, checkDurationCalls(path, fset, fn, env, time.Second)...)
		ast.Inspect(fn.Body, func(n ast.Node) bool {
			c, ok := n.(*ast.CallExpr)
			if !ok {
				return true
			}
			pkg, sel := callName(c)
			if (pkg == "time" && (sel == "After" || sel == "NewTimer" || sel == "AfterFunc")) || sel == "Add" {
				return true
			}
			for _, arg := range c.Args {
				if d, ok := evalDuration(arg, env); ok && d >= time.Second && d < time.Minute {
					pos := fset.Position(c.Pos())
					probs = append(probs, fmt.Sprintf("%s:%d: waitGone guard duration %v is under 60s", filepath.ToSlash(path), pos.Line, d))
				}
			}
			return true
		})
	}
	if fn := findFunc(file, "", "startAndInterrupt"); fn != nil {
		probs = append(probs, checkDurationCalls(path, fset, fn, env, time.Second)...)
	}
	return probs
}

func checkHarness(path string) []string {
	fset, file, err := parseGo(path)
	if err != nil {
		return []string{err.Error()}
	}
	env := collectDurations(file)
	var probs []string
	waitFn := findFunc(file, "proc", "wait")
	if waitFn == nil {
		return []string{path + ": missing (*proc).wait"}
	}
	hasFixedAfter := false
	hasReset := false
	hasNamedFail := false
	hasGe60Default := false

	ast.Inspect(waitFn.Body, func(n ast.Node) bool {
		c, ok := n.(*ast.CallExpr)
		if !ok {
			return true
		}
		pkg, sel := callName(c)
		if pkg == "time" && sel == "After" {
			hasFixedAfter = true
		}
		if sel == "Reset" {
			hasReset = true
		}
		if (sel == "Fatalf" || sel == "Fatal" || sel == "fail") && hasNonEmptyStringLit(c) {
			hasNamedFail = true
		}
		return true
	})

	checkDefaultDur := func(fn *ast.FuncDecl) {
		if fn == nil {
			return
		}
		ast.Inspect(fn.Body, func(n ast.Node) bool {
			if expr, ok := n.(ast.Expr); ok {
				if d, ok := evalDuration(expr, env); ok && d >= time.Minute {
					hasGe60Default = true
				}
			}
			return true
		})
	}
	checkDefaultDur(waitFn)
	checkDefaultDur(findFunc(file, "", "startCLI"))

	if hasFixedAfter {
		pos := fset.Position(waitFn.Pos())
		probs = append(probs, fmt.Sprintf("%s:%d: (*proc).wait still uses fixed time.After total timeout instead of a resettable silence guard", filepath.ToSlash(path), pos.Line))
	}
	if !hasReset {
		probs = append(probs, path+": (*proc).wait does not reset its silence timer on output")
	}
	if !hasGe60Default {
		probs = append(probs, path+": (*proc).wait default silence guard is not >= 60s")
	}
	if !hasNamedFail {
		probs = append(probs, path+": (*proc).wait failure does not name what it waited for")
	}
	return probs
}

func checkRequestBudget(path string) []string {
	fset, file, err := parseGo(path)
	if err != nil {
		return []string{err.Error()}
	}
	env := collectDurations(file)
	var probs []string
	hasCancelCause := false
	ast.Inspect(file, func(n ast.Node) bool {
		if c, ok := n.(*ast.CallExpr); ok {
			pkg, sel := callName(c)
			if pkg == "context" && sel == "WithCancelCause" {
				hasCancelCause = true
			}
		}
		return true
	})
	if !hasCancelCause {
		probs = append(probs, path+": missing context.WithCancelCause progress guard constructor")
	}
	for _, name := range []string{"TestRequestBudgetRetention", "TestRequestBudgetKeepsTerminalFeedback"} {
		fn := findFunc(file, "", name)
		if fn == nil {
			probs = append(probs, path+": missing "+name)
			continue
		}
		hasWithTimeout := false
		hasGe60 := false
		hasCauseString := false
		ast.Inspect(fn.Body, func(n ast.Node) bool {
			if c, ok := n.(*ast.CallExpr); ok {
				pkg, sel := callName(c)
				if pkg == "context" && sel == "WithTimeout" {
					hasWithTimeout = true
					pos := fset.Position(c.Pos())
					probs = append(probs, fmt.Sprintf("%s:%d: %s still uses fixed context.WithTimeout instead of a resettable context.WithCancelCause guard", filepath.ToSlash(path), pos.Line, name))
				}
				if pkg == "errors" && sel == "New" && hasNonEmptyStringLit(c) {
					hasCauseString = true
				}
				if pkg == "fmt" && sel == "Errorf" && hasNonEmptyStringLit(c) {
					hasCauseString = true
				}
			}
			if expr, ok := n.(ast.Expr); ok {
				if d, ok := evalDuration(expr, env); ok && d >= time.Minute {
					hasGe60 = true
				}
			}
			return true
		})
		if !hasWithTimeout && !hasGe60 {
			probs = append(probs, fmt.Sprintf("%s: %s progress guard window is not >= 60s", path, name))
		}
		if !hasWithTimeout && !hasCauseString {
			ast.Inspect(file, func(n ast.Node) bool {
				if c, ok := n.(*ast.CallExpr); ok {
					pkg, sel := callName(c)
					if (pkg == "errors" && sel == "New" || pkg == "fmt" && sel == "Errorf") && hasNonEmptyStringLit(c) {
						hasCauseString = true
					}
				}
				return true
			})
			if !hasCauseString {
				probs = append(probs, fmt.Sprintf("%s: %s progress guard does not name its cause", path, name))
			}
		}
	}
	return probs
}
