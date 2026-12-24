import { describe, expect, it } from "vitest";
import { parseDriveFileId } from "./drive-link.ts";

const id = "file-abc123_XYZ456";

describe("parseDriveFileId", () => {
	it("accepts a bare file ID, ignoring surrounding spaces", () => {
		expect(parseDriveFileId(id)).toBe(id);
		expect(parseDriveFileId(`  ${id}\n`)).toBe(id);
	});

	it("reads the ID from Drive file links", () => {
		expect(
			parseDriveFileId(`https://drive.google.com/file/d/${id}/view?usp=sharing`)
		).toBe(id);
		expect(parseDriveFileId(`https://drive.google.com/file/d/${id}`)).toBe(id);
		expect(
			parseDriveFileId(`https://drive.google.com/u/1/file/d/${id}/view`)
		).toBe(id);
	});

	it("reads the ID from open and uc links", () => {
		expect(parseDriveFileId(`https://drive.google.com/open?id=${id}`)).toBe(id);
		expect(
			parseDriveFileId(`https://drive.google.com/uc?id=${id}&export=download`)
		).toBe(id);
	});

	it("reads the ID from Docs, Sheets and Slides links", () => {
		for (const kind of ["document", "spreadsheets", "presentation"]) {
			expect(
				parseDriveFileId(`https://docs.google.com/${kind}/d/${id}/edit#gid=0`)
			).toBe(id);
		}
	});

	it("rejects anything else", () => {
		for (const input of [
			"",
			"short",
			"not a link at all",
			`http://drive.google.com/file/d/${id}/view`,
			`https://example.com/file/d/${id}/view`,
			"https://drive.google.com/drive/folders/folder-abc123456",
			"https://drive.google.com/open",
			"https://drive.google.com/open?id=bad id!",
			"https://drive.google.com/file/d/short/view",
		]) {
			expect(parseDriveFileId(input)).toBe(null);
		}
	});
});
