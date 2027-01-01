package provider

import (
	"testing"

	"github.com/KogenAI/kogen-loop/sys"
)

func TestGeminiProfileIsValidAndDefault(t *testing.T) {
	t.Parallel()
	catalog := Profiles()
	if catalog.SchemaVersion != 1 {
		t.Fatalf("schema version = %d, want 1", catalog.SchemaVersion)
	}
	if len(catalog.Profiles) == 0 {
		t.Fatal("profiles catalog is empty")
	}
	first := catalog.Profiles[0]
	if first.Model == "gpt-6.1-sol" {
		t.Fatalf("default profile model = %q, want non-gpt-6.1-sol", first.Model)
	}
	if first.Provider != "gemini" {
		t.Fatalf("default profile provider = %q, want gemini", first.Provider)
	}
	if first.ID == "" || first.Model == "" || first.Route == "" {
		t.Fatalf("gemini profile missing required identity fields: %+v", first)
	}
	if first.Limits.Context == nil || *first.Limits.Context <= 0 || first.Limits.Output <= 0 || first.Limits.Reserve <= 0 {
		t.Fatalf("gemini profile has invalid limits: %+v", first.Limits)
	}
	if first.Settings.Wire == "" || first.Settings.Tools == "" || first.Settings.Schema == "" || first.Settings.Images == "" {
		t.Fatalf("gemini profile missing required settings: %+v", first.Settings)
	}
	efforts := map[string]bool{}
	for _, e := range first.DocumentedEfforts {
		efforts[e] = true
	}
	if len(efforts) == 0 {
		t.Fatal("gemini profile has no documented efforts")
	}
	evidenceIDs := map[string]bool{}
	for _, e := range first.Evidence {
		id, ok := e["id"].(string)
		if !ok || id == "" {
			t.Fatalf("gemini profile evidence missing id: %+v", e)
		}
		evidenceIDs[id] = true
	}
	if len(first.Qualifications) == 0 {
		t.Fatal("gemini profile has no qualifications")
	}
	for _, q := range first.Qualifications {
		if !efforts[q.Effort] {
			t.Fatalf("qualification %+v effort not in documented_efforts %v", q, first.DocumentedEfforts)
		}
		if len(q.EvidenceIDs) == 0 {
			t.Fatalf("qualification %+v has no evidence_ids", q)
		}
		for _, id := range q.EvidenceIDs {
			if !evidenceIDs[id] {
				t.Fatalf("qualification %+v references missing evidence id %q", q, id)
			}
		}
		c := Classify(Request{
			Role:    Role{Provider: first.Provider, Model: first.Model, Effort: q.Effort},
			Context: map[string]any{"role": q.Role},
		}, &sys.Session{})
		if c.Status != "supported" || c.Profile == nil || *c.Profile != first.ID {
			t.Fatalf("Classify(%s/%s) = %+v, want supported with profile %q", q.Role, q.Effort, c, first.ID)
		}
	}
}
