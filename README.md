# Cambridge-Score-Workspace
Local-first Cambridge assessment workspace. Public tool only; student data stays in your browser.

## Checks

Run `npm ci` and `npm test` with Node 24. The tests use synthetic records in memory and a separate DOM. The published site is static and does not load the testing dependencies.

## Exam selection

The saved-exam list uses the SET at the time of the exam. Class analysis separates papers with unknown or incompatible scoring. The student list follows the selected group and can be narrowed by current SET or administrative class. Clear the selection to search the whole roster.
