// Part 1 — tree structure, creation, and path navigation.
import { describe, it, expect } from "vitest";
import {
  AlreadyExistsError,
  FileSystem,
  InvalidPathError,
  NotADirectoryError,
  PathNotFoundError
} from "../src/fileSystem";

describe("Part 1 — empty file system", () => {
  it("test_new_fs_has_only_root", () => {
    const fs = new FileSystem();
    expect(fs.exists("/")).toBe(true);
    expect(fs.isDir("/")).toBe(true);
    expect(fs.ls("/")).toEqual([]);
  });

  it("test_root_is_a_directory_not_a_file", () => {
    const fs = new FileSystem();
    expect(fs.isFile("/")).toBe(false);
  });

  it("test_absent_path_does_not_exist", () => {
    const fs = new FileSystem();
    expect(fs.exists("/nope")).toBe(false);
    expect(fs.isDir("/nope")).toBe(false);
    expect(fs.isFile("/nope")).toBe(false);
  });
});

describe("Part 1 — mkdir", () => {
  it("test_mkdir_creates_a_directory", () => {
    const fs = new FileSystem();
    fs.mkdir("/a");
    expect(fs.isDir("/a")).toBe(true);
    expect(fs.ls("/")).toEqual(["a"]);
  });

  it("test_mkdir_nested_requires_existing_parent", () => {
    const fs = new FileSystem();
    expect(() => fs.mkdir("/a/b")).toThrow(PathNotFoundError);
  });

  it("test_mkdir_nested_after_parent_exists", () => {
    const fs = new FileSystem();
    fs.mkdir("/a");
    fs.mkdir("/a/b");
    expect(fs.isDir("/a/b")).toBe(true);
    expect(fs.ls("/a")).toEqual(["b"]);
  });

  it("test_mkdir_existing_directory_raises", () => {
    const fs = new FileSystem();
    fs.mkdir("/a");
    expect(() => fs.mkdir("/a")).toThrow(AlreadyExistsError);
  });

  it("test_mkdir_make_parents_creates_chain", () => {
    const fs = new FileSystem();
    fs.mkdir("/a/b/c", true);
    expect(fs.isDir("/a")).toBe(true);
    expect(fs.isDir("/a/b")).toBe(true);
    expect(fs.isDir("/a/b/c")).toBe(true);
  });

  it("test_mkdir_make_parents_is_idempotent_on_dirs", () => {
    const fs = new FileSystem();
    fs.mkdir("/a/b", true);
    fs.mkdir("/a/b", true); // no error
    expect(fs.isDir("/a/b")).toBe(true);
  });

  it("test_mkdir_make_parents_blocked_by_a_file", () => {
    const fs = new FileSystem();
    fs.createFile("/a");
    expect(() => fs.mkdir("/a/b", true)).toThrow(NotADirectoryError);
  });
});

describe("Part 1 — createFile", () => {
  it("test_create_file_in_root", () => {
    const fs = new FileSystem();
    fs.createFile("/hello.txt", "hi");
    expect(fs.isFile("/hello.txt")).toBe(true);
    expect(fs.ls("/")).toEqual(["hello.txt"]);
  });

  it("test_create_file_default_empty_content", () => {
    const fs = new FileSystem();
    fs.createFile("/empty");
    expect(fs.isFile("/empty")).toBe(true);
  });

  it("test_create_file_requires_existing_parent", () => {
    const fs = new FileSystem();
    expect(() => fs.createFile("/a/b.txt")).toThrow(PathNotFoundError);
  });

  it("test_create_file_existing_path_raises", () => {
    const fs = new FileSystem();
    fs.createFile("/a.txt");
    expect(() => fs.createFile("/a.txt")).toThrow(AlreadyExistsError);
  });

  it("test_create_file_inside_a_file_is_not_a_directory", () => {
    const fs = new FileSystem();
    fs.createFile("/a.txt");
    expect(() => fs.createFile("/a.txt/b.txt")).toThrow(NotADirectoryError);
  });
});

describe("Part 1 — ls & navigation", () => {
  it("test_ls_returns_sorted_names", () => {
    const fs = new FileSystem();
    fs.mkdir("/z");
    fs.mkdir("/a");
    fs.createFile("/m.txt");
    expect(fs.ls("/")).toEqual(["a", "m.txt", "z"]);
  });

  it("test_ls_on_a_file_raises", () => {
    const fs = new FileSystem();
    fs.createFile("/a.txt");
    expect(() => fs.ls("/a.txt")).toThrow(NotADirectoryError);
  });

  it("test_ls_on_missing_path_raises", () => {
    const fs = new FileSystem();
    expect(() => fs.ls("/missing")).toThrow(PathNotFoundError);
  });
});

describe("Part 1 — path validation", () => {
  it("test_relative_path_is_invalid", () => {
    const fs = new FileSystem();
    expect(() => fs.mkdir("a/b")).toThrow(InvalidPathError);
  });

  it("test_empty_path_is_invalid", () => {
    const fs = new FileSystem();
    expect(() => fs.exists("")).toThrow(InvalidPathError);
  });

  it("test_double_slash_is_invalid", () => {
    const fs = new FileSystem();
    expect(() => fs.mkdir("/a//b")).toThrow(InvalidPathError);
  });

  it("test_dot_segments_rejected_by_default_resolver", () => {
    const fs = new FileSystem();
    fs.mkdir("/a");
    expect(() => fs.mkdir("/a/../b")).toThrow(InvalidPathError);
  });

  it("test_trailing_slash_is_tolerated", () => {
    const fs = new FileSystem();
    fs.mkdir("/a/");
    expect(fs.isDir("/a")).toBe(true);
  });
});
