# Workspace Boundary Correction — Completion Report

**Project:** Gekkabijin (月下美人) — A private cycle journal  
**Task:** Workspace Boundary Enforcement and Delivery Artifact Relocation  
**Date:** 2026-12-20  
**Branch:** `progress`  
**Status:** Complete. Documentation correction committed and pushed to `progress` only. No application source, tests, dependencies, history or `main` were changed.

---

## 1. Authorized workspace root

The authorized workspace root was resolved and verified as:

`D:\Alien_Workspace\Cherry Studio Workspace\GEKKABIJIN`

The resolved path is the existing Gekkabijin Git repository (`git rev-parse --show-toplevel` returned `D:/Alien_Workspace/Cherry Studio Workspace/GEKKABIJIN`). At the start of this task the repository was on branch `progress`, clean, at commit `3cfd32ed2bad04414f77991f85478ab948e97abd`.

## 2. Permanent rule established and containing files

The permanent workspace boundary rule was established in:

- `AGENTS.md` (new root-level file) — full permanent policy covering the sole authorized directory, all file and artifact locations, working-directory rules, forbidden external locations, path rules, archive extraction, ignored temporary storage, destination checks, stop-and-ask rule, delivery path and continuity to future work.
- `docs/HANDOFF.md` §2 — new `Workspace boundary (permanent)` subsection with the rule and a link to `AGENTS.md`.
- `docs/README.md` — index entries for `AGENTS.md` and this completion report.
- `.gitignore` — added `/.tmp/` and `/deliveries/` so workspace-local temporary files and delivery artifacts remain inside the repository but are not committed.

The policy explicitly requires delivery archives, checksums and manifests to be stored inside `GEKKABIJIN\deliveries\` and never in the parent directory.

## 3. Relocated files and final paths

All six identified files were confirmed as Gekkabijin delivery artifacts by filename, file type, contents, manifest and checksum. The destination directory `deliveries/` did not exist before this task, so there were no filename collisions and nothing was overwritten.

| File | Original path | Final path |
|---|---|---|
| WO-03 archive | `D:\Alien_Workspace\Cherry Studio Workspace\Gekkabijin-WO-03-StagesCG-Delivery.tar.gz` | `D:\Alien_Workspace\Cherry Studio Workspace\GEKKABIJIN\deliveries\Gekkabijin-WO-03-StagesCG-Delivery.tar.gz` |
| WO-03 checksum | `D:\Alien_Workspace\Cherry Studio Workspace\Gekkabijin-WO-03-StagesCG-Delivery.sha256` | `D:\Alien_Workspace\Cherry Studio Workspace\GEKKABIJIN\deliveries\Gekkabijin-WO-03-StagesCG-Delivery.sha256` |
| WO-03 manifest | `D:\Alien_Workspace\Cherry Studio Workspace\Gekkabijin-WO-03-StagesCG-Delivery.manifest.txt` | `D:\Alien_Workspace\Cherry Studio Workspace\GEKKABIJIN\deliveries\Gekkabijin-WO-03-StagesCG-Delivery.manifest.txt` |
| WO-03A archive | `D:\Alien_Workspace\Cherry Studio Workspace\Gekkabijin-WO-03A-Delivery.tar.gz` | `D:\Alien_Workspace\Cherry Studio Workspace\GEKKABIJIN\deliveries\Gekkabijin-WO-03A-Delivery.tar.gz` |
| WO-03A checksum | `D:\Alien_Workspace\Cherry Studio Workspace\Gekkabijin-WO-03A-Delivery.tar.gz.sha256` | `D:\Alien_Workspace\Cherry Studio Workspace\GEKKABIJIN\deliveries\Gekkabijin-WO-03A-Delivery.tar.gz.sha256` |
| WO-03A manifest | `D:\Alien_Workspace\Cherry Studio Workspace\Gekkabijin-WO-03A-Delivery.manifest.txt` | `D:\Alien_Workspace\Cherry Studio Workspace\GEKKABIJIN\deliveries\Gekkabijin-WO-03A-Delivery.manifest.txt` |

All original filenames and file contents were preserved. The files were moved, not copied, so the originals no longer exist in the parent directory.

## 4. Original and verified SHA-256 values

Every file was hashed before the move and again after the move. All six hashes are identical before and after.

| File | SHA-256 before move | SHA-256 after move | Match |
|---|---|---|---|
| `Gekkabijin-WO-03-StagesCG-Delivery.tar.gz` | `ac919c8cf5a178c596b91667f50f0eddeeefe341caa402e9160e9216caa03c05` | `ac919c8cf5a178c596b91667f50f0eddeeefe341caa402e9160e9216caa03c05` | Yes |
| `Gekkabijin-WO-03-StagesCG-Delivery.sha256` | `a756ec697ad8d5e6ebc97d485af3c0bbdb3a132971f980e6d240763ac5073607` | `a756ec697ad8d5e6ebc97d485af3c0bbdb3a132971f980e6d240763ac5073607` | Yes |
| `Gekkabijin-WO-03-StagesCG-Delivery.manifest.txt` | `f85ca35ad5f2f2dbda9d0a0f9879a2afb6e52d00f72a1ff852d1111adf91a97e` | `f85ca35ad5f2f2dbda9d0a0f9879a2afb6e52d00f72a1ff852d1111adf91a97e` | Yes |
| `Gekkabijin-WO-03A-Delivery.tar.gz` | `fb5d00c183d2d2213a37dc49998847059715498629df9174cf38938d2dd23458` | `fb5d00c183d2d2213a37dc49998847059715498629df9174cf38938d2dd23458` | Yes |
| `Gekkabijin-WO-03A-Delivery.tar.gz.sha256` | `b25cda68720a39960654d48afd540ab57c9173a9b0bc012afe47e3a1aae43e42` | `b25cda68720a39960654d48afd540ab57c9173a9b0bc012afe47e3a1aae43e42` | Yes |
| `Gekkabijin-WO-03A-Delivery.manifest.txt` | `fb6cdee88e5be066e94c8df0924bcda97d1f27832d04a527681e460ee943ced4` | `fb6cdee88e5be066e94c8df0924bcda97d1f27832d04a527681e460ee943ced4` | Yes |

Additional verification:

- `sha256sum -c Gekkabijin-WO-03-StagesCG-Delivery.sha256` → `Gekkabijin-WO-03-StagesCG-Delivery.tar.gz: OK`, exit 0.
- `sha256sum -c Gekkabijin-WO-03A-Delivery.tar.gz.sha256` → `Gekkabijin-WO-03A-Delivery.tar.gz: OK`, exit 0.
- The WO-03 checksum file records `ac919c8cf5a178c596b91667f50f0eddeeefe341caa402e9160e9216caa03c05` for its archive and matches the archive after relocation. Its manifest records file name, `size_bytes: 5884628` and the same SHA-256; the relocated archive size is 5,884,628 bytes.
- The WO-03A checksum file records `fb5d00c183d2d2213a37dc49998847059715498629df9174cf38938d2dd23458` for its archive and matches the archive after relocation. Its manifest records the same archive name, `Archive size (bytes): 11175592` and the same SHA-256; the relocated archive size is 11,175,592 bytes.
- Each manifest remains paired with its matching archive by filename, size and checksum.
- Archive contents were not modified: the pre-move and post-move archive hashes are byte-identical.

## 5. Parent-directory verification

**Before the move**, the parent directory contained the six identified files plus `GEKKABIJIN` and unrelated project directories `MENTHIA`, `MYO`, `NECOIN` and `VALKYRA`. No other files were present at the top level of the parent directory.

**After the move**, the parent directory contains only:

- `GEKKABIJIN`
- `MENTHIA`
- `MYO`
- `NECOIN`
- `VALKYRA`

No identified Gekkabijin delivery artifact remains in the parent directory. The move operation touched only the six identified files. No unrelated parent-directory file or sibling project was modified.

## 6. Boundary audit findings and additional artifacts

Repository inspection found no additional confirmed Gekkabijin artifacts outside the workspace:

- The parent-directory listing showed no other Gekkabijin files or folders beyond the six relocated files and the workspace itself.
- Scripts and build configuration use paths relative to the workspace for generated screenshots, build output and service-worker output.
- The ignored `.reconcile/` directory is already inside the workspace.
- Historical reports `docs/reports/WO-03-COMPLETION-REPORT.md` and `docs/reports/WO-03A-COMPLETION-REPORT.md` mention the former archive names or parent path as historical delivery records. They were left unchanged as historical records; this report records the relocation.
- The WO-03A manifest records the former archive path as historical metadata. Its contents were preserved byte-identical as required, and its pairing with the archive is still confirmed by archive name, size and SHA-256.

No additional artifact was relocated because no additional confirmed external Gekkabijin artifact was found.

## 7. Unresolved or ambiguous findings

None. The six artifacts were present, non-empty, clearly named, paired with checksums/manifests, and verified before and after relocation.

## 8. Git branch and commit information

- Branch: `progress`
- Baseline commit before this task: `3cfd32ed2bad04414f77991f85478ab948e97abd`
- Documentation correction commit: the commit that adds this report on `progress`. It follows `3cfd32e` without amending, rebasing, squashing or rewriting history.
- Push target: `origin/progress` only. No force-push.
- `main` and `origin/main` remain `f798030b98231e469da8209d4882f5f701f78a28` and were not modified or merged.
- No branch, tag, release or deployment was created.

## 9. Exact files changed or committed

Committed documentation and policy changes:

- `AGENTS.md` (new) — permanent workspace boundary policy.
- `docs/HANDOFF.md` — permanent workspace-boundary subsection and link to `AGENTS.md`.
- `docs/README.md` — documentation index entries for `AGENTS.md` and this report.
- `.gitignore` — ignores `/.tmp/` and `/deliveries/`.
- `docs/reports/WORKSPACE-BOUNDARY-CORRECTION-REPORT.md` (new) — this report.

Relocated workspace files (not committed; `deliveries/` is ignored by Git and the files are preserved locally):

- `deliveries/Gekkabijin-WO-03-StagesCG-Delivery.tar.gz`
- `deliveries/Gekkabijin-WO-03-StagesCG-Delivery.sha256`
- `deliveries/Gekkabijin-WO-03-StagesCG-Delivery.manifest.txt`
- `deliveries/Gekkabijin-WO-03A-Delivery.tar.gz`
- `deliveries/Gekkabijin-WO-03A-Delivery.tar.gz.sha256`
- `deliveries/Gekkabijin-WO-03A-Delivery.manifest.txt`

No application source code, domain logic, tests, package dependencies, WO-03/WO-03A implementation files, or existing delivery archives were modified.

No Gekkabijin files were created outside the authorized workspace during this task. The only parent-directory changes were the authorized removal of the six files by the move operation.

## 10. Unrelated projects

No unrelated project (`MENTHIA`, `MYO`, `NECOIN`, `VALKYRA`) or other parent-directory content was touched, inspected for modification, deleted, renamed or altered. No unrelated project was modified.
