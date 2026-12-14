import { levels } from "./assessment.js";
import { PDFDocument, rgb } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";

export async function makePDF(reports) {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  doc.setTitle("WebScope");
  const font = await doc.embedFont(
    await (await fetch("/inter.ttf")).arrayBuffer(),
    { subset: false },
  );
  const glyphs = new Set(font.getCharacterSet());
  const dark = rgb(0.025, 0.085, 0.068),
    teal = rgb(0, 0.4, 0.26),
    muted = rgb(0.28, 0.35, 0.42);
  let page, y;
  const clean = (value) =>
    Array.from(String(value ?? "—").replace(/\s+/g, " "), (ch) =>
      glyphs.has(ch.codePointAt(0)) ? ch : "?",
    ).join("");
  const text = (value, x, y, size = 10, color = dark) =>
    page.drawText(clean(value), { x, y, size, font, color });
  const white = rgb(1, 1, 1),
    pale = rgb(0.94, 0.97, 0.98),
    mint = rgb(0.0, 0.91, 0.62),
    line = rgb(0.87, 0.91, 0.93);
  const colors = [
    rgb(0.72, 0.19, 0.15),
    rgb(0.64, 0.35, 0.02),
    rgb(0.12, 0.36, 0.68),
  ];
  const rect = (x, y, width, height, color) =>
    page.drawRectangle({ x, y, width, height, color });
  let host = "",
    date = "",
    part = "";
  function next() {
    page = doc.addPage([595, 842]);
    y = 756;
    page.drawRectangle({ x: 0, y: 786, width: 595, height: 56, color: dark });
    rect(0, 784, 482, 2, mint);
    rect(482, 784, 113, 2, rgb(1, 0.71, 0.28));
    rect(38, 42, 519, 1, line);
    text(host, 38, 25, 8, muted);
    text(date, 431, 25, 8, muted);
    text(part, 178, 808, 10, white);
    text("WebScope", 38, 806, 19, rgb(0.32, 0.93, 0.8));
    text(
      String(doc.getPageCount()).padStart(2, "0"),
      530,
      808,
      11,
      rgb(1, 1, 1),
    );
  }
  function lines(value, width, size) {
    const result = [];
    let buf = "",
      w = 0;
    for (const ch of clean(value)) {
      const step = font.widthOfTextAtSize(ch, size);
      if (w + step > width) {
        const space = buf.lastIndexOf(" ");
        const split = space > buf.length / 2 ? space : buf.length;
        result.push(buf.slice(0, split));
        buf = buf.slice(split).trimStart();
        w = font.widthOfTextAtSize(buf, size);
      }
      buf += ch;
      w += step;
    }
    return [...result, buf];
  }
  function paragraph(content, x, width, sz = 9, color = muted) {
    for (const line of lines(content, width, sz)) {
      if (y < 64) next();
      text(line, x, y, sz, color);
      y -= sz + 5;
    }
  }
  const short = (value, n) =>
    String(value).length > n
      ? String(value).slice(0, n - 1) + "…"
      : String(value);
  function section(label) {
    if (y < 115) next();
    rect(38, y - 6, 519, 24, pale);
    rect(38, y - 6, 3, 24, teal);
    text(label, 49, y + 1, 11, teal);
    y -= 25;
  }
  for (const r of reports) {
    const t = (tr, en) => (r.en ? en : tr);
    const { score, weight, issues, groups, formula, criteria } = r.analysis;
    date = r.date;
    host = short(new URL(r.url).hostname, 56);
    part = t("Teknik analiz raporu", "Technical audit report");
    next();
    text(t("ANALİZ ÖZETİ", "REPORT SUMMARY"), 38, 741, 10, teal);
    text(short(host, 34), 38, 705, 21, dark);
    text(date, 38, 681, 10, muted);
    rect(418, 675, 139, 83, dark);
    text(t("Genel puan", "Overall score"), 432, 738, 10, white);
    text(String(score ?? "—"), 432, 701, 29, mint);
    text("/ 100", 501, 703, 11, white);
    const severity = levels(r.en);
    for (const [i, label] of severity.entries()) {
      const x = 38 + 177 * i;
      rect(x, 609, 165, 45, pale);
      rect(x, 609, 3, 45, colors[i]);
      text(
        issues.filter((v) => v.level === i).length,
        x + 12,
        624,
        17,
        colors[i],
      );
      text(label, x + 46, 625, 10, dark);
    }
    y = 565;
    section(
      t("Puan dağılımı", "Score breakdown") +
        "   ·   " +
        t("Kapsam ", "Coverage ") +
        weight +
        "/100",
    );
    for (const [x, label] of [
      [39, t("Kategori", "Category")],
      [215, t("Puan", "Points")],
      [302, t("Ağırlık", "Weight")],
      [388, t("Başarı", "Result")],
    ])
      text(label, x, y, 9, muted);
    y -= 26;
    for (const g of groups) {
      text(g.name, 39, y, 10);
      text(g.total ? g.points + " / " + g.total : "—", 215, y, 10, muted);
      text(String(g.weight), 302, y, 10);
      rect(388, y, 112, 6, line);
      if (g.score) rect(388, y, 1.12 * g.score, 6, teal);
      text(g.score === null ? "—" : g.score + "%", 516, y, 10);
      y -= 28;
    }
    y -= 8;
    paragraph(formula, 38, 515);
    y -= 5;
    paragraph(criteria, 38, 515);
    y -= 28;
    section(t("İlk adımlar", "First actions"));
    for (const x of issues.slice(0, 3)) {
      paragraph(x.name + "  ·  " + x.fix, 38, 516, 9, dark);
      y -= 6;
    }
    if (!issues.length)
      paragraph(
        t(
          "Uygulanan kontrollerde sorun bulunmadı.",
          "No issues in completed checks.",
        ),
        38,
        510,
      );
    y -= 8;
    paragraph(r.note, 38, 510, 8);
    if (issues.length) {
      part = t("Sorun merkezi", "Issue center");
      next();
      for (const [i, x] of issues.entries()) {
        const fields = [
          [t("Gözlem", "Evidence"), short(x.evidence, 320)],
          [t("Teknik açıklama", "Explanation"), x.technical],
          [t("Etki", "Impact"), x.impact],
          [t("Çözüm", "Action"), x.fix],
        ];
        const height =
          47 +
          fields.reduce((n, [, v]) => n + lines(v, 392, 9).length * 14 + 4, 0);
        if (y - height < 50) next();
        const color = colors[x.level];
        rect(38, y - 8, 519, 25, pale);
        rect(38, y - 8, 3, 25, color);
        text(String(i + 1).padStart(2, "0") + "   " + x.name, 50, y, 10, dark);
        text(x.severity, 470, y, 10, color);
        y -= 26;
        for (const [label, v] of fields) {
          text(label, 49, y, 9, muted);
          paragraph(v, 150, 392, 9, label === fields[3][0] ? teal : dark);
          y -= 4;
        }
        y -= 17;
      }
    }
    part = t("Ölçümler ve kanıtlar", "Measurements and evidence");
    next();
    paragraph(r.url, 38, 510, 10, dark);
    y -= 18;
    for (const [title, rows] of r.pages) {
      if (!rows.length) continue;
      if (rows.length <= 14 && y < rows.length * 20 + 93) next();
      section(title);
      for (const [key, value] of rows) {
        const a = lines(key, 155, 9),
          b = lines(value, 337, 9);
        const n = Math.max(a.length, b.length);
        if (y - n * 13 < 53 && n < 47) {
          next();
          section(title);
        }
        for (let i = 0; i < n; i++) {
          if (y < 59) {
            next();
            section(title);
          }
          text(a[i] || "", 40, y, 9, muted);
          text(b[i] || "", 208, y, 9);
          y -= 13;
        }
        rect(38, y + 6, 519, 0.45, line);
        y -= 7;
      }
      y -= 17;
    }
  }
  return doc.save();
}
