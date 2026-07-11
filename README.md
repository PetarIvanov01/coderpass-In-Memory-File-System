# In-Memory File System

Design the core of an in-memory file system: a tree of files and directories
addressed by absolute paths, the operations that read and reshape it, and a
navigation policy that can be swapped without touching the core. The problem
grows in **three parts**, each one raising the bar on your object-oriented
design — by Part 3 you'll be expected to apply **SOLID** and the **Strategy**
and **Factory** patterns so the path-resolution policy is open to change.

Everything lives in `src/fileSystem.ts`. The model is **discrete and
deterministic**: it is pure in-memory state with **no real disk I/O** and no
hidden clock, so the tests are fully reproducible. Paths are absolute,
`/`-separated strings; the root is `/`.

## The domain

- A **file system** is a tree of **nodes** rooted at `/`.
- A **directory** (`DirectoryNode`) holds named children; a **file**
  (`FileNode`) is a leaf holding string content. Both share a `Node` base — the
  **Composite** pattern.
- A **path** names a node from the root, e.g. `/a/b/c.txt`. How a path string
  becomes a list of segments is decided by a **`PathResolver`** (Part 3); the
  default rejects the relative segments `.` and `..`.

```ts
import { FileSystem } from "./src/fileSystem";

const fs = new FileSystem();
fs.mkdir("/projects");
fs.createFile("/projects/readme.txt", "hello");
fs.ls("/projects"); // -> ["readme.txt"]
fs.read("/projects/readme.txt"); // -> "hello"
```

The errors (`InvalidPathError`, `PathNotFoundError`, `NotADirectoryError`,
`NotAFileError`, `AlreadyExistsError`) and the `Node` / `FileNode` /
`DirectoryNode` classes are **provided**. Implement the resolvers, the factory,
and `FileSystem`.

---

## Part 1 — Structure & navigation

Build the tree and the operations that create and inspect it.

```ts
class FileSystem {
  mkdir(path: string, makeParents?: boolean): void;
  createFile(path: string, content?: string): void;
  exists(path: string): boolean;
  isDir(path: string): boolean;
  isFile(path: string): boolean;
  ls(path: string): string[]; // sorted child names
}
```

- `mkdir(path)` creates a directory; the parent must already exist and the
  target must be free (else `PathNotFoundError` / `AlreadyExistsError`).
- `mkdir(path, true)` creates any missing intermediate directories; an
  already-existing directory along the way is fine, but a **file** blocking the
  path raises `NotADirectoryError`.
- `createFile(path, content = "")` creates a file; the parent must exist and the
  path must be free.
- `ls(path)` returns a directory's child names **sorted ascending**; on a file
  it raises `NotADirectoryError`.
- Paths are validated: a non-absolute path, an empty path, an empty segment
  (`//`), or a `.`/`..` segment raises `InvalidPathError`. A single trailing
  slash (`/a/`) is tolerated.

```ts
const fs = new FileSystem();
fs.mkdir("/a/b/c", true);
fs.isDir("/a/b/c"); // -> true
```

<details>
<summary>Hints</summary>

- Store a directory's children in a `Map` keyed by name; expose `ls` sorted.
- Resolve a path to segments once, then walk from the root. A walk that hits a
  missing child — or tries to descend through a file — means "not found".
- `mkdir`/`createFile` are "find the parent, then attach a new child"; factor
  out a `parentAndName(path)` helper.
</details>

---

## Part 2 — File operations

Add the operations that read and reshape existing nodes.

```ts
class FileSystem {
  read(path: string): string;
  write(path: string, content: string): void; // overwrite
  append(path: string, content: string): void;
  size(path: string): number;
  delete(path: string): void; // recursive
  move(src: string, dst: string): void; // move / rename
}
```

- `read` / `write` / `append` operate on an **existing file**; targeting a
  directory raises `NotAFileError`, a missing path raises `PathNotFoundError`.
- `size(path)` is the content length of a file, or the **recursive** total of
  all descendant files for a directory.
- `delete(path)` removes a file or a directory (and everything under it). The
  root cannot be deleted (`InvalidPathError`); a missing path raises
  `PathNotFoundError`.
- `move(src, dst)` moves or renames a node: `dst` must be free and its parent
  must exist, `src` must exist and not be the root, and a directory may **not**
  be moved into its own subtree (`InvalidPathError`).

<details>
<summary>Hints</summary>

- `size` of a directory is a simple recursion over its children.
- `move` is "detach from the old parent, rename, attach to the new parent".
  Guard the into-itself case by checking whether `dst`'s segments start with
  `src`'s segments.
</details>

---

## Part 3 — Pluggable navigation (Strategy + Factory)

Make the path-resolution policy **swappable without touching `FileSystem`**.

```ts
interface PathResolver {
  resolve(path: string): string[]; // path -> segments
}
```

- `new FileSystem(resolver?)` depends on this **interface**. When omitted it
  uses `DefaultPathResolver` (absolute-only, rejects `.`/`..`).
- `NormalizingPathResolver` understands `.` and `..`, so `/a/b/../c` resolves to
  `["a", "c"]` — and injecting it changes navigation across **every** operation
  with **no edit to `FileSystem`** (the Open/Closed proof).
- Build nodes through `NodeFactory.createFile` / `createDirectory` (Factory
  pattern) — the single construction point.

```ts
const fs = new FileSystem(new NormalizingPathResolver());
fs.mkdir("/a/b", true);
fs.createFile("/a/b/../c.txt", "x"); // -> /a/c.txt
fs.isFile("/a/c.txt"); // -> true
```

<details>
<summary>Hints</summary>

- This is Dependency Inversion: `FileSystem` calls the abstraction, the caller
  supplies the implementation.
- Both resolvers share the same "validate absolute + split" step; only their
  treatment of `.`/`..` differs.
</details>

---

## Running the tests

With Docker (matches CI):

```bash
docker compose run --build --rm test
```

Or locally:

```bash
npm install
npm test
```

## Skills tested

- Object-oriented modelling of a tree-structured, stateful system
- A correct, deterministic traversal/mutation core (path resolution, recursion)
- SOLID: single-responsibility split of nodes / resolver / file system, and
  Open/Closed + Dependency-Inversion via an injected resolver
- Design patterns: Composite (nodes), Strategy (path resolver), Factory (nodes)
- Careful edge-case handling: invalid paths, missing parents, file-vs-directory
  confusion, recursive delete/size, and move-into-itself
