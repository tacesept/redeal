import sharp from "sharp";
import { expect, it } from "vitest";
import { maxImageBytes, prepareImage } from "../src/lib/storage/image";

it("decodes actual images and normalizes uploads to WebP", async () => {
  const image = await sharp({
    create: { width: 4, height: 4, channels: 3, background: "#174b38" },
  })
    .png()
    .toBuffer();
  const output = await prepareImage(
    new File([new Uint8Array(image)], "photo.png", { type: "image/png" }),
  );
  expect((await sharp(output!).metadata()).format).toBe("webp");
});

it("rejects forged content, SVG and oversized inputs", async () => {
  await expect(
    prepareImage(new File(["plain text"], "photo.jpg", { type: "image/jpeg" })),
  ).rejects.toThrow("valid JPEG");
  await expect(
    prepareImage(
      new File(
        ["<svg width='40' height='40' xmlns='http://www.w3.org/2000/svg'/>"],
        "photo.png",
        { type: "image/png" },
      ),
    ),
  ).rejects.toThrow("valid JPEG");
  await expect(
    prepareImage(new File([new Uint8Array(maxImageBytes + 1)], "photo.webp")),
  ).rejects.toThrow("2 MB");
});
