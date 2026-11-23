import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { processPhoto, sniffImage } from "../images";

const make = (width: number, height: number, format: "jpeg" | "png" | "webp") =>
  sharp({ create: { width, height, channels: 3, background: { r: 200, g: 30, b: 40 } } })[format]().toBuffer();

describe("sniffImage", () => {
  it("recognises real JPEG, PNG and WebP files by their first bytes", async () => {
    expect(sniffImage(await make(10, 10, "jpeg"))).toBe("jpeg");
    expect(sniffImage(await make(10, 10, "png"))).toBe("png");
    expect(sniffImage(await make(10, 10, "webp"))).toBe("webp");
  });

  it("rejects anything else, whatever it is called", () => {
    expect(sniffImage(Buffer.from("<svg onload=alert(1)></svg>"))).toBeNull();
    expect(sniffImage(Buffer.from("<html><script>alert(1)</script>"))).toBeNull();
    expect(sniffImage(Buffer.from("GIF89a"))).toBeNull();
    expect(sniffImage(Buffer.from([]))).toBeNull();
    expect(sniffImage(Buffer.from("RIFF1234WAVE"))).toBeNull();
  });
});

describe("processPhoto", () => {
  it("scales a large photo down to 1600px on its longest side, as WebP", async () => {
    const photo = await processPhoto(await make(4000, 3000, "jpeg"));
    expect(photo.mimeType).toBe("image/webp");
    expect([photo.width, photo.height]).toEqual([1600, 1200]);
    expect(sniffImage(photo.data)).toBe("webp");
  });

  it("never enlarges a small photo", async () => {
    const photo = await processPhoto(await make(640, 480, "png"));
    expect([photo.width, photo.height]).toEqual([640, 480]);
  });

  it("drops the camera's location and other attached details", async () => {
    const withExif = await sharp({ create: { width: 50, height: 50, channels: 3, background: "#fff" } })
      .withExif({ IFD0: { Copyright: "secret-owner" }, IFD3: { GPSLatitudeRef: "N", GPSLatitude: "6/1 27/1 0/1" } })
      .jpeg()
      .toBuffer();
    expect((await sharp(withExif).metadata()).exif).toBeDefined();
    const photo = await processPhoto(withExif);
    expect((await sharp(photo.data).metadata()).exif).toBeUndefined();
  });

  it("refuses a file that only pretends to be an image", async () => {
    const fake = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.from("not really a jpeg at all")]);
    await expect(processPhoto(fake)).rejects.toThrow();
  });
});
