import test from "node:test";
import assert from "node:assert/strict";
import { readSopBlocks, writeSopBlocks } from "../shared/sop-builder.js";

test("existing numbered procedure retains individual attachment placement and supports reordering", () => {
  const content = "1. Inspect the package.\n\n   [Media: Photo](#sop-media-12)\n\n2. Watch the tutorial.\n\n   [Media: Video](#sop-media-15)";
  const blocks = readSopBlocks(content);
  assert.deepEqual(blocks.map(block => block.media), [["12"], ["15"]]);
  const files = { "12": { attachment_id: 12, filename: "Photo" }, "15": { attachment_id: 15, filename: "Video" } };
  assert.equal(writeSopBlocks(blocks, id => files[id]), content);
  assert.match(writeSopBlocks(blocks.reverse(), id => files[id]), /^1\. Watch the tutorial\.\n\n   \[Media: Video\]\(#sop-media-15\)/);
});

test("legacy Markdown remains a text section and new steps can be appended", () => {
  const content = "## Preparation\n\n- Check records\n- Confirm the order\n\n**Important**";
  const blocks = readSopBlocks(content);
  assert.deepEqual(blocks, [{ kind: "text", text: content, media: [] }]);
  assert.equal(writeSopBlocks([...blocks, { kind: "step", text: "Pack the order", media: [] }], () => null), `${content}\n\n1. Pack the order`);
});
