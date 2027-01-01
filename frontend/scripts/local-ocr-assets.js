import fs from "node:fs";
import path from "node:path";
import {createHash} from "node:crypto";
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
 ["por-README.md","@tesseract.js-data/por/README.md"],
 ["paddle/worker.js","@paddleocr/paddleocr-js/dist/assets/worker-entry-C9UNuyOJ.js"],
 ...["ort-wasm-simd-threaded.jsep.mjs","ort-wasm-simd-threaded.jsep.wasm"].map(n=>["paddle/"+n,"onnxruntime-web/dist/"+n]),
 ["paddle/opencv-LICENSE.txt","@techstark/opencv-js/LICENSE"]
]);
export function localOcrAssets(){
 return {
  name:"vestibule-local-ocr-assets",
  configureServer(server){
   server.middlewares.use((req,res,next)=>{
    const url=(req.url||"").split("?")[0];
    if(!url.startsWith("/ocr/"))return next();
    const item=url.slice(5),source=assets.get(item);
    if(!source)return next();
    res.setHeader("Content-Type",(/\.m?js$/.test(item))?"application/javascript; charset=utf-8":item.endsWith(".wasm")?"application/wasm":item.endsWith(".gz")?"application/octet-stream":"text/plain; charset=utf-8");
    fs.createReadStream(path.join(root,"node_modules",source)).on("error",()=>{res.statusCode=500;res.end();}).pipe(res);
   });
  },
  generateBundle(){for(const [name,expected] of [["PP-OCRv6_tiny_det.tar","ff6ab415b0a6e0c488550f2fb5d5046f1719848df220b2dc21b56402a65bc05d"],["PP-OCRv6_tiny_rec.tar","1e13b22717b1edd89d4cde4fda272b6c17d5b505c97c2baea99da1a3a2d54b29"]]){const actual=createHash("sha256").update(fs.readFileSync(path.join(root,"public/ocr/paddle",name))).digest("hex");if(actual!==expected)throw new Error("Modelo OCR com integridade inválida: "+name);}for(const [name,source] of assets)this.emitFile({type:"asset",fileName:"ocr/"+name,source:fs.readFileSync(path.join(root,"node_modules",source))});}
 };
}
