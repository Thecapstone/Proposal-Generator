import "server-only";
import { readFileSync } from "node:fs";
import path from "node:path";
import PDFDocument from "pdfkit";
import { hasHeading, isCover, type Section } from "@/lib/review";

const fontFile = (name: string) => readFileSync(path.join(process.cwd(), "node_modules/dejavu-fonts-ttf/ttf", name));

// Ligatures (ff, fi) come out as missing letters when text is copied from the PDF.
const plain = { features: { liga: false } as unknown as PDFKit.Mixins.OpenTypeFeatures[] };

export class UnsupportedCharacters extends Error {}

export function buildPdf(title: string, reference: string, company: string, heading: string[], sections: Section[]): Promise<Buffer> {
  const doc = new PDFDocument({ size: "A4", margin: 60, bufferPages: true, info: { Title: title } });
  doc.registerFont("regular", fontFile("DejaVuSans.ttf"));
  doc.registerFont("bold", fontFile("DejaVuSans-Bold.ttf"));

  // Fail loudly rather than print blank boxes (the font has no Chinese, Japanese or Korean, or emoji).
  doc.font("regular");
  const font = (doc as unknown as { _font: { font: { hasGlyphForCodePoint(code: number): boolean } } })._font.font;
  const text = sections.map((s) => s.title + s.content).join("") + title + company + heading.join("");
  const missing = [...new Set(text)].filter((c) => !/\s/.test(c) && !font.hasGlyphForCodePoint(c.codePointAt(0)!));
  if (missing.length) throw new UnsupportedCharacters(`The PDF cannot show these characters: ${missing.slice(0, 10).join(" ")}. Edit them and approve again.`);

  const chunks: Buffer[] = [];
  doc.on("data", (chunk: Buffer) => chunks.push(chunk));
  const finished = new Promise<Buffer>((resolve, reject) => {
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });

  if (company) {
    doc.font("bold").fontSize(10).fillColor("#1f527f").text(company.toUpperCase(), plain);
    doc.moveDown(1.5);
  }

  doc.font("bold").fontSize(15).fillColor("#142a43");
  for (const line of heading) doc.text(line, { ...plain, align: "center", lineGap: 4 });
  doc.moveDown(1.5);

  for (const section of sections.filter((s) => !isCover(s.section_key))) {
    if (hasHeading(section.section_key)) {
      if (doc.y > doc.page.height - 160) doc.addPage(); // keep a heading with its text
      doc.font("bold").fontSize(14).fillColor("#142a43").text(section.title, plain);
      doc.moveDown(0.4);
    }
    doc.font("regular").fontSize(10.5).fillColor("#17253a");
    for (const line of section.content.replace(/\r/g, "").split("\n")) {
      const clean = line.replace(/\*\*|^#{1,6}\s+/g, "");
      const bullet = clean.match(/^\s*[-*•]\s+(.*)/);
      if (!clean.trim()) doc.moveDown(0.5);
      else if (bullet) doc.text(`•  ${bullet[1]}`, { ...plain, indent: 8, lineGap: 3 });
      else doc.text(clean, { ...plain, lineGap: 3 });
    }
    doc.moveDown(1.2);
  }

  const { start, count } = doc.bufferedPageRange();
  for (let i = start; i < start + count; i++) {
    doc.switchToPage(i);
    doc.page.margins.bottom = 0; // otherwise writing in the margin adds a page
    doc.font("regular").fontSize(8).fillColor("#74849a")
      .text(`${reference}  ·  Page ${i + 1} of ${count}`, 60, doc.page.height - 36, { ...plain, lineBreak: false });
  }
  doc.end();
  return finished;
}
