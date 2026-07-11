/**
 * In-Memory File System — starter code.
 *
 * Implement an in-memory file system in three progressive parts (read README.md
 * for the full specification and examples):
 *
 *   Part 1 — a tree of files and directories, addressed by absolute paths
 *   Part 2 — basic file operations (read/write/append/size/delete/move)
 *   Part 3 — a pluggable PathResolver (Strategy) + NodeFactory (Factory)
 *
 * Everything is deterministic and in-memory: there is no real disk I/O and no
 * hidden clock. Paths are absolute, '/'-separated strings; the root is "/".
 *
 * The errors and the Node/FileNode/DirectoryNode classes below are PROVIDED —
 * they fix the contract the tests rely on. Fill in the method bodies marked
 * TODO.
 */

// --------------------------------------------------------------------------- //
// Errors (provided)
// --------------------------------------------------------------------------- //
/** Base class for all file-system errors. */
export class FileSystemError extends Error {
  constructor(message?: string) {
    super(message);
    this.name = "FileSystemError";
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

/** A path is malformed (empty, not absolute, or has an illegal segment). */
export class InvalidPathError extends FileSystemError {
  constructor(message?: string) {
    super(message);
    this.name = "InvalidPathError";
  }
}

/** A referenced path (or one of its parents) does not exist. */
export class PathNotFoundError extends FileSystemError {
  constructor(message?: string) {
    super(message);
    this.name = "PathNotFoundError";
  }
}

/** A directory operation targeted something that is not a directory. */
export class NotADirectoryError extends FileSystemError {
  constructor(message?: string) {
    super(message);
    this.name = "NotADirectoryError";
  }
}

/** A file operation targeted something that is not a file. */
export class NotAFileError extends FileSystemError {
  constructor(message?: string) {
    super(message);
    this.name = "NotAFileError";
  }
}

/** A create operation targeted a path that already exists. */
export class AlreadyExistsError extends FileSystemError {
  constructor(message?: string) {
    super(message);
    this.name = "AlreadyExistsError";
  }
}

// --------------------------------------------------------------------------- //
// Nodes (provided — Composite pattern: a file is a leaf, a directory a composite)
// --------------------------------------------------------------------------- //
/** A named entry in the tree (the Composite component). */
export class Node {
  public name: string;

  constructor(name: string) {
    this.name = name;
  }
}

/** A leaf node holding string content. */
export class FileNode extends Node {
  public content: string;

  constructor(name: string, content = "") {
    super(name);
    this.content = content;
  }
}

/** A composite node holding named children. */
export class DirectoryNode extends Node {
  public children: Map<string, Node>;

  constructor(name: string) {
    super(name);
    this.children = new Map<string, Node>();
  }
}

// --------------------------------------------------------------------------- //
// Part 3 — PathResolver (Strategy) + NodeFactory (Factory)
// --------------------------------------------------------------------------- //
/**
 * Turns a path string into a list of name segments.
 *
 * `FileSystem` depends on THIS abstraction, not on a concrete parsing policy
 * (Dependency Inversion). Segments are resolved from the root: an empty list
 * means the root itself.
 */
export interface PathResolver {
  resolve(path: string): string[];
}

/**
 * Absolute paths only; the special segments '.' and '..' are illegal.
 *
 * Examples: '/' -> []; '/a/b' -> ['a', 'b']. A non-absolute path, an empty
 * path, an empty segment (e.g. '//'), or a '.'/'..' segment is an
 * InvalidPathError.
 */
export class DefaultPathResolver implements PathResolver {
  resolve(path: string): string[] {
    if (path.length === 0 || path[0] !== "/") {
      throw new InvalidPathError();
    }
    if (path === "/") {
      return [];
    }

    path = path.slice(1);
    if (path[path.length - 1] === "/") {
      path = path.slice(0, -1);
    }

    const segments = path.split("/");
    for (const segment of segments) {
      if (segment === "" || segment === "." || segment === "..") {
        throw new InvalidPathError();
      }
    }
    return segments;
  }
}

/**
 * Like the default, but understands '.' (current) and '..' (parent).
 *
 * '/a/b/../c' resolves to ['a', 'c']; '..' at the root is a no-op. This is the
 * Part-3 example of a strategy that changes navigation WITHOUT editing the
 * FileSystem core (Open/Closed).
 */
export class NormalizingPathResolver implements PathResolver {
  resolve(path: string): string[] {
    if (path.length === 0 || path[0] !== "/") {
      throw new InvalidPathError();
    }
    if (path === "/") {
      return [];
    }

    path = path.slice(1);
    if (path[path.length - 1] === "/") {
      path = path.slice(0, -1);
    }

    const segments = path.split("/");
    console.log(segments);
    const stack = [];

    for (const segment of segments) {
      if (segment === "") {
        throw new InvalidPathError();
      }

      if (segment === ".") continue;
      if (segment === "..") {
        stack.pop();
      } else {
        stack.push(segment);
      }
    }

    return stack;
  }
}

/** Factory pattern — the single place nodes are constructed. */
export class NodeFactory {
  static createFile(name: string, content = ""): FileNode {
    return new FileNode(name, content);
  }

  static createDirectory(name: string): DirectoryNode {
    return new DirectoryNode(name);
  }
}

// --------------------------------------------------------------------------- //
// FileSystem
// --------------------------------------------------------------------------- //
/**
 * An in-memory file system rooted at '/'.
 *
 * The resolver (a PathResolver) decides how path strings become segments; when
 * omitted it defaults to DefaultPathResolver.
 */
export class FileSystem {
  root: DirectoryNode;

  constructor(public resolver = new DefaultPathResolver()) {
    this.resolver = resolver;
    this.root = new DirectoryNode("/");
  }

  // -- Part 1: structure & navigation --------------------------------------- //
  /**
   * Create a directory. With makeParents, create any missing intermediate
   * directories and treat an existing target directory as a no-op; otherwise
   * the parent must exist and the target must not.
   */
  mkdir(path: string, makeParents = false): void {
    const segments = this.resolver.resolve(path);
    const dirs = segments.slice(0, -1);
    const target = segments[segments.length - 1];

    let curr = this.root;
    for (const d of dirs) {
      const node = curr.children.get(d);

      if (node === undefined) {
        if (!makeParents) {
          throw new PathNotFoundError();
        }

        const newDir = new DirectoryNode(d);
        curr.children.set(d, newDir);
        curr = newDir;
      } else {
        if (node instanceof DirectoryNode === false)
          throw new NotADirectoryError();
        curr = node;
      }
    }
    if (!makeParents && curr.children.has(target))
      throw new AlreadyExistsError();

    curr.children.set(target, new DirectoryNode(target));
  }

  /** Create a new file. The parent must exist; the path must be free. */
  createFile(path: string, content = ""): void {
    const segments = this.resolver.resolve(path);
    const dirs = segments.slice(0, -1);
    const target = segments[segments.length - 1];

    let curr = this.root;

    for (const d of dirs) {
      const node = curr.children.get(d);
      if (node === undefined) throw new PathNotFoundError();
      if (node instanceof DirectoryNode === false)
        throw new NotADirectoryError();

      curr = node;
    }

    if (curr.children.has(target)) throw new AlreadyExistsError();

    const file = new FileNode(target, content);
    curr.children.set(target, file);
  }

  exists(path: string): boolean {
    if (path === this.root.name) return true;

    const segments = this.resolver.resolve(path);
    const dirs = segments.slice(0, -1);
    const target = segments[segments.length - 1];

    let curr = this.root;
    for (const dir of dirs) {
      const d = curr.children.get(dir);
      if (d === undefined) return false;
      if (d instanceof DirectoryNode === false) throw new NotADirectoryError();
      curr = d;
    }

    if (target === undefined) throw new InvalidPathError();

    return curr.children.has(target);
  }

  isDir(path: string): boolean {
    const segments = this.resolver.resolve(path);

    let curr = this.root;
    for (const dir of segments) {
      const d = curr.children.get(dir);
      if (d === undefined || d instanceof DirectoryNode === false) return false;
      curr = d;
    }

    return true;
  }

  isFile(path: string): boolean {
    const segments = this.resolver.resolve(path);
    const dirs = segments.slice(0, -1);
    const target = segments[segments.length - 1];

    let curr = this.root;
    for (const dir of dirs) {
      const node = curr.children.get(dir);

      if (node === undefined) throw new PathNotFoundError();
      if (node instanceof DirectoryNode === false)
        throw new NotADirectoryError();

      curr = node;
    }
    const node = curr.children.get(target);

    if (node === undefined) return false;
    return node instanceof FileNode;
  }

  /** Child names of a directory, sorted ascending. */
  ls(path: string): string[] {
    if (this.root.name === path)
      return [...this.root.children.keys()].sort((a, b) => a.localeCompare(b));

    const segments = this.resolver.resolve(path);
    const dirs = segments.slice(0, -1);
    const target = segments[segments.length - 1];

    let curr = this.root;
    for (const dir of dirs) {
      const node = curr.children.get(dir);

      if (node === undefined) throw new PathNotFoundError();
      if (node instanceof DirectoryNode === false)
        throw new NotADirectoryError();

      curr = node;
    }

    const node = curr.children.get(target);

    if (node === undefined) throw new PathNotFoundError();
    if (node instanceof DirectoryNode === false) throw new NotADirectoryError();

    const result = [...node.children.keys()].sort((a, b) => a.localeCompare(b));
    return result;
  }

  // -- Part 2: file operations ---------------------------------------------- //
  read(path: string): string {
    const segments = this.resolver.resolve(path);
    const dirs = segments.slice(0, -1);
    const target = segments[segments.length - 1];

    let curr = this.root;
    for (const dir of dirs) {
      const node = curr.children.get(dir);

      if (node === undefined) throw new PathNotFoundError();
      if (node instanceof DirectoryNode === false)
        throw new NotADirectoryError();

      curr = node;
    }
    const node = curr.children.get(target);

    if (node === undefined) throw new PathNotFoundError();
    if (node instanceof FileNode === false) throw new NotAFileError();

    return node.content;
  }

  /** Overwrite an existing file's content. */
  write(path: string, content: string): void {
    const segments = this.resolver.resolve(path);
    const dirs = segments.slice(0, -1);
    const target = segments[segments.length - 1];

    let curr = this.root;
    for (const dir of dirs) {
      const node = curr.children.get(dir);

      if (node === undefined) throw new PathNotFoundError();
      if (node instanceof DirectoryNode === false)
        throw new NotADirectoryError();

      curr = node;
    }
    const node = curr.children.get(target);

    if (node === undefined) throw new PathNotFoundError();
    if (node instanceof FileNode === false) throw new NotAFileError();

    node.content = content;
  }

  /** Append to an existing file's content. */
  append(path: string, content: string): void {
    const segments = this.resolver.resolve(path);
    const dirs = segments.slice(0, -1);
    const target = segments[segments.length - 1];

    let curr = this.root;
    for (const dir of dirs) {
      const node = curr.children.get(dir);

      if (node === undefined) throw new PathNotFoundError();
      if (node instanceof DirectoryNode === false)
        throw new NotADirectoryError();

      curr = node;
    }
    const node = curr.children.get(target);

    if (node === undefined) throw new PathNotFoundError();
    if (node instanceof FileNode === false) throw new NotAFileError();

    node.content += content;
  }

  /** A file's content length, or the recursive total for a directory. */
  size(path: string): number {
    const segments = this.resolver.resolve(path);

    let current = this.root;

    for (const segment of segments) {
      if (!(current instanceof DirectoryNode)) {
        throw new PathNotFoundError();
      }

      const next = current.children.get(segment);

      if (!(next instanceof DirectoryNode)) break;
      if (next === undefined) {
        throw new PathNotFoundError();
      }

      current = next;
    }

    const calculateSize = (node: Node): number => {
      if (node instanceof FileNode) {
        return node.content.length;
      }

      let total = 0;

      if (!(node instanceof DirectoryNode)) return total;

      for (const child of node.children.values()) {
        total += calculateSize(child);
      }

      return total;
    };

    return calculateSize(current);
  }

  /** Remove a file or a directory (recursively). The root cannot go. */
  delete(path: string): void {
    const segments = this.resolver.resolve(path);
    let current = this.root;
    if (path === current.name) throw new InvalidPathError();
    for (const segment of segments) {
      if (!current.children.delete(segment)) {
        throw new PathNotFoundError();
      }
      break;
    }
  }

  /**
   * Move/rename a node. `dst` must be free and its parent must exist; a
   * directory may not be moved into its own subtree.
   */
  move(src: string, dst: string): void {
    const srcSegments = this.resolver.resolve(src);
    const dstSegments = this.resolver.resolve(dst);

    if (srcSegments.length === 0 || dstSegments.length === 0) {
      throw new InvalidPathError();
    }

    const srcName = srcSegments[srcSegments.length - 1];
    const dstName = dstSegments[dstSegments.length - 1];

    const srcParentSegments = srcSegments.slice(0, -1);
    const dstParentSegments = dstSegments.slice(0, -1);

    const findDirectory = (segments: string[]): DirectoryNode => {
      let current = this.root;

      for (const segment of segments) {
        const node = current.children.get(segment);

        if (node === undefined) {
          throw new PathNotFoundError();
        }

        if (!(node instanceof DirectoryNode)) {
          throw new PathNotFoundError();
        }

        current = node;
      }

      return current;
    };

    const srcParent = findDirectory(srcParentSegments);
    const dstParent = findDirectory(dstParentSegments);

    const node = srcParent.children.get(srcName);

    if (node === undefined) {
      throw new PathNotFoundError();
    }

    if (dstParent.children.has(dstName)) {
      throw new AlreadyExistsError();
    }

    // A directory cannot be moved inside itself or one of its descendants.
    if (
      node instanceof DirectoryNode &&
      dstParentSegments.length >= srcSegments.length &&
      srcSegments.every(
        (segment, index) => dstParentSegments[index] === segment
      )
    ) {
      throw new InvalidPathError();
    }

    srcParent.children.delete(srcName);
    dstParent.children.set(dstName, node);
  }
}
