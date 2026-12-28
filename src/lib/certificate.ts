import { PDFDocument, StandardFonts, rgb, type PDFFont } from "pdf-lib";

export type CertificateData = {
  certificateId: string;
  studentName: string;
  studentEmail: string;
  examTitle: string;
  categoryName?: string | null;
  score: number;
  maxScore: number;
  percentage: number;
  issuedAt: Date;
  durationMinutes?: number;
};

const BRAND = rgb(0.42, 0.33, 1);
const ACCENT = rgb(0.09, 0.78, 0.86);
const INK = rgb(0.09, 0.11, 0.2);
const MUTED = rgb(0.42, 0.46, 0.58);

export async function buildCertificatePdf(data: CertificateData): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([842, 595]); // A4 landscape
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const italic = await pdf.embedFont(StandardFonts.TimesRomanItalic);

  const { width, height } = page.getSize();

  // Background
  page.drawRectangle({ x: 0, y: 0, width, height, color: rgb(0.99, 0.99, 1) });
  page.drawRectangle({ x: 0, y: height - 118, width, height: 118, color: rgb(0.05, 0.07, 0.16) });
  page.drawRectangle({ x: 0, y: 0, width, height: 26, color: BRAND });

  // Decorative corner accents
  page.drawRectangle({ x: 24, y: 40, width: width - 48, height: height - 175, borderColor: BRAND, borderWidth: 1.4 });
  page.drawRectangle({ x: 30, y: 46, width: width - 60, height: height - 187, borderColor: ACCENT, borderWidth: 0.8, opacity: 0.6 });
  for (let i = 0; i < 7; i += 1) {
    page.drawCircle({
      x: 62 + i * 26,
      y: height - 60,
      size: 4,
      color: i % 2 === 0 ? ACCENT : BRAND,
      opacity: 0.85,
    });
  }

  const center = width / 2;
  const drawCentered = (
    text: string,
    y: number,
    size: number,
    font: PDFFont,
    color = INK,
  ) => {
    const textWidth = font.widthOfTextAtSize(text, size);
    page.drawText(text, { x: center - textWidth / 2, y, size, font, color });
  };

  drawCentered("EXAMIFY", height - 52, 26, bold, rgb(1, 1, 1));
  drawCentered("Smarter Exams. Better Outcomes.", height - 74, 11, regular, rgb(0.72, 0.76, 0.92));
  drawCentered("CERTIFICATE OF ACHIEVEMENT", height - 148, 20, bold, BRAND);
  drawCentered("This is to certify that", height - 180, 12, italic, MUTED);

  const name = data.studentName.length > 34 ? `${data.studentName.slice(0, 33)}…` : data.studentName;
  drawCentered(name, height - 226, 34, bold, INK);

  page.drawRectangle({ x: center - 150, y: height - 238, width: 300, height: 1.6, color: ACCENT });

  const bodyLine1 = `has successfully completed the examination`;
  drawCentered(bodyLine1, height - 266, 12, italic, MUTED);

  const title =
    data.examTitle.length > 58 ? `${data.examTitle.slice(0, 57)}…` : data.examTitle;
  drawCentered(`“${title}”`, height - 296, 18, bold, INK);

  drawCentered(
    `with a score of ${data.score}/${data.maxScore}  (${data.percentage}% · PASS)`,
    height - 330,
    13,
    regular,
    INK,
  );

  if (data.categoryName) {
    drawCentered(`Subject area: ${data.categoryName}`, height - 352, 11, regular, MUTED);
  }

  drawCentered(
    "Demonstrated proficiency across the assessed objectives of this examination programme.",
    height - 378,
    10.5,
    italic,
    MUTED,
  );

  // Meta blocks
  const metaY = 118;
  const rows: Array<[string, string]> = [
    ["CERTIFICATE ID", data.certificateId],
    ["ISSUED ON", data.issuedAt.toISOString().slice(0, 10)],
    ["SCORE", `${data.percentage}%`],
    ["STATUS", "CERTIFIED"],
  ];
  rows.forEach(([label, value], index) => {
    const x = 84 + index * 172;
    page.drawText(label, { x, y: metaY + 16, size: 8, font: bold, color: MUTED });
    page.drawText(value, { x, y: metaY, size: 12, font: bold, color: INK });
  });

  // Signature line
  page.drawLine({ start: { x: 560, y: 120 }, end: { x: 760, y: 120 }, thickness: 1, color: INK });
  page.drawText("Authorised Signatory", { x: 596, y: 104, size: 9, font: regular, color: MUTED });
  page.drawText("Examify Examination Board", { x: 566, y: 92, size: 8.5, font: regular, color: MUTED });

  page.drawText(
    `Verify this certificate at /verify with ID ${data.certificateId}`,
    { x: 84, y: 56, size: 8.5, font: regular, color: MUTED },
  );

  return pdf.save();
}
