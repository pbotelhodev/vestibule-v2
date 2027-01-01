export const adFileTypes=Object.freeze(["image/png","image/jpeg","image/webp","video/mp4","video/webm"]);
export const adMaxBytes=type=>(type?.startsWith("image/")?5:12)*1024*1024;
export const isAdRatio16by9=(width,height)=>Number.isFinite(width)&&Number.isFinite(height)&&width>0&&height>0&&Math.abs(width/height-16/9)<0.015;
export const adDimensions=event=>{
 const el=event.currentTarget;
 const width=el.videoWidth||el.naturalWidth||0,height=el.videoHeight||el.naturalHeight||0;
 return {width,height};
};
export function safeAdvertisingDestination(value){
 try{
  const url=new URL(value),host=url.hostname.toLowerCase().replace(/\.$/,"");
  if(url.protocol!=="https:"||url.username||url.password||url.port||!host.includes(".")||host.startsWith("[")||/^[\d.]+$/.test(host)||/(?:^|\.)(?:localhost|local|internal|invalid|test|example|onion|home|lan)$/.test(host)||!/^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(host))return null;
  url.hostname=host;return url;
 }catch{return null;}
}
