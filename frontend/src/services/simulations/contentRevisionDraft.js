const key=(studentId,publicId,school=false)=>studentId&&publicId?"vestibule.content-draft:"+ (school?"school":"personal")+":"+encodeURIComponent(studentId)+":"+encodeURIComponent(publicId):null;
export function readRevisionDraft(k){try{if(!k)return null;const d=JSON.parse(sessionStorage.getItem(k)||"null");return d&&typeof d.revisionId==="string"&&typeof d.token==="string"&&typeof d.startedAt==="string"&&d.answers&&typeof d.answers==="object"&&!Array.isArray(d.answers)?d:null;}catch{return null;}}
export function revisionHeaders(k){const draft=readRevisionDraft(k);return draft?{"X-Content-Revision-Token":draft.token}:{};}
export function writeRevisionDraft(k,d){try{if(k&&d?.token&&d?.revisionId&&d?.startedAt)sessionStorage.setItem(k,JSON.stringify(d));}catch{/* unavailable */}}
export function clearRevisionDraft(k){try{if(k)sessionStorage.removeItem(k);}catch{/* unavailable */}}
export {key as revisionDraftKey};
