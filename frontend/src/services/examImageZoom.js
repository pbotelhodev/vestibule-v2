export function fitImageScale(naturalWidth,naturalHeight,viewportWidth,viewportHeight){
 if([naturalWidth,naturalHeight,viewportWidth,viewportHeight].some(v=>!Number.isFinite(v)||v<=0))return 1;
 return Math.min(1,viewportWidth/naturalWidth,viewportHeight/naturalHeight);
}
export function nextImageScale(scale,direction,fit){
 const floor=Math.min(1,fit);
 const ceiling=Math.max(4,fit);
 return Math.max(floor,Math.min(ceiling,scale*(direction>0?1.5:1/1.5)));
}