Feature: list_files names the folder when it holds no files
  This feature covers the list_files tool answering a folder that holds no tracked or
  untracked non-ignored files with a reply that names the path as the caller wrote it,
  while an empty repository listed without a path keeps the bare reply.

  Scenario: A caller lists an existing empty folder named `emptydir`
    Given loop-list-files-empty-folder-names-folder: a repository holding the file "kept.txt" with content "kept\n"
    And loop-list-files-empty-folder-names-folder: a folder "emptydir" that holds nothing
    When loop-list-files-empty-folder-names-folder: the model calls list_files with path "emptydir"
    Then loop-list-files-empty-folder-names-folder: the result text is exactly "(no files under emptydir)"
    And loop-list-files-empty-folder-names-folder: the result is not an error

  Scenario: A caller lists a folder whose only contents are files ignored by `.gitignore`, such as a `build` folder
    Given loop-list-files-empty-folder-names-folder: a repository holding the file ".gitignore" with content "build/\n"
    And loop-list-files-empty-folder-names-folder: a file "build/out.txt" with content "built\n"
    When loop-list-files-empty-folder-names-folder: the model calls list_files with path "build"
    Then loop-list-files-empty-folder-names-folder: the result text is exactly "(no files under build)"
    And loop-list-files-empty-folder-names-folder: the result is not an error

  Scenario: A caller lists a folder with a trailing slash, `emptydir/`
    Given loop-list-files-empty-folder-names-folder: a repository holding the file "kept.txt" with content "kept\n"
    And loop-list-files-empty-folder-names-folder: a folder "emptydir" that holds nothing
    When loop-list-files-empty-folder-names-folder: the model calls list_files with path "emptydir/"
    Then loop-list-files-empty-folder-names-folder: the result text is exactly "(no files under emptydir/)"
    And loop-list-files-empty-folder-names-folder: the result is not an error

  Scenario: A caller lists the repository with no `path` argument in a repository that has no files at all
    Given loop-list-files-empty-folder-names-folder: a repository with no files
    When loop-list-files-empty-folder-names-folder: the model calls list_files with no path
    Then loop-list-files-empty-folder-names-folder: the result text is exactly "(no files)"
    And loop-list-files-empty-folder-names-folder: the result is not an error
