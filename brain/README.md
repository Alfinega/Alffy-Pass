# Password manager brain

Append-only record of the project. Never delete, erase or overwrite an entry. To correct something, add a new dated entry with its own ID that points at the old one.

Open `MINDMAP.canvas` in Obsidian for the picture of the whole project. The same map in words is in [[MINDMAP]].

- [[PROJECT]]: what this is, who it is for, what is in and out of scope
- [[ARCHITECTURE]]: the shared core, the shells around it, and the crypto design
- [[DECISIONS]]: `D-###`, each choice with its reason
- [[CHANGES]]: `C-###`, each significant change with files, reason and result
- [[RISKS]]: `R-###`, what can go wrong and what is done about it
- [[VERIFICATION]]: `V-###`, what was run and what it showed
- [[TASKS]]: `T-###`, open and finished work
- [[SNAPSHOTS]]: `S-###`, the state of the project at a point in time

## Rules for anyone changing the code

1. Read this file, then PROJECT, ARCHITECTURE, DECISIONS, CHANGES, RISKS, TASKS and VERIFICATION, before touching code.
2. After a significant change, append a `C-###` entry: files, reason, decisions, risks, verification, what is unresolved.
3. Mark every check VERIFIED, FAILED, PARTIALLY VERIFIED, NOT VERIFIED or BLOCKED, with the command and the result.
4. Never say code works unless it was run.
5. If work stops halfway, record what was attempted, what worked, what failed and what is left.
6. A task is not complete until this folder matches the code.
