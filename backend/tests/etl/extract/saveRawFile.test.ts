import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, test } from "node:test";
import { saveRawFile } from "../../../src/etl/extract/saveRawFile.js";

describe("saveRawFile", () => {
    let tempDir = "";

    beforeEach(async () => {
        const prefix = path.join(os.tmpdir(), "raw-store-test-");
        tempDir = await mkdtemp(prefix);
    });

    afterEach(async () => {
        await rm(tempDir, { recursive: true, force: true });
    });

    test("creates missing folders, saves the content and replaces it on the next save", async () => {
        const filePath = path.join(tempDir, "faa", "airports.json");

        await saveRawFile(filePath, "first");
        const firstSave = await readFile(filePath, "utf-8");
        await saveRawFile(filePath, "second");
        const secondSave = await readFile(filePath, "utf-8");

        assert.equal(firstSave, "first");
        assert.equal(secondSave, "second");
    });

    test("keeps the previous file when the write fails", async () => {
        const filePath = path.join(tempDir, "airports.json");
        await saveRawFile(filePath, "good data");

        // A folder at the temporary path makes the next write fail.
        await mkdir(`${filePath}.tmp`);

        await assert.rejects(saveRawFile(filePath, "new data"));
        const saved = await readFile(filePath, "utf-8");
        assert.equal(saved, "good data");
    });
});
