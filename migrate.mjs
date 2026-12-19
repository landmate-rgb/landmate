import fs from 'node:fs';
import path from 'node:path';
import { XMLParser } from 'fast-xml-parser';
import TurndownService from 'turndown';
import sharp from 'sharp';

const xmlFiles = fs.readdirSync('.').filter(f => f.endsWith('.xml'));
if (xmlFiles.length === 0) {
  console.error('No se encontró ningún archivo .xml en esta carpeta.');
  process.exit(1);
}
const xmlFile = xmlFiles[0];
console.log(`Leyendo archivo: ${xmlFile}...`);

const xmlData = fs.readFileSync(xmlFile, 'utf-8');
const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  removeNSPrefix: true
});
const parsed = parser.parse(xmlData);
const channel = parsed.rss.channel;
const items = Array.isArray(channel.item) ? channel.item : [channel.item];

const posts = items.filter(i => ['post', 'page'].includes(i.post_type) && ['publish', 'future', 'draft'].includes(i.status));
console.log(`Encontrados ${posts.length} elementos (entradas, programadas, borradores y páginas).`);

fs.mkdirSync('src/content/blog', { recursive: true });
fs.mkdirSync('src/pages', { recursive: true });
fs.mkdirSync('public/uploads', { recursive: true });

const turndown = new TurndownService({ headingStyle: 'atx', codeBlockStyle: 'fenced' });
const allCategories = new Set();
const allTags = new Set();
const downloadedUrls = new Map();

function slugify(str, fallback) {
  if (!str) return fallback;
  return String(str)
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || fallback;
}

async function processMedia(text) {
  if (!text) return '';
  const urlRegex = /https?:\/\/[^\s"'()<>]+wordpress\.com[^\s"'()<>]*\.(jpg|jpeg|png|gif|pdf|zip)(\?[^\s"'()<>]*)?/gi;
  const matches = [...new Set(text.match(urlRegex) || [])];
  let updated = text;

  for (const rawUrl of matches) {
    const cleanUrl = rawUrl.split('?')[0];
    if (downloadedUrls.has(cleanUrl)) {
      updated = updated.split(rawUrl).join(downloadedUrls.get(cleanUrl));
      continue;
    }
    try {
      const urlObj = new URL(cleanUrl);
      const parts = urlObj.pathname.split('/').filter(Boolean);
      const yearIdx = parts.findIndex(p => /^20\d{2}$/.test(p));
      const year = yearIdx !== -1 ? parts[yearIdx] : 'otros';
      const month = (yearIdx !== -1 && parts[yearIdx + 1] && /^\d{2}$/.test(parts[yearIdx + 1])) ? parts[yearIdx + 1] : '00';
      const origName = decodeURIComponent(parts[parts.length - 1]);
      const ext = path.extname(origName).toLowerCase();
      const baseName = path.basename(origName, path.extname(origName));

      const relDir = path.posix.join('/uploads', year, month);
      const absDir = path.join('public', 'uploads', year, month);
      fs.mkdirSync(absDir, { recursive: true });

      const res = await fetch(rawUrl);
      if (!res.ok) continue;
      const buffer = Buffer.from(await res.arrayBuffer());

      let finalName = origName;
      if (['.jpg', '.jpeg', '.png'].includes(ext)) {
        finalName = `${baseName}.webp`;
        await sharp(buffer).webp({ quality: 82 }).toFile(path.join(absDir, finalName));
      } else {
        fs.writeFileSync(path.join(absDir, finalName), buffer);
      }

      const localPath = path.posix.join(relDir, finalName);
      downloadedUrls.set(cleanUrl, localPath);
      updated = updated.split(rawUrl).join(localPath);
    } catch {
      // Mantiene URL si falla la descarga remota
    }
  }
  return updated;
}

const usedSlugs = new Set();

for (let idx = 0; idx < posts.length; idx++) {
  const item = posts[idx];
  process.stdout.write(`\rProcesando ${idx + 1}/${posts.length}...`);

  const title = String(item.title || 'Sin título').replace(/"/g, '\\"');
  const rawDate = item.post_date && item.post_date !== '0000-00-00 00:00:00' ? item.post_date : (item.pubDate || new Date().toISOString());
  const dateObj = new Date(rawDate.replace(' ', 'T') + 'Z');
  const isoDate = isNaN(dateObj.getTime()) ? new Date().toISOString() : dateObj.toISOString();
  const isDraft = item.status === 'draft';

  let slug = slugify(item.post_name || item.title, `entrada-${idx + 1}`);
  if (usedSlugs.has(slug)) slug = `${slug}-${idx + 1}`;
  usedSlugs.add(slug);

  const cats = [];
  const tags = [];
  if (item.category) {
    const catList = Array.isArray(item.category) ? item.category : [item.category];
    for (const c of catList) {
      const name = typeof c === 'object' ? c['#text'] : c;
      const domain = typeof c === 'object' ? c['@_domain'] : 'category';
      if (!name || name === 'Sin categoría') continue;
      if (domain === 'post_tag') {
        tags.push(String(name));
        allTags.add(String(name));
      } else {
        cats.push(String(name));
        allCategories.add(String(name));
      }
    }
  }

  const archivedComments = [];
  if (item.comment) {
    const cList = Array.isArray(item.comment) ? item.comment : [item.comment];
    for (const c of cList) {
      if (String(c.comment_approved) === '1' && (!c.comment_type || c.comment_type === 'comment')) {
        archivedComments.push({
          author: String(c.comment_author || 'Anónimo'),
          date: String(c.comment_date || ''),
          content: String(c.comment_content || '').trim()
        });
      }
    }
  }

  const rawHtml = String(item.encoded || '');
  let mdBody = turndown.turndown(rawHtml);
  mdBody = await processMedia(mdBody);

  if (item.post_type === 'page') {
    const pageContent = `---\nimport BaseLayout from '../layouts/BaseLayout.astro';\n---\n<BaseLayout title="${title}">\n  <article class="post-card">\n    <h1>${title}</h1>\n    <div class="prose">\n${mdBody}\n    </div>\n  </article>\n</BaseLayout>\n`;
    fs.writeFileSync(path.join('src/pages', `${slug}.astro`), pageContent);
  } else {
    const fm = [
      '---',
      `title: "${title}"`,
      `pubDate: ${isoDate}`,
      `draft: ${isDraft}`,
      `categories: ${JSON.stringify(cats)}`,
      `tags: ${JSON.stringify(tags)}`,
      `comments: ${JSON.stringify(archivedComments)}`,
      '---',
      '',
      mdBody
    ].join('\n');
    fs.writeFileSync(path.join('src/content/blog', `${slug}.md`), fm);
  }
}

console.log('\nGenerando esquema src/content/config.ts y plantilla-entrada.md...');

const catEnum = allCategories.size > 0
  ? `z.enum(${JSON.stringify([...allCategories].sort())})`
  : 'z.string()';
const tagEnum = allTags.size > 0
  ? `z.enum(${JSON.stringify([...allTags].sort())})`
  : 'z.string()';

const configTs = `import { defineCollection, z } from 'astro:content';

const blog = defineCollection({
  type: 'content',
  schema: z.object({
    title: z.string(),
    pubDate: z.coerce.date(),
    draft: z.boolean().default(false),
    categories: z.array(${catEnum}).default([]),
    tags: z.array(${tagEnum}).default([]),
    comments: z.array(z.object({
      author: z.string(),
      date: z.string(),
      content: z.string(),
    })).default([]),
  }),
});

export const collections = { blog };
`;
fs.writeFileSync('src/content/config.ts', configTs);

const templateMd = `---
title: "Título de la nueva entrada"
pubDate: 2026-12-19
draft: false
categories: [""]
tags: [""]
---

Escribe aquí el contenido de tu entrada en Markdown.
`;
fs.writeFileSync('plantilla-entrada.md', templateMd);
console.log('¡Migración completada con éxito!');
