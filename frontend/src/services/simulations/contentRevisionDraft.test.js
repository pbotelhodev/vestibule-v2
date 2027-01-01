import {test} from 'node:test';
import assert from 'node:assert/strict';
import {revisionDraftKey,readRevisionDraft,revisionHeaders,writeRevisionDraft,clearRevisionDraft} from './contentRevisionDraft.js';
test('revision draft pins signed token to student, publicId, and personal/school scope; no cross-account reuse',()=>{
 const store=new Map();globalThis.sessionStorage={getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
 const a=revisionDraftKey('student-a','exam',false),b=revisionDraftKey('student-b','exam',false),school=revisionDraftKey('student-a','exam',true);
 assert.notEqual(a,b);assert.notEqual(a,school);assert.deepEqual(revisionHeaders(a),{});
 writeRevisionDraft(a,{revisionId:'rev1',token:'fixture-token',startedAt:'2027-01-01T00:00:00Z',answers:{q:'a'},review:{q:true}});
 assert.deepEqual(revisionHeaders(a),{'X-Content-Revision-Token':'fixture-token'});
 assert.deepEqual(readRevisionDraft(a).answers,{q:'a'});assert.equal(readRevisionDraft(b),null);assert.equal(readRevisionDraft(school),null);
 clearRevisionDraft(a);assert.equal(readRevisionDraft(a),null);
});
test('bad or incomplete draft does not produce a revision header',()=>{
 const key=revisionDraftKey('u','p');
 globalThis.sessionStorage={getItem:()=>'{invalid',setItem:()=>{}};
 assert.equal(readRevisionDraft(key),null);assert.deepEqual(revisionHeaders(key),{});
});
