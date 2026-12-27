import assert from "node:assert/strict";
import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, mock, test } from "node:test";
import { strToU8, zipSync } from "fflate";
import { businessConfig } from "../../../../src/config/businessConfig.js";
import { onTimeConfig } from "../../../../src/config/sources/onTimeConfig.js";
import { downloadOnTimeMonths } from "../../../../src/etl/extract/bts/downloadOnTimeMonths.js";

const FORM_PAGE = `
    <input type="hidden" name="__VIEWSTATE" value="state" />
    <input type="hidden" name="__VIEWSTATEGENERATOR" value="generator" />
    <input type="hidden" name="__EVENTVALIDATION" value="validation" />
`;
const VALID_ZIP = zipSync({ [onTimeConfig.csvFileName]: strToU8("ORIGIN\nSFO\n") });

describe("downloadOnTimeMonths", () => {
    const originalDir = onTimeConfig.rawDir;
    const originalMonths = businessConfig.onTimeMonths;
    let requestedMonths: string[];

    // Every test uses an empty temporary folder and three months. The fake BTS
    // returns a valid ZIP file for every month except April, which fails.
    beforeEach(async () => {
        onTimeConfig.rawDir = await mkdtemp(path.join(tmpdir(), "on-time-test-"));
        businessConfig.onTimeMonths = ["2026-01", "2026-02", "2026-03"];
        requestedMonths = [];
        mock.method(console, "log", () => {});
        mock.method(globalThis, "fetch", async (_url: unknown, options?: RequestInit) => {
            if (options?.method !== "POST") {
                return new Response(FORM_PAGE);
            }
            const form = new URLSearchParams(String(options.body));
            const month = form.get("cboPeriod") ?? "";
            requestedMonths.push(month);
            if (month === "4") {
                return new Response("Server error", { status: 500 });
            }
            return new Response(VALID_ZIP, { headers: { "Content-Type": "application/zip" } });
        });
    });

    afterEach(async () => {
        mock.restoreAll();
        await rm(onTimeConfig.rawDir, { recursive: true });
        onTimeConfig.rawDir = originalDir;
        businessConfig.onTimeMonths = originalMonths;
    });

    test("downloads every month once and saves one file per month", async () => {
        await downloadOnTimeMonths();

        assert.deepEqual(requestedMonths.sort(), ["1", "2", "3"]);
        const savedFiles = await readdir(onTimeConfig.rawDir);
        assert.deepEqual(savedFiles.sort(), ["2026-01.zip", "2026-02.zip", "2026-03.zip"]);
    });

    test("skips a valid file and replaces a damaged one", async () => {
        const damagedFile = path.join(onTimeConfig.rawDir, "2026-02.zip");
        await writeFile(path.join(onTimeConfig.rawDir, "2026-01.zip"), VALID_ZIP);
        await writeFile(damagedFile, VALID_ZIP.slice(0, 20));

        await downloadOnTimeMonths();

        assert.deepEqual(requestedMonths.sort(), ["2", "3"]);
        assert.deepEqual(new Uint8Array(await readFile(damagedFile)), VALID_ZIP);
    });

    test("saves the other months when one fails, and names the failed month", async () => {
        businessConfig.onTimeMonths = ["2026-04", "2026-05"];

        await assert.rejects(downloadOnTimeMonths(), /2026-04: .*HTTP 500/);

        assert.deepEqual(await readdir(onTimeConfig.rawDir), ["2026-05.zip"]);
    });
});
