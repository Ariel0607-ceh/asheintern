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
  const mixed = [...blocks, { kind: "step", text: "Pack the order", media: [] }];
  assert.deepEqual(readSopBlocks(writeSopBlocks(mixed, () => null)), mixed);
});

test("formatted lists and moved text sections retain their boundaries and contents", () => {
  const blocks = [
    { kind: "step", text: "**Verify** the stock.\n\n- First item\n- *Second item*", media: ["12"] },
    { kind: "text", text: "## Notes\n\n1. Reference one\n2. Reference two", media: [] },
    { kind: "step", text: "Complete the report", media: [] },
  ];
  const content = writeSopBlocks(blocks, () => ({ attachment_id: 12, filename: "Photo" }));
  assert.deepEqual(readSopBlocks(content), blocks);
  assert.match(content, /\*\*Verify\*\* the stock\.\n\n   - First item/);
  const moved = [blocks[2], blocks[1], blocks[0]];
  assert.deepEqual(readSopBlocks(writeSopBlocks(moved, () => ({ attachment_id: 12, filename: "Photo" }))), moved);
});
