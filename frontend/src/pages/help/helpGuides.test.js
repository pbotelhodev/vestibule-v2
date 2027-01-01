import {test} from "node:test";
import assert from "node:assert/strict";
import {helpGuides,helpProfiles,helpCategories,findHelpGuides} from "./helpGuides.js";
test("guide IDs, roles, steps and categories are complete and unique",()=>{
 assert.equal(helpGuides.length,new Set(helpGuides.map(g=>g.id)).size);
 assert.ok(helpGuides.length>=16);
 for(const guide of helpGuides){assert.ok(guide.steps.length>=3);assert.ok(helpCategories.some(([id])=>id===guide.category));assert.ok(guide.profiles.every(role=>helpProfiles.some(([id])=>id===role)));for(const step of guide.steps)assert.ok(step.title&&step.screen&&step.action&&step.body);}
});
test("filters are accent insensitive, combined and role-specific",()=>{
 assert.ok(findHelpGuides({profile:"premium",search:"redacao"}).some(g=>g.id==="redacao"));
 assert.equal(findHelpGuides({profile:"free",search:"pratique redacao"}).some(g=>g.id==="redacao"),false);
 assert.ok(findHelpGuides({profile:"gestor",category:"gestao"}).every(g=>g.profiles.includes("gestor")&&g.category==="gestao"));
 assert.equal(findHelpGuides({profile:"escolar",search:"contrato-institucional"}).length,0);
 assert.equal(findHelpGuides({search:"sem-qualquer-correspondencia-xyz"}).length,0);
});
