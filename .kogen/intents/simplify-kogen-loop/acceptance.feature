Feature: Remove the unused tool schema helper
  Scenario: Remove strList without changing adjacent definitions
    Then simplify-kogen-loop: "tools/defs.go" matches the formatted deletion with SHA256 "288e1417432c7021cd591219270e644f3da30a79e7d6092993bc8e8232e89ad8"
