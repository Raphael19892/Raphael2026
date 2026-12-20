// מייצר את כל האייקונים של רגע מתוך ציור אחד: שמש חצי זורחת מעל הים, ושלושה פסי השתקפות.
// הרצה: node tools/icons.js (צריך Playwright עם Chromium)
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SKY = '#154E58', SEA = '#0A2B31', SUN = '#FF8A4C';

// scale מקטין את הציור סביב המרכז (לאייקונים שהמערכת חותכת לעיגול), rounded מעגל פינות.
function svg({ scale = 1, rounded = 0 } = {}) {
  const c = 256, s = scale;
  const X = (x) => +(c + (x - c) * s).toFixed(2);
  const Y = (y) => +(c + (y - c) * s).toFixed(2);
  const horizon = Y(300);
  const line = (x, y, w, h, o) =>
    `<rect x="${X(x)}" y="${Y(y)}" width="${+(w * s).toFixed(2)}" height="${+(h * s).toFixed(2)}" rx="${+(h * s / 2).toFixed(2)}" fill="${SUN}" opacity="${o}"/>`;
  const clip = rounded ? `<clipPath id="r"><rect width="512" height="512" rx="${rounded}"/></clipPath>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${clip}` +
    `<g${rounded ? ' clip-path="url(#r)"' : ''}>` +
    `<rect width="512" height="512" fill="${SKY}"/>` +
    `<circle cx="256" cy="${horizon}" r="${+(112 * s).toFixed(2)}" fill="${SUN}"/>` +
    `<rect y="${horizon}" width="512" height="${+(512 - horizon).toFixed(2)}" fill="${SEA}"/>` +
    line(166, 336, 180, 14, 0.8) + line(204, 370, 104, 12, 0.5) + line(234, 400, 44, 10, 0.3) +
    `</g></svg>\n`;
}

async function main() {
  const icons = path.join(ROOT, 'icons');
  fs.mkdirSync(icons, { recursive: true });
  fs.writeFileSync(path.join(icons, 'icon.svg'), svg({ rounded: 112 }));

  const browser = await chromium.launch();
  const page = await browser.newPage();
  async function png(file, size, opts) {
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(`<html><body style="margin:0;background:transparent">` +
      svg(opts).replace('<svg ', `<svg width="${size}" height="${size}" `) + `</body></html>`);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    await page.screenshot({ path: file, omitBackground: true });
  }

  // אתר ואפליקציית רשת
  await png(path.join(icons, 'icon-192.png'), 192, {});
  await png(path.join(icons, 'icon-512.png'), 512, {});
  await png(path.join(icons, 'icon-maskable-512.png'), 512, { scale: 0.8 });
  await png(path.join(icons, 'apple-touch-icon.png'), 180, {});

  // אנדרואיד: אייקון רגיל (פינות מעוגלות) ושכבת רקע לאייקון מסתגל (108dp, הציור בתוך האזור הבטוח)
  const dens = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
  for (const [d, k] of Object.entries(dens)) {
    const res = path.join(ROOT, 'android', 'res', 'mipmap-' + d);
    await png(path.join(res, 'ic_launcher.png'), Math.round(48 * k), { rounded: 104 });
    await png(path.join(res, 'ic_launcher_bg.png'), Math.round(108 * k), { scale: 0.62 });
  }
  await browser.close();
  console.log('icons written');
}

main().catch((e) => { console.error(e); process.exit(1); });
