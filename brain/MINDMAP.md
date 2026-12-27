# Mind map

Back to [[README]]. The drawn version is `MINDMAP.canvas`.

- **Password manager** → [[PROJECT]]
  - **Shared core** → [[ARCHITECTURE]] A-001
    - Vault format, version 1
    - Crypto → [[ARCHITECTURE]] A-002, [[DECISIONS]] D-002 to D-008
    - Session: unlock, read, save, lock
    - Password generator
  - **Shells**
    - Web app (this round) → [[TASKS]] T-003
    - Extension (next) → T-005, [[RISKS]] R-007
    - Desktop → T-010
    - Mobile → T-011
  - **Later services**
    - Sync server → T-004, R-004
    - Backup and import → T-006, R-006
    - Recovery key → T-009, R-005
  - **Trust**
    - Independent review → T-008, R-001
    - Checks run → [[VERIFICATION]]
