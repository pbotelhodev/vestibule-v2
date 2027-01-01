'use strict';
const {formatQuestionText}=require('./formatQuestionText');
// A title is removed only when it is an exact repeated prefix with a clear
// title boundary, not when the same words appear in a sentence.
function formatReferenceText(title,text){
  if(typeof text!=='string')return text;
  let body=text;
  if(typeof title==='string'&&title.trim()){
    const t=title.trim(), candidate=body.trimStart();
    if(candidate.startsWith(t)){
      const tail=candidate.slice(t.length);
      if(/^\s*[:—–]\s*\r?\n|^\s*\r?\n/.test(tail)){
        const rest=tail.replace(/^\s*[:—–]?\s*/,'');
        if(rest.trim())body=rest;
      }
    }
  }
  return formatQuestionText(body);
}
module.exports={formatReferenceText};