import { readFile, writeFile, mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { PUBLIC_PAGES, SITE_ORIGIN, SOCIAL_IMAGE, publicPage, structuredData } from "../src/services/publicSeo.js";

const esc = (value) => String(value).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
const meta = (name, value, property = false) => `<meta ${property ? "property" : "name"}="${name}" content="${esc(value)}" />`;
const pageHead = (page) => [
  `<title>${esc(page.title)}</title>`,
  meta("description", page.description),
  meta("robots", "index, follow, max-image-preview:large"),
  `<link rel="canonical" href="${esc(page.url)}" />`,
  meta("og:type","website",true), meta("og:site_name","Vestibule",true), meta("og:locale","pt_BR",true),
  meta("og:url",page.url,true), meta("og:title",page.title,true), meta("og:description",page.description,true),
  meta("og:image",SOCIAL_IMAGE,true), meta("og:image:width","1200",true), meta("og:image:height","630",true), meta("og:image:alt","Vestibule: simulados, desempenho e evolução nos estudos.",true),
  meta("twitter:card","summary_large_image"), meta("twitter:title",page.title), meta("twitter:description",page.description), meta("twitter:image",SOCIAL_IMAGE),
  `<script type="application/ld+json" id="public-seo-schema">${JSON.stringify(structuredData(page)).replaceAll("<","\\u003c")}</script>`
].join("\n    ");
function fallback(page) {
  const links = Object.entries(PUBLIC_PAGES).map(([path,p]) => `<a href="${path}">${esc(p.label)}</a>`).join(" · ");
  return `<main style="font-family:system-ui,sans-serif;max-width:58rem;margin:2rem auto;padding:1rem;color:#102b3b;line-height:1.65">
    <header><a href="/" aria-label="Vestibule, início"><img src="/brand-icon.png" alt="Vestibule" width="64" height="64"></a><nav aria-label="Páginas públicas">${links}</nav></header>
    <article><h1>${esc(page.heading)}</h1><p>${esc(page.description)}</p>
    ${page.sections.map(([title,body]) => `<section><h2>${esc(title)}</h2><p>${esc(body)}</p></section>`).join("\n")}
    </article><p><a href="/signup">Criar conta</a> · <a href="/login">Entrar</a> · <a href="/planos">Conhecer planos</a></p>
    <noscript>Ative o JavaScript para acessar a experiência interativa da plataforma.</noscript>
  </main>`;
}
const setHead = (html, head) => html.replace(/<title>[\s\S]*?<\/title>/, head);

export function publicSeoBuild() {
  let config;
  return {
    name:"vestibule-public-seo",
    apply:"build",
    configResolved(value) { config = value; },
    async closeBundle() {
      const outDir = resolve(config.root, config.build.outDir);
      const index = resolve(outDir,"index.html");
      const template = await readFile(index,"utf8");
      if (!template.includes('<div id="root"></div>')) throw new Error("SEO: raiz React não encontrada no HTML gerado");
      const shell = setHead(template,`<title>Vestibule</title>\n    ${meta("robots","noindex, nofollow")}`);
      await writeFile(resolve(outDir,"app-shell.html"),shell);
      await mkdir(resolve(outDir,"seo-pages"),{recursive:true});
      for (const path of Object.keys(PUBLIC_PAGES)) {
        const page = publicPage(path);
        const html = setHead(template,pageHead(page)).replace('<div id="root"></div>', `<div id="root">${fallback(page)}</div>`);
        const file = path === "/" ? index : resolve(outDir,"seo-pages",path.slice(1)+".html");
        await writeFile(file,html);
      }
      const urls = Object.keys(PUBLIC_PAGES).map(path=>`  <url><loc>${SITE_ORIGIN}${path}</loc></url>`).join("\n");
      await writeFile(resolve(outDir,"sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`);
      const publicRules = Object.keys(PUBLIC_PAGES).map(path=>`Allow: ${path}$`).join("\n");
      const allowList = `${publicRules}\nAllow: /assets/\nAllow: /brand-icon.png\nAllow: /og-vestibule.png\nAllow: /sitemap.xml\nAllow: /robots.txt\nAllow: /llms.txt\nDisallow: /\n`;
      await writeFile(resolve(outDir,"robots.txt"), `User-agent: Googlebot\nAllow: /\n\nUser-agent: OAI-SearchBot\n${allowList}\nUser-agent: GPTBot\nDisallow: /\n\nUser-agent: *\n${allowList}\nSitemap: ${SITE_ORIGIN}/sitemap.xml\n`);
      await writeFile(resolve(outDir,"robots-private.txt"),"User-agent: Googlebot\nAllow: /\n\nUser-agent: *\nDisallow: /\n");
      const entries=Object.keys(PUBLIC_PAGES).map(path=>{const p=publicPage(path);return `- [${p.label}](${p.url}): ${p.description}`;}).join("\n");
      await writeFile(resolve(outDir,"llms.txt"),`# Vestibule\n\n> Plataforma de simulados, acompanhamento de desempenho e preparação educacional para estudantes, escolas e cursinhos.\n\n## Informações públicas oficiais\n\n${entries}\n\nAs áreas autenticadas e os ambientes institucionais não fazem parte deste catálogo público.\n`);
    }
  };
}
