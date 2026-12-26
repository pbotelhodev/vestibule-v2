import {postAuthDestination} from "./checkout.js";

export const GOOGLE_FLOW_KEY="vestibule.google.flow";

export function hasGoogleCallback(search){
 const params=new URLSearchParams(search);
 return params.has("code")||params.has("error")||params.has("state");
}

export function readGoogleCallback(search,storage){
 if(!hasGoogleCallback(search))return null;
 const params=new URLSearchParams(search);
 let saved=null;
 try{saved=JSON.parse(storage.getItem(GOOGLE_FLOW_KEY));}catch{/* invalid storage */}
 return {saved,code:params.get("code"),state:params.get("state"),error:params.get("error")};
}

export function googleFlowContext(initial,mode,returnTo){
 return {
  signup:initial?.saved?.mode==="signup"||mode==="signup",
  destination:postAuthDestination(initial?.saved?.destination||returnTo),
 };
}
