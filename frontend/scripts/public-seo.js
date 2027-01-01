import { readFile, writeFile, mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { PUBLIC_PAGES, SITE_ORIGIN, SOCIAL_IMAGE, publicPage, structuredData } from "../src/services/publicSeo.js";

const esc = (value) => String(value).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
const meta = (name, value, property = false) => `<meta ${property ? "property" : "name"}="${name}" content="${esc(value)}" />`;
const pageHead = (page) => [
  `<title>${esc(page.title)}</title>`,
  meta("description", page.description),
  ...(page.path === "/" ? [meta("google-site-verification", "BYptt7NsK5AJ4e38KyjTFFh0qoCaat-aX9d52YfCHZk")] : []),
  meta("robots", "index, follow, max-image-preview:large"),
  `<link rel="canonical" href="${esc(page.url)}" />`,
  meta("og:type","website",true), meta("og:site_name","Vestibule",true), meta("og:locale","pt_BR",true),
  meta("og:url",page.url,true), meta("og:title",page.title,true), meta("og:description",page.description,true),
  meta("og:image",SOCIAL_IMAGE,true), meta("og:image:width","1200",true), meta("og:image:height","630",true), meta("og:image:alt","Vestibule: simulados, desempenho e evolução nos estudos.",true),
  meta("twitter:card","summary_large_image"), meta("twitter:title",page.title), meta("twitter:description",page.description), meta("twitter:image",SOCIAL_IMAGE),
  `<script type="application/ld+json" id="public-seo-schema">${JSON.stringify(structuredData(page)).replaceAll("<","\\u003c")}</script>`
].join("\n    ");
function fallback(page) {
  const links = Object.entries(PUBLIC_PAGES).map(([path,p]) => `<a href="${path}">${esc(p.label)}</a>`).join("");
  return `<main class="seo-static">
    <style>
      .seo-static{font-family:"Plus Jakarta Sans","Manrope",system-ui,sans-serif;color:#102b3b;line-height:1.6;background:#f8fcfb;min-height:100vh}
      .seo-static *{box-sizing:border-box}.seo-static a{color:#087e76;text-decoration:none}.seo-static a:hover{text-decoration:underline}
      .seo-static-header{display:flex;align-items:center;justify-content:space-between;gap:18px;flex-wrap:wrap;max-width:70rem;margin:auto;padding:18px 24px}
      .seo-static-logo{display:flex;align-items:center;gap:8px;font-size:21px;font-weight:800;letter-spacing:-.8px;color:#102b3b!important}
      .seo-static-logo img{width:36px;height:36px}.seo-static nav{display:flex;gap:14px;flex-wrap:wrap;font-weight:600;font-size:13px}
      .seo-static-hero{background:#073d3b;color:white;padding:clamp(32px,7vw,76px) 24px}.seo-static-hero>div{max-width:67rem;margin:auto}
      .seo-static h1{font-size:clamp(29px,5vw,52px);line-height:1.12;letter-spacing:-.035em;max-width:44rem;margin:0 0 18px;font-weight:800}
      .seo-static-hero p{max-width:42rem;color:#d9f7f1;font-size:clamp(14px,2vw,17px);margin:0}
      .seo-static-actions{display:flex;flex-wrap:wrap;gap:10px;margin-top:24px}.seo-static-actions a{font-weight:700;color:#073d3b;background:#9debdD;border-radius:12px;padding:10px 16px}.seo-static-actions a:nth-child(2){background:white}
      .seo-static-sections{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr));gap:16px;max-width:70rem;margin:auto;padding:30px 24px}
      .seo-static-sections section{background:white;border:1px solid #dce9e6;border-radius:20px;padding:22px}.seo-static-sections h2{font-size:20px;font-weight:750;margin:0 0 8px}.seo-static-sections p{font-size:14px;color:#475569;margin:0}
      .seo-static noscript{display:block;padding:12px 24px;text-align:center;font-size:13px;color:#475569}
    </style>
    <header class="seo-static-header"><a href="/" class="seo-static-logo" aria-label="Vestibule, início"><img src="/brand-icon.png" alt="" width="36" height="36">Vestibule</a><nav aria-label="Páginas públicas">${links}</nav></header>
    <article><div class="seo-static-hero"><div><h1>${esc(page.heading)}</h1><p>${esc(page.description)}</p><div class="seo-static-actions"><a href="/signup">Criar conta</a><a href="/login">Entrar</a><a href="/planos">Conhecer planos</a></div></div></div>
    <div class="seo-static-sections">${page.sections.map(([title,body]) => `<section><h2>${esc(title)}</h2><p>${esc(body)}</p></section>`).join("\n")}</div>
    </article><noscript>Ative o JavaScript para acessar a experiência interativa da plataforma.</noscript>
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
      const source = await readFile(index,"utf8");
      const bootLogo = await readFile(resolve(outDir,"boot-logo.png"));
      if (bootLogo.length > 16000) throw new Error("Logo de carregamento acima do limite de 16 KB.");
      // Embed the tiny exact logo in HTML so it needs no asset request.
      const template = source.replace('src="/boot-logo.png"','src="data:image/png;base64,'+bootLogo.toString("base64")+'"');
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
      const allowList = `${publicRules}\nAllow: /assets/\nAllow: /fonts/\nAllow: /brand-icon.png\nAllow: /og-vestibule.png\nAllow: /sitemap.xml\nAllow: /robots.txt\nAllow: /llms.txt\nDisallow: /\n`;
      await writeFile(resolve(outDir,"robots.txt"), `User-agent: Googlebot\nAllow: /\n\nUser-agent: OAI-SearchBot\n${allowList}\nUser-agent: GPTBot\nDisallow: /\n\nUser-agent: *\n${allowList}\nSitemap: ${SITE_ORIGIN}/sitemap.xml\n`);
      await writeFile(resolve(outDir,"robots-private.txt"),"User-agent: Googlebot\nAllow: /\n\nUser-agent: *\nDisallow: /\n");
      const entries=Object.keys(PUBLIC_PAGES).map(path=>{const p=publicPage(path);return `- [${p.label}](${p.url}): ${p.description}`;}).join("\n");
      await writeFile(resolve(outDir,"llms.txt"),`# Vestibule\n\n> Plataforma de simulados, acompanhamento de desempenho e preparação educacional para estudantes, escolas e cursinhos.\n\n## Informações públicas oficiais\n\n${entries}\n\nAs áreas autenticadas e os ambientes institucionais não fazem parte deste catálogo público.\n`);
    }
  };
}
