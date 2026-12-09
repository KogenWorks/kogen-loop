Feature: replace_text refuses a binary file
  This feature covers the replace_text tool on files that are binary (a NUL byte or invalid UTF-8) and on a UTF-8 text file with non-ASCII characters: a binary file is refused with its path before anything is counted or written, and a text file is edited as before.

  Scenario: A file holding the bytes `ab\x00cd` is edited with old_text `cd` and new_text `xy`
    Given loop-replace-text-refuses-binary-file: a workspace file "blob.bin" holding the bytes "61 62 00 63 64"
    When loop-replace-text-refuses-binary-file: the model calls replace_text on "blob.bin" replacing "cd" with "xy"
    Then loop-replace-text-refuses-binary-file: the result text is "error: blob.bin: binary file (contains a NUL byte or is not valid UTF-8); not edited"
    And loop-replace-text-refuses-binary-file: the error kind is "file_error"
    And loop-replace-text-refuses-binary-file: the workspace file "blob.bin" is unchanged
    And loop-replace-text-refuses-binary-file: the workspace file "blob.bin" holds the bytes "61 62 00 63 64"

  Scenario: A file holding the bytes `caf\xe9 latte` (invalid UTF-8) is edited with old_text `latte` and new_text `mocha`
    Given loop-replace-text-refuses-binary-file: a workspace file "latte.txt" holding the bytes "63 61 66 e9 20 6c 61 74 74 65"
    When loop-replace-text-refuses-binary-file: the model calls replace_text on "latte.txt" replacing "latte" with "mocha"
    Then loop-replace-text-refuses-binary-file: the result text is "error: latte.txt: binary file (contains a NUL byte or is not valid UTF-8); not edited"
    And loop-replace-text-refuses-binary-file: the error kind is "file_error"
    And loop-replace-text-refuses-binary-file: the workspace file "latte.txt" is unchanged
    And loop-replace-text-refuses-binary-file: the workspace file "latte.txt" holds the bytes "63 61 66 e9 20 6c 61 74 74 65"

  Scenario: A file holding the bytes `ab\x00cd` is edited with old_text `zzz`, which does not occur in it
    Given loop-replace-text-refuses-binary-file: a workspace file "blob.bin" holding the bytes "61 62 00 63 64"
    When loop-replace-text-refuses-binary-file: the model calls replace_text on "blob.bin" replacing "zzz" with "xy"
    Then loop-replace-text-refuses-binary-file: the result text is "error: blob.bin: binary file (contains a NUL byte or is not valid UTF-8); not edited"
    And loop-replace-text-refuses-binary-file: the result text does not contain "not found"
    And loop-replace-text-refuses-binary-file: the workspace file "blob.bin" is unchanged

  Scenario: A UTF-8 text file containing `héllo wörld` is edited with old_text `wörld` and new_text `there`
    Given loop-replace-text-refuses-binary-file: a workspace file "note.txt" holding the text "héllo wörld"
    When loop-replace-text-refuses-binary-file: the model calls replace_text on "note.txt" replacing "wörld" with "there"
    Then loop-replace-text-refuses-binary-file: the result text starts with "ok: replaced 1 occurrence at line 1"
    And loop-replace-text-refuses-binary-file: the workspace file "note.txt" reads "héllo there"
