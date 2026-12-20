import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const mdFiles = fs.readdirSync('src/content/blog').filter(f => f.endsWith('.md'));
const wpRegex = /https?:\/\/[^\s"'()<>]+wordpress\.com[^\s"'()<>]+/gi;

for (const file of mdFiles) {
  const fullPath = path.join('src/content/blog', file);
  let content = fs.readFileSync(fullPath, 'utf-8');
  const matches = [...new Set(content.match(wpRegex) || [])];
  if (matches.length === 0) continue;

  const titleMatch = content.match(/^title:\s*"(.*)"/m);
  const title = titleMatch ? titleMatch[1] : file;
  let changed = false;

  for (const rawUrl of matches) {
    const cleanUrl = rawUrl.replace(/\\_/g, '_').split('?')[0];
    const urlObj = new URL(cleanUrl);
    const parts = urlObj.pathname.split('/').filter(Boolean);
    const yearIdx = parts.findIndex(p => /^20\d{2}$/.test(p));
    const year = yearIdx !== -1 ? parts[yearIdx] : 'otros';
    const month = (yearIdx !== -1 && parts[yearIdx + 1] && /^\d{2}$/.test(parts[yearIdx + 1])) ? parts[yearIdx + 1] : '00';
    const origName = decodeURIComponent(parts[parts.length - 1]);
    const ext = path.extname(origName).toLowerCase();
    const baseName = path.basename(origName, path.extname(origName));
    const isRaster = ['.jpg', '.jpeg', '.png', '.webp'].includes(ext);
    const finalName = isRaster ? `${baseName}.webp` : origName;

    const absDir = path.join('public/uploads', year, month);
    const absFile = path.join(absDir, finalName);
    const localPublicUrl = `/landmate/uploads/${year}/${month}/${finalName}`;

    let ok = fs.existsSync(absFile);
    if (!ok) {
      try {
        const res = await fetch(cleanUrl, {
          headers: { 'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) Chrome/124.0.0.0' }
        });
        if (res.ok) {
          fs.mkdirSync(absDir, { recursive: true });
          const buf = Buffer.from(await res.arrayBuffer());
          if (isRaster) await sharp(buf).webp({ quality: 82 }).toFile(absFile);
          else fs.writeFileSync(absFile, buf);
          ok = true;
          console.log(`✅ Descargado automáticamente: ${cleanUrl} -> ${absFile}`);
        }
      } catch {}
    }

    if (ok) {
      content = content.split(rawUrl).join(localPublicUrl);
      changed = true;
    } else {
      console.log(`\n❌ Pendiente manual:`);
      console.log(`   - Entrada: "${title}" (${file})`);
      console.log(`   - URL original: ${cleanUrl}`);
      console.log(`   - Guardar en:   ${absFile}`);
      content = content.split(rawUrl).join(localPublicUrl);
      changed = true;
    }
  }

  if (changed) fs.writeFileSync(fullPath, content);
}
