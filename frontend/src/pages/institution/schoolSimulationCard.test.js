import test from "node:test";
import assert from "node:assert/strict";
import {schoolSimulationCardState,schoolSimulationDuration} from "./schoolSimulationCardState.js";
import {palettes,themeVariables} from "../../services/institutionBrandPalette.js";

test("school card preserves all exam access states and keeps result routing school-scoped",()=>{
 const item={id:"simulado 1",questions:2,timePerQuestionsSecond:180};
 assert.deepEqual(schoolSimulationCardState(item),{kind:"available",label:"Novo",button:"Começar",disabled:false,href:"/aluno/simulados/simulado%201"});
 assert.equal(schoolSimulationCardState({...item,scheduleStatus:"UPCOMING"}).disabled,true);
 assert.equal(schoolSimulationCardState({...item,scheduleStatus:"ENDED"}).disabled,true);
 assert.equal(schoolSimulationCardState({...item,scheduleStatus:"IN_PROGRESS"}).button,"Continuar");
 assert.equal(schoolSimulationCardState({...item,completed:true,scheduleStatus:"ENDED",resultId:"attempt"}).href,"/aluno/simulados/simulado%201/attempt");
 assert.equal(schoolSimulationCardState({...item,completed:true},[{publicId:item.id,id:"recent"}]).href,"/aluno/simulados/simulado%201/recent");
 assert.equal(schoolSimulationCardState({...item,completed:true}).href,"/aluno/desempenho");
});
test("duration displays the actual fixed total or question duration without rounding",()=>{
 assert.equal(schoolSimulationDuration({questions:1,timePerQuestionsSecond:180}),"3m");
 assert.equal(schoolSimulationDuration({questions:20,timePerQuestionsSecond:180,totalTimeSeconds:3661}),"1h 1m 1s");
 assert.equal(schoolSimulationDuration({questions:1,timePerQuestionsSecond:20}),"20s");
 assert.equal(schoolSimulationDuration({}),"—");
});
function luminance(hex){const rgb=hex.slice(1).match(/../g).map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722;}
test("each institution color supplies a personalized gradient with readable button text",()=>{
 for(const [name,palette] of Object.entries(palettes)){
  const theme=themeVariables(name),colors=theme["--inst-card-gradient"].match(/#[a-f0-9]{6}/gi);
  assert.ok(colors.includes(palette.accent||palette.primary),name);
  const fg=luminance(theme["--inst-accent-fg"]);
  for(const color of colors){const bg=luminance(color);assert.ok((Math.max(fg,bg)+.05)/(Math.min(fg,bg)+.05)>=4.5,name+" "+color);}
 }
 assert.equal(themeVariables("rose")["--inst-card-gradient"],themeVariables("fuchsia")["--inst-card-gradient"]);
});
