# Gekkabijin — Permanent Workspace Boundary Policy

**Project:** Gekkabijin (月下美人) — A private cycle journal  
**Authorized workspace root:** `D:\Alien_Workspace\Cherry Studio Workspace\GEKKABIJIN`  
**Status:** Permanent rule for this repository and all future Gekkabijin work.

This file governs every contributor, coding agent, tool session and successor
session that works on Gekkabijin. It applies to this task and to all future
Gekkabijin tasks.

## 1. Authorized working directory

- The only authorized working directory is
  `D:\Alien_Workspace\Cherry Studio Workspace\GEKKABIJIN`.
- All terminal sessions and agent work sessions must start in, and use, this
  directory as their working directory.
- The resolved workspace root must be
  `D:\Alien_Workspace\Cherry Studio Workspace\GEKKABIJIN` before any work
  begins.

## 2. Files that must stay inside the root

All Gekkabijin files must be stored inside the authorized root, including:

- source files and configuration;
- documentation, reports, notes and manifests;
- test files and test output;
- screenshots and generated assets;
- temporary and intermediate files;
- delivery archives, checksums and manifests.

Never create, extract, edit, download, copy, move into, generate or temporarily
store Gekkabijin files in:

- the parent directory;
- sibling project directories or another workspace;
- the user home directory, Desktop or Downloads;
- a system temporary directory;
- any location outside the authorized root.

## 3. Path rules

- Never use relative paths that escape the workspace root.
- Never use `..` or another path construction to access or write outside the
  workspace.
- Do not extract archives outside the workspace.
- Do not use an external temporary directory for intermediate Gekkabijin files.
  Use an ignored subdirectory inside the workspace, such as `.tmp/`, and remove
  temporary files when finished.
- Before any file-writing, moving or extraction operation, verify that its
  destination resolves inside
  `D:\Alien_Workspace\Cherry Studio Workspace\GEKKABIJIN`.
- If a tool or environment cannot operate within the authorized root, stop and
  request owner guidance. Do not silently use another location.

## 4. Delivery artifacts

- Delivery archives, checksum files and manifests belong in
  `D:\Alien_Workspace\Cherry Studio Workspace\GEKKABIJIN\deliveries\`.
- Do not create a delivery archive or supporting delivery file in the parent
  directory or any other location outside the workspace.
- `deliveries/` is ignored by Git so local delivery files remain in the
  workspace without being committed. Do not delete them unless a work order
  explicitly authorizes deletion.
- Preserve original filenames and contents when relocating existing delivery
  artifacts. Verify hashes before and after any move.

## 5. Continuity

This boundary is permanent. It applies to all future Gekkabijin tasks and
successor agents, not only to the task that established it. Any later
instruction that conflicts with this boundary must be resolved by the product
owner before work continues.
