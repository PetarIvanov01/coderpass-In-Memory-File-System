// Part 3 — pluggable PathResolver (Strategy) + NodeFactory (Factory).
//
// Proves the Open/Closed + Dependency-Inversion design: a custom resolver
// changes navigation WITHOUT any edit to FileSystem.
import { describe, it, expect } from "vitest";
import {
  DirectoryNode,
  DefaultPathResolver,
  FileNode,
  FileSystem,
  InvalidPathError,
  NodeFactory,
  NormalizingPathResolver,
  PathNotFoundError,
  PathResolver
} from "../src/fileSystem";

describe("Part 3 — default resolver", () => {
  it("test_default_resolver_splits_absolute_paths", () => {
    expect(new DefaultPathResolver().resolve("/a/b/c")).toEqual([
      "a",
      "b",
      "c"
    ]);
  });

  it("test_default_resolver_root_is_empty", () => {
    expect(new DefaultPathResolver().resolve("/")).toEqual([]);
  });

  it("test_default_resolver_rejects_dotdot", () => {
    expect(() => new DefaultPathResolver().resolve("/a/../b")).toThrow(
      InvalidPathError
    );
  });
});

describe("Part 3 — normalizing resolver", () => {
  it("test_parent_segment_pops", () => {
    expect(new NormalizingPathResolver().resolve("/a/b/../c")).toEqual([
      "a",
      "c"
    ]);
  });

  it("test_current_segment_is_dropped", () => {
    expect(new NormalizingPathResolver().resolve("/a/./b")).toEqual(["a", "b"]);
  });

  it("test_dotdot_at_root_is_noop", () => {
    expect(new NormalizingPathResolver().resolve("/../..")).toEqual([]);
  });

  it("test_injected_resolver_enables_relative_navigation", () => {
    const fs = new FileSystem(new NormalizingPathResolver());
    fs.mkdir("/a");
    fs.mkdir("/a/b");
    fs.createFile("/a/b/../c.txt", "via dotdot");
    // '/a/b/../c.txt' -> '/a/c.txt'
    expect(fs.isFile("/a/c.txt")).toBe(true);
    expect(fs.read("/a/c.txt")).toBe("via dotdot");
  });

  it("test_default_fs_still_rejects_dotdot", () => {
    const fs = new FileSystem(); // default resolver
    fs.mkdir("/a");
    expect(() => fs.createFile("/a/../c.txt")).toThrow(InvalidPathError);
  });
});

/**
 * A custom strategy proving the system delegates every path through the
 * injected resolver (and that a brand-new strategy plugs in untouched).
 */
class CountingResolver implements PathResolver {
  public calls: string[] = [];
  private delegate = new DefaultPathResolver();

  resolve(path: string): string[] {
    this.calls.push(path);
    return this.delegate.resolve(path);
  }
}

describe("Part 3 — strategy injection", () => {
  it("test_system_delegates_to_injected_resolver", () => {
    const resolver = new CountingResolver();
    const fs = new FileSystem(resolver);
    fs.mkdir("/a");
    fs.exists("/a");
    expect(resolver.calls).toContain("/a");
    expect(resolver.calls.length).toBeGreaterThanOrEqual(2);
  });

  it("test_resolver_errors_propagate", () => {
    class BoomResolver implements PathResolver {
      resolve(_path: string): string[] {
        throw new InvalidPathError("boom");
      }
    }

    const fs = new FileSystem(new BoomResolver());
    expect(() => fs.mkdir("/whatever")).toThrow(InvalidPathError);
  });
});

describe("Part 3 — node factory", () => {
  it("test_factory_creates_file", () => {
    const node = NodeFactory.createFile("a.txt", "hi");
    expect(node).toBeInstanceOf(FileNode);
    expect(node.name).toBe("a.txt");
    expect(node.content).toBe("hi");
  });

  it("test_factory_creates_directory", () => {
    const node = NodeFactory.createDirectory("d");
    expect(node).toBeInstanceOf(DirectoryNode);
    expect(node.name).toBe("d");
    expect(node.children.size).toBe(0);
  });

  it("test_missing_path_still_raises_with_custom_resolver", () => {
    const fs = new FileSystem(new NormalizingPathResolver());
    expect(() => fs.read("/a/b/../missing.txt")).toThrow(PathNotFoundError);
  });
});
