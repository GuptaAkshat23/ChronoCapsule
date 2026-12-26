import { signUploads } from "./api";
import { getDisplayUrl, getMediaType, uploadFiles } from "./media";

jest.mock("./api", () => ({ signUploads: jest.fn() }));

const BASE = "https://res.cloudinary.com/demo";

test("recognises the media type", () => {
  expect(getMediaType(`${BASE}/image/upload/v1/a.jpg`)).toBe("image");
  expect(getMediaType(`${BASE}/video/upload/v1/a.mov`)).toBe("video");
  expect(getMediaType(`${BASE}/image/upload/v1/a.pdf`)).toBe("pdf");
  expect(getMediaType(`${BASE}/raw/upload/v1/a.zip`)).toBe("unknown");
});

test("asks Cloudinary for formats that browsers can show", () => {
  expect(getDisplayUrl(`${BASE}/video/upload/v1/a.mov`)).toBe(`${BASE}/video/upload/v1/a.mp4`);
  expect(getDisplayUrl(`${BASE}/image/upload/v1/a.heic`)).toBe(`${BASE}/image/upload/v1/a.jpg`);
  expect(getDisplayUrl(`${BASE}/image/upload/v1/a.png`)).toBe(`${BASE}/image/upload/v1/a.png`);
});

describe("uploads", () => {
  const realFetch = global.fetch;
  afterEach(() => { global.fetch = realFetch; });

  beforeEach(() => signUploads.mockImplementation(async (count) =>
    Array.from({ length: count }, (_, i) => ({ public_id: `name-${i}`, signature: `proof-${i}` }))));

  const file = (name) => new File(["x"], name);
  const respondWith = (ok, body) => { global.fetch = jest.fn(async () => ({ ok, json: async () => body })); };

  test("go to the endpoint that accepts videos", async () => {
    respondWith(true, { secure_url: "https://x/a.mp4", resource_type: "video", public_id: "folder/a" });
    await expect(uploadFiles([file("a.mp4")])).resolves.toEqual([{ url: "https://x/a.mp4", id: "video/folder/a" }]);
    expect(global.fetch.mock.calls[0][0]).toMatch(/\/auto\/upload$/);
  });

  test("carry one signature each", async () => {
    respondWith(true, { secure_url: "https://x/a.jpg", resource_type: "image", public_id: "a" });
    await uploadFiles([file("a.jpg"), file("b.jpg")]);
    const sent = global.fetch.mock.calls.map(([, { body }]) => [body.get("file").name, body.get("public_id"), body.get("signature")]);
    expect(sent).toEqual([["a.jpg", "name-0", "proof-0"], ["b.jpg", "name-1", "proof-1"]]);
    expect(global.fetch.mock.calls[0][1].body.has("upload_preset")).toBe(false);
  });

  test("ask for no signature without files", async () => {
    signUploads.mockClear();
    await expect(uploadFiles([])).resolves.toEqual([]);
    expect(signUploads).not.toHaveBeenCalled();
  });

  test("report the file that failed instead of dropping it", async () => {
    jest.spyOn(console, "error").mockImplementation(() => {});
    respondWith(false, { error: { message: "File size too large" } });
    await expect(uploadFiles([file("party.mp4")])).rejects.toThrow(/party\.mp4/);
  });
});
