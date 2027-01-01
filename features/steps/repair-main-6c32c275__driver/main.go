package main

import (
	"fmt"
	"go/ast"
	"go/parser"
	"go/token"
	"os"
)

func findFunc(f *ast.File, name string) (*ast.FuncDecl, error) {
	for _, d := range f.Decls {
		if fn, ok := d.(*ast.FuncDecl); ok && fn.Name.Name == name && fn.Body != nil {
			return fn, nil
		}
	}
	return nil, fmt.Errorf("function %s not found", name)
}

func isTimeSel(expr ast.Expr, name string) bool {
	sel, ok := expr.(*ast.SelectorExpr)
	if !ok || sel.Sel.Name != name {
		return false
	}
	id, ok := sel.X.(*ast.Ident)
	return ok && id.Name == "time"
}

func isTimeSinceCall(expr ast.Expr) bool {
	call, ok := expr.(*ast.CallExpr)
	return ok && isTimeSel(call.Fun, "Since")
}

func hasTimeSecond(expr ast.Expr) bool {
	found := false
	ast.Inspect(expr, func(n ast.Node) bool {
		if found {
			return false
		}
		if e, ok := n.(ast.Expr); ok && isTimeSel(e, "Second") {
			found = true
			return false
		}
		return true
	})
	return found
}

func hasTimeSinceSecondBound(fn *ast.FuncDecl) bool {
	found := false
	ast.Inspect(fn.Body, func(n ast.Node) bool {
		if found {
			return false
		}
		bin, ok := n.(*ast.BinaryExpr)
		if !ok {
			return true
		}
		if bin.Op != token.GTR && bin.Op != token.GEQ && bin.Op != token.LSS && bin.Op != token.LEQ {
			return true
		}
		if (isTimeSinceCall(bin.X) && hasTimeSecond(bin.Y)) || (isTimeSinceCall(bin.Y) && hasTimeSecond(bin.X)) {
			found = true
			return false
		}
		return true
	})
	return found
}

func hasAnySecondBound(fn *ast.FuncDecl) bool {
	found := false
	ast.Inspect(fn.Body, func(n ast.Node) bool {
		if found {
			return false
		}
		bin, ok := n.(*ast.BinaryExpr)
		if !ok {
			return true
		}
		if bin.Op != token.GTR && bin.Op != token.GEQ && bin.Op != token.LSS && bin.Op != token.LEQ {
			return true
		}
		if hasTimeSecond(bin.X) || hasTimeSecond(bin.Y) {
			found = true
			return false
		}
		return true
	})
	return found
}

func hasTightWaitGoneSecond(fn *ast.FuncDecl) bool {
	found := false
	ast.Inspect(fn.Body, func(n ast.Node) bool {
		if found {
			return false
		}
		call, ok := n.(*ast.CallExpr)
		if !ok || len(call.Args) < 2 {
			return true
		}
		sel, ok := call.Fun.(*ast.SelectorExpr)
		if !ok || sel.Sel.Name != "waitGone" {
			return true
		}
		if hasTimeSecond(call.Args[1]) {
			found = true
			return false
		}
		return true
	})
	return found
}

func parseFunc(path, name string) (*ast.FuncDecl, error) {
	fset := token.NewFileSet()
	f, err := parser.ParseFile(fset, path, nil, 0)
	if err != nil {
		return nil, err
	}
	return findFunc(f, name)
}

func main() {
	if len(os.Args) != 2 {
		fmt.Fprintf(os.Stderr, "got %d args, want 1 mode arg\n", len(os.Args)-1)
		os.Exit(2)
	}
	var err error
	switch os.Args[1] {
	case "contract-timeout":
		fn, perr := parseFunc("contract/sys_test.go", "TestRunTimeout")
		if perr != nil {
			err = perr
		} else if hasTimeSinceSecondBound(fn) {
			err = fmt.Errorf("contract/sys_test.go (contract-timeout) still contains a tight time.Since/time.Second bound, want none")
		}
	case "contract-zombie":
		fn, perr := parseFunc("contract/sys_test.go", "TestWaitGoneCountsAnUnreapedZombieAsGone")
		if perr != nil {
			err = perr
		} else if hasAnySecondBound(fn) {
			err = fmt.Errorf("contract/sys_test.go (contract-zombie) still contains a tight time.Second bound, want none")
		}
	case "process-deadline":
		fn, perr := parseFunc("conformance/process_test.go", "TestDeadlineEndsAHangingRequest")
		if perr != nil {
			err = perr
		} else if hasTimeSinceSecondBound(fn) {
			err = fmt.Errorf("conformance/process_test.go (process-deadline) still contains a tight time.Since/time.Second bound, want none")
		}
	case "startup-deadline":
		fn, perr := parseFunc("conformance/shell_lifecycle_test.go", "TestShellLifecycleDeadlineStartup")
		if perr != nil {
			err = perr
		} else if hasTimeSinceSecondBound(fn) {
			err = fmt.Errorf("conformance/shell_lifecycle_test.go (startup-deadline) still contains a tight time.Since/time.Second bound, want none")
		} else if hasTightWaitGoneSecond(fn) {
			err = fmt.Errorf("conformance/shell_lifecycle_test.go (startup-deadline) still calls waitGone with a time.Second bound, want time.Minute")
		}
	default:
		err = fmt.Errorf("unknown mode %q", os.Args[1])
	}
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}
