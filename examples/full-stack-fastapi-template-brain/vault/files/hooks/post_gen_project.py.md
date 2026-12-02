---
id: "file:hooks/post_gen_project.py"
type: "file"
path: "hooks/post_gen_project.py"
tags:
  - "neuroplex/file"
aliases:
  - "post_gen_project.py"
---

# hooks/post_gen_project.py

Post-generation hook that rewrites every `*.sh` file under the project with LF line endings, so scripts generated on Windows still run inside Linux containers.

## Relationships

### Part of

- [[modules/hooks|hooks]]

### Uses

- Imports: [[packages/pathlib|pathlib]]
