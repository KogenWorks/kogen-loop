package loop

import (
	"context"
	"strings"
	"testing"

	"github.com/KogenAI/kogen-loop/tools"
)

// goalScript answers each turn from a list of unmet lists, one per Goal call.
func goalHook(lists [][]string, turns *[]GoalTurn) func(context.Context, GoalTurn) (Goal, error) {
	return func(_ context.Context, t GoalTurn) (Goal, error) {
		*turns = append(*turns, t)
		i := len(*turns) - 1
		if i >= len(lists) {
			i = len(lists) - 1
		}
		return Goal{Unmet: lists[i]}, nil
	}
}

// A text-only turn with an unmet goal is answered with the whole list and its count and the
// model continues; the round ends only when the list is empty.
func TestGoalSendsListBackAfterTextOnlyTurn(t *testing.T) {
	t.Parallel()
	rq := &scriptRequester{script: [][]map[string]any{prose("I cannot finish"), prose("still no"), prose("done")}}
	var turns []GoalTurn
	h := Hooks{Goal: goalHook([][]string{{"a", "b"}, {"b"}, nil}, &turns)}
	res, err := Run(context.Background(), Round{}, []any{userMsg("go")}, rq, h)
	if err != nil {
		t.Fatal(err)
	}
	if res.Ending != EndNoCall || res.Requests != 3 || len(turns) != 3 {
		t.Fatalf("result %+v turns %d", res, len(turns))
	}
	second := marshal(t, rq.requests[1])
	if !strings.Contains(second, "Goal not met: 2 remaining.\\n- a\\n- b") {
		t.Fatalf("second request lacks the list: %s", second)
	}
	if !strings.Contains(marshal(t, rq.requests[2]), "Goal not met: 1 remaining.") {
		t.Fatalf("third request lacks the list: %s", marshal(t, rq.requests[2]))
	}
	if !turns[0].Claim {
		t.Fatal("a text-only turn is a claim")
	}
}

// A finish call is not taken on trust: while anything is unmet its answer is the list and the
// round goes on. An honest terminal call ends the round without asking the goal.
func TestGoalAnswersFinishAndHonorsHonestExit(t *testing.T) {
	t.Parallel()
	rq := &scriptRequester{script: [][]map[string]any{call("finish"), call("stuck")}}
	var turns []GoalTurn
	h := Hooks{Goal: goalHook([][]string{{"x"}}, &turns)}
	res, err := Run(context.Background(), Round{Terminal: []string{"finish", "stuck"}, Honest: []string{"stuck"}}, []any{userMsg("go")}, rq, h)
	if err != nil {
		t.Fatal(err)
	}
	if res.Ending != EndTerminal || res.Terminal == nil || res.Terminal.Name != "stuck" || res.Requests != 2 || len(turns) != 1 {
		t.Fatalf("result %+v turns %d", res, len(turns))
	}
	out := marshal(t, rq.requests[1])
	if !strings.Contains(out, `"call_id":"c-finish"`) || !strings.Contains(out, "Goal not met: 1 remaining.") {
		t.Fatalf("finish was not answered with the list: %s", out)
	}
}

// A quiet turn with tool calls sends nothing; a met goal lets a claim end the round.
func TestGoalQuietToolTurnAndMetClaim(t *testing.T) {
	t.Parallel()
	rq := &scriptRequester{script: [][]map[string]any{call("shell"), prose("done")}}
	var turns []GoalTurn
	h := Hooks{
		Goal: func(_ context.Context, tr GoalTurn) (Goal, error) {
			turns = append(turns, tr)
			if tr.Claim {
				return Goal{}, nil
			}
			return Goal{Unmet: []string{"a"}, Quiet: true}, nil
		},
		HandleCall: func(context.Context, tools.Call) (Handled, error) { return Handled{Handled: true}, nil },
	}
	res, err := Run(context.Background(), Round{}, []any{userMsg("go")}, rq, h)
	if err != nil {
		t.Fatal(err)
	}
	if res.Ending != EndNoCall || res.Requests != 2 || len(turns) != 2 || turns[0].Claim {
		t.Fatalf("result %+v turns %+v", res, turns)
	}
	if strings.Contains(marshal(t, rq.requests[1]), "Goal not met") {
		t.Fatalf("a quiet turn was answered: %s", marshal(t, rq.requests[1]))
	}
}
