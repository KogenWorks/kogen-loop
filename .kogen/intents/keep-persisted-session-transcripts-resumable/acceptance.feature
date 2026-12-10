Feature: Saved session transcripts stay resumable
  This feature covers Session persistence in the loop package: a save whose encoded
  transcript is larger than the limit the resume entry point enforces is refused.

  Scenario: Oversized save refused
    Given keep-persisted-session-transcripts-resumable: a session whose previous save left a small transcript in its directory
    When keep-persisted-session-transcripts-resumable: the session saves a transcript one byte over the resume limit
    Then keep-persisted-session-transcripts-resumable: the save returns an error
    Then keep-persisted-session-transcripts-resumable: the error names the transcript size and the limit

  Scenario: Earlier checkpoint kept
    Given keep-persisted-session-transcripts-resumable: a session whose previous save left a small transcript in its directory
    When keep-persisted-session-transcripts-resumable: the session saves a transcript one byte over the resume limit
    Then keep-persisted-session-transcripts-resumable: the transcript file is byte-identical to the previous save
    Then keep-persisted-session-transcripts-resumable: the transcript file still opens through the resume entry point

  Scenario: Largest accepted save resumes
    Given keep-persisted-session-transcripts-resumable: a session whose previous save left a small transcript in its directory
    When keep-persisted-session-transcripts-resumable: the session saves a transcript exactly at the resume limit
    Then keep-persisted-session-transcripts-resumable: the save returns no error
    Then keep-persisted-session-transcripts-resumable: the transcript file is exactly as large as the resume limit
    Then keep-persisted-session-transcripts-resumable: the transcript file still opens through the resume entry point
