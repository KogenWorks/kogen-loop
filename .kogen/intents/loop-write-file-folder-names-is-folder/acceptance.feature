Feature: write_file names a folder destination as a folder
  This feature covers the write_file tool refusing a destination that is an existing folder,
  also one reached through a symlink, with the is_folder error kind and a text that tells the
  model to choose a file path inside it, before any temporary file is created.

  Scenario: A write_file call names a path that is an existing folder in the workspace
    Given loop-write-file-folder-names-is-folder: a folder "docs" holding a file "docs/guide.md" with content "guide\n"
    When loop-write-file-folder-names-is-folder: the model calls write_file with path "docs" and content "x"
    Then loop-write-file-folder-names-is-folder: the result is an error of kind "is_folder"
    And loop-write-file-folder-names-is-folder: the result text is exactly "error: docs is a folder; choose a file path inside it"
    And loop-write-file-folder-names-is-folder: the file "docs/guide.md" reads "guide\n"
    And loop-write-file-folder-names-is-folder: the workspace holds exactly the entries it held before the call

  Scenario: A write_file call names a symlink inside the workspace that points to an existing folder
    Given loop-write-file-folder-names-is-folder: a folder "docs" holding a file "docs/guide.md" with content "guide\n"
    And loop-write-file-folder-names-is-folder: a symlink "shortcut" pointing to "docs"
    When loop-write-file-folder-names-is-folder: the model calls write_file with path "shortcut" and content "x"
    Then loop-write-file-folder-names-is-folder: the result is an error of kind "is_folder"
    And loop-write-file-folder-names-is-folder: the result text is exactly "error: shortcut is a folder; choose a file path inside it"
    And loop-write-file-folder-names-is-folder: "shortcut" is still a symlink to "docs"
    And loop-write-file-folder-names-is-folder: the file "docs/guide.md" reads "guide\n"
    And loop-write-file-folder-names-is-folder: the workspace holds exactly the entries it held before the call

  Scenario: A write_file call names a new file below a folder that does not exist yet
    When loop-write-file-folder-names-is-folder: the model calls write_file with path "notes/deep/new.txt" and content "hello"
    Then loop-write-file-folder-names-is-folder: the result is not an error
    And loop-write-file-folder-names-is-folder: the result text is exactly "ok: created notes/deep/new.txt (5 bytes)"
    And loop-write-file-folder-names-is-folder: the folder "notes/deep" exists
    And loop-write-file-folder-names-is-folder: the file "notes/deep/new.txt" reads "hello"

  Scenario: A write_file call names an existing regular file that is read-only
    Given loop-write-file-folder-names-is-folder: a read-only file "locked.txt" holding "old\n"
    When loop-write-file-folder-names-is-folder: the model calls write_file with path "locked.txt" and content "new"
    Then loop-write-file-folder-names-is-folder: the result text is exactly "error: locked.txt: eacces"
    And loop-write-file-folder-names-is-folder: the result is an error of kind "file_error"
    And loop-write-file-folder-names-is-folder: the file "locked.txt" reads "old\n"
    And loop-write-file-folder-names-is-folder: the workspace holds exactly the entries it held before the call
