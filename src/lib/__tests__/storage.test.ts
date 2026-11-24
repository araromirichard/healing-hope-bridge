import { afterEach, describe, expect, it } from "vitest";
import { isPdf } from "../images";
import { formatBytes, storageDriver } from "../storage";

describe("storageDriver", () => {
  const original = process.env.BLOB_READ_WRITE_TOKEN;
  afterEach(() => {
    if (original === undefined) delete process.env.BLOB_READ_WRITE_TOKEN;
    else process.env.BLOB_READ_WRITE_TOKEN = original;
  });

  it("keeps files in the database until file storage is connected", () => {
    delete process.env.BLOB_READ_WRITE_TOKEN;
    expect(storageDriver()).toBe("database");
  });

  it("uses file storage once its token is set", () => {
    process.env.BLOB_READ_WRITE_TOKEN = "token";
    expect(storageDriver()).toBe("blob");
  });
});

describe("formatBytes", () => {
  it("reads naturally at each size", () => {
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(184_000)).toBe("180 KB");
    expect(formatBytes(1_300_000)).toBe("1.2 MB");
  });
});

describe("isPdf", () => {
  it("goes by the file's first bytes, not its name", () => {
    expect(isPdf(Buffer.from("%PDF-1.7\n"))).toBe(true);
    expect(isPdf(Buffer.from("<script>alert(1)</script>"))).toBe(false);
    expect(isPdf(Buffer.from("%PDF"))).toBe(false);
    expect(isPdf(Buffer.from([]))).toBe(false);
  });
});
