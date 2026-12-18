import test from "node:test";
import assert from "node:assert/strict";
import { youtubeEmbedUrl } from "../shared/youtube.js";

test("YouTube links produce a fixed privacy-enhanced player URL", () => {
  const expected = "https://www.youtube-nocookie.com/embed/M7lc1UVf-VE?playsinline=1";
  for (const url of [
    "https://www.youtube.com/watch?v=M7lc1UVf-VE&list=ignored",
    "https://youtu.be/M7lc1UVf-VE?t=20",
    "https://m.youtube.com/shorts/M7lc1UVf-VE",
    "https://youtube.com/live/M7lc1UVf-VE",
    "https://www.youtube-nocookie.com/embed/M7lc1UVf-VE",
  ]) assert.equal(youtubeEmbedUrl(url), expected);
  for (const url of [
    "https://youtube.com.example.test/watch?v=M7lc1UVf-VE",
    "https://example.test/watch?v=M7lc1UVf-VE",
    "https://www.youtube.com/watch?v=invalid",
    "http://www.youtube.com/watch?v=M7lc1UVf-VE",
    "javascript:alert(1)",
    "https://user@www.youtube.com/watch?v=M7lc1UVf-VE",
  ]) assert.equal(youtubeEmbedUrl(url), null);
});
