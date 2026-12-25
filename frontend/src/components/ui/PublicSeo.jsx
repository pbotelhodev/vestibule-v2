import { useEffect, useLayoutEffect } from "react";
import { useLocation } from "react-router-dom";
import { SITE_HOST, SOCIAL_IMAGE, publicPage, structuredData } from "../../services/publicSeo";

function setMeta(name,value,property=false) {
  const attr=property?"property":"name";
  const selector=`meta[${attr}="${name}"]`;
  let node=document.head.querySelector(selector);
  if(!value){node?.remove();return;}
  if(!node){node=document.createElement("meta");node.setAttribute(attr,name);document.head.append(node);}
  node.content=value;
}
export default function PublicSeo() {
  const {pathname}=useLocation();
  // The static brand screen exists only until the first real app commit.
  useLayoutEffect(()=>{document.getElementById("vestibule-boot")?.remove();},[]);
  useEffect(()=>{
    const page=window.location.hostname===SITE_HOST ? publicPage(pathname) : null;
    setMeta("robots",page?"index, follow, max-image-preview:large":"noindex, nofollow");
    setMeta("description",page?.description);
    if(page)document.title=page.title;
    let canonical=document.head.querySelector('link[rel="canonical"]');
    if(!page)canonical?.remove();
    else {
      if(!canonical){canonical=document.createElement("link");canonical.rel="canonical";document.head.append(canonical);}
      canonical.href=page.url;
    }
    const og={"og:type":"website","og:site_name":"Vestibule","og:locale":"pt_BR","og:url":page?.url,"og:title":page?.title,"og:description":page?.description,"og:image":SOCIAL_IMAGE,"og:image:width":"1200","og:image:height":"630","og:image:alt":"Vestibule: simulados, desempenho e evolução nos estudos."};
    for(const [name,value] of Object.entries(og))setMeta(name,page?value:null,true);
    const twitter={"twitter:card":"summary_large_image","twitter:title":page?.title,"twitter:description":page?.description,"twitter:image":SOCIAL_IMAGE};
    for(const [name,value] of Object.entries(twitter))setMeta(name,page?value:null);
    let schema=document.head.querySelector("#public-seo-schema");
    if(!page)schema?.remove();
    else {
      if(!schema){schema=document.createElement("script");schema.type="application/ld+json";schema.id="public-seo-schema";document.head.append(schema);}
      schema.textContent=JSON.stringify(structuredData(page));
    }
  },[pathname]);
  return null;
}
