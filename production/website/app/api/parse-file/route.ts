import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_TEXT_CHARS = 24000;

export async function POST(req: NextRequest) {
  try {
    const form = await req.formData();
    const file = form.get("file");
    if (!file || !(file instanceof File)) {
      return NextResponse.json({ error: "No file uploaded." }, { status: 400 });
    }
    if (file.size > MAX_FILE_BYTES) {
      return NextResponse.json({ error: "File too large (max 10 MB)." }, { status: 413 });
    }

    const name = file.name || "document";
    const ext = name.split(".").pop()?.toLowerCase() || "";
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    let extracted = "";
    let kind = ext || "text";

    if (ext === "pdf") {
      kind = "pdf";
      const { PDFParse } = await import("pdf-parse");
      const parser = new PDFParse({ data: buffer });
      try {
        const result = await parser.getText();
        extracted = result?.text || "";
      } finally {
        await parser.destroy().catch(() => {});
      }
    } else if (ext === "docx") {
      kind = "docx";
      const mammoth = await import("mammoth");
      const result = await mammoth.extractRawText({ buffer });
      extracted = result?.value || "";
    } else if (ext === "xlsx" || ext === "xls") {
      kind = "spreadsheet";
      const XLSX = await import("xlsx");
      const wb = XLSX.read(buffer, { type: "buffer" });
      const sheets: string[] = [];
      for (const sheetName of wb.SheetNames.slice(0, 5)) {
        const csv = XLSX.utils.sheet_to_csv(wb.Sheets[sheetName]);
        sheets.push(`--- Sheet: ${sheetName} ---\n${csv}`);
      }
      extracted = sheets.join("\n\n");
    } else {
      extracted = buffer.toString("utf8");
    }

    const cleaned = extracted.replace(/\r\n/g, "\n").trim();
    if (!cleaned) {
      return NextResponse.json(
        { error: "Could not extract readable text from this file (it may be scanned images)." },
        { status: 422 },
      );
    }

    const truncated = cleaned.length > MAX_TEXT_CHARS;
    const content = cleaned.slice(0, MAX_TEXT_CHARS);

    return NextResponse.json({
      name,
      kind,
      chars: content.length,
      totalChars: cleaned.length,
      truncated,
      content,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to parse file." },
      { status: 500 },
    );
  }
}

