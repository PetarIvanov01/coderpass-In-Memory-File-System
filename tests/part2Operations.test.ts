// Part 2 — file operations: read, write, append, size, delete, move.
import { describe, it, expect } from "vitest";
import {
  AlreadyExistsError,
  FileSystem,
  InvalidPathError,
  NotAFileError,
  PathNotFoundError
} from "../src/fileSystem";

describe("Part 2 — read/write", () => {
  it("test_read_returns_content", () => {
    const fs = new FileSystem();
    fs.createFile("/a.txt", "hello");
    expect(fs.read("/a.txt")).toBe("hello");
  });

  it("test_write_overwrites_content", () => {
    const fs = new FileSystem();
    fs.createFile("/a.txt", "old");
    fs.write("/a.txt", "new");
    expect(fs.read("/a.txt")).toBe("new");
  });

  it("test_append_extends_content", () => {
    const fs = new FileSystem();
    fs.createFile("/a.txt", "ab");
    fs.append("/a.txt", "cd");
    expect(fs.read("/a.txt")).toBe("abcd");
  });

  it("test_read_missing_path_raises", () => {
    const fs = new FileSystem();
    expect(() => fs.read("/missing.txt")).toThrow(PathNotFoundError);
  });

  it("test_read_directory_is_not_a_file", () => {
    const fs = new FileSystem();
    fs.mkdir("/d");
    expect(() => fs.read("/d")).toThrow(NotAFileError);
  });

  it("test_write_on_a_directory_raises", () => {
    const fs = new FileSystem();
    fs.mkdir("/d");
    expect(() => fs.write("/d", "x")).toThrow(NotAFileError);
  });

  it("test_write_missing_file_raises", () => {
    const fs = new FileSystem();
    expect(() => fs.write("/missing.txt", "x")).toThrow(PathNotFoundError);
  });
});

describe("Part 2 — size", () => {
  it("test_size_of_file_is_content_length", () => {
    const fs = new FileSystem();
    fs.createFile("/a.txt", "hello");
    expect(fs.size("/a.txt")).toBe(5);
  });

  it("test_size_of_empty_file_is_zero", () => {
    const fs = new FileSystem();
    fs.createFile("/a.txt");
    expect(fs.size("/a.txt")).toBe(0);
  });

  it("test_size_of_directory_is_recursive_total", () => {
    const fs = new FileSystem();
    fs.mkdir("/d");
    fs.createFile("/d/a.txt", "abc"); // 3
    fs.mkdir("/d/sub");
    fs.createFile("/d/sub/b.txt", "de"); // 2
    expect(fs.size("/d")).toBe(5);
  });

  it("test_size_of_empty_directory_is_zero", () => {
    const fs = new FileSystem();
    fs.mkdir("/d");
    expect(fs.size("/d")).toBe(0);
  });
});

describe("Part 2 — delete", () => {
  it("test_delete_file", () => {
    const fs = new FileSystem();
    fs.createFile("/a.txt");
    fs.delete("/a.txt");
    expect(fs.exists("/a.txt")).toBe(false);
  });

  it("test_delete_directory_is_recursive", () => {
    const fs = new FileSystem();
    fs.mkdir("/d/sub", true);
    fs.createFile("/d/sub/a.txt", "x");
    fs.delete("/d");
    expect(fs.exists("/d")).toBe(false);
    expect(fs.exists("/d/sub")).toBe(false);
  });

  it("test_delete_missing_path_raises", () => {
    const fs = new FileSystem();
    expect(() => fs.delete("/nope")).toThrow(PathNotFoundError);
  });

  it("test_delete_root_is_invalid", () => {
    const fs = new FileSystem();
    expect(() => fs.delete("/")).toThrow(InvalidPathError);
  });
});

describe("Part 2 — move", () => {
  it("test_rename_within_same_directory", () => {
    const fs = new FileSystem();
    fs.createFile("/a.txt", "data");
    fs.move("/a.txt", "/b.txt");
    expect(fs.exists("/a.txt")).toBe(false);
    expect(fs.read("/b.txt")).toBe("data");
  });

  it("test_move_file_to_another_directory", () => {
    const fs = new FileSystem();
    fs.mkdir("/dst");
    fs.createFile("/a.txt", "data");
    fs.move("/a.txt", "/dst/a.txt");
    expect(fs.exists("/a.txt")).toBe(false);
    expect(fs.read("/dst/a.txt")).toBe("data");
  });

  it("test_move_directory_with_contents", () => {
    const fs = new FileSystem();
    fs.mkdir("/src/inner", true);
    fs.createFile("/src/inner/f.txt", "z");
    fs.mkdir("/dst");
    fs.move("/src", "/dst/src");
    expect(fs.exists("/src")).toBe(false);
    expect(fs.read("/dst/src/inner/f.txt")).toBe("z");
  });

  it("test_move_onto_existing_path_raises", () => {
    const fs = new FileSystem();
    fs.createFile("/a.txt", "1");
    fs.createFile("/b.txt", "2");
    expect(() => fs.move("/a.txt", "/b.txt")).toThrow(AlreadyExistsError);
  });

  it("test_move_missing_source_raises", () => {
    const fs = new FileSystem();
    expect(() => fs.move("/missing", "/x")).toThrow(PathNotFoundError);
  });

  it("test_move_to_missing_parent_raises", () => {
    const fs = new FileSystem();
    fs.createFile("/a.txt");
    expect(() => fs.move("/a.txt", "/no/where.txt")).toThrow(PathNotFoundError);
  });

  it("test_move_directory_into_itself_raises", () => {
    const fs = new FileSystem();
    fs.mkdir("/a/b", true);
    expect(() => fs.move("/a", "/a/b/c")).toThrow(InvalidPathError);
  });

  it("test_move_root_is_invalid", () => {
    const fs = new FileSystem();
    expect(() => fs.move("/", "/x")).toThrow(InvalidPathError);
  });
});
