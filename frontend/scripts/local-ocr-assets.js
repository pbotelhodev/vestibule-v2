import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
const names=["tesseract-core-lstm.wasm.js","tesseract-core-simd-lstm.wasm.js","tesseract-core-relaxedsimd-lstm.wasm.js"];
const assets=new Map([
 ["worker.min.js","tesseract.js/dist/worker.min.js"],
 ["worker.min.js.LICENSE.txt","tesseract.js/dist/worker.min.js.LICENSE.txt"],
 ["tesseract-LICENSE.md","tesseract.js/LICENSE.md"],
 ...names.map(name=>[name,"tesseract.js-core/"+name]),
 ["core-LICENSE.txt","tesseract.js-core/LICENSE"],
 ["por.traineddata.gz","@tesseract.js-data/por/4.0.0_best_int/por.traineddata.gz"],
 ["por-README.md","@tesseract.js-data/por/README.md"]
]);
export function localOcrAssets(){
 return {
  name:"vestibule-local-ocr-assets",
  configureServer(server){
   server.middlewares.use((req,res,next)=>{
    const url=(req.url||"").split("?")[0];
    if(!url.startsWith("/ocr/"))return next();
    const item=url.slice(5),source=assets.get(item);
    if(!source){res.statusCode=404;res.end();return;}
    res.setHeader("Content-Type",item.endsWith(".js")?"application/javascript; charset=utf-8":item.endsWith(".gz")?"application/octet-stream":"text/plain; charset=utf-8");
    fs.createReadStream(path.join(root,"node_modules",source)).on("error",()=>{res.statusCode=500;res.end();}).pipe(res);
   });
  },
  generateBundle(){for(const [name,source] of assets)this.emitFile({type:"asset",fileName:"ocr/"+name,source:fs.readFileSync(path.join(root,"node_modules",source))});}
 };
}
