import {test} from "node:test";
import assert from "node:assert/strict";
import {timePerQuestions} from "./timePerQuestions.js";
test("250 item exam uses one fixed official total, or proportional fallback",()=>{
 assert.deepEqual(timePerQuestions(72,250,18000),{hours:5,minutes:0,seconds:0});
 assert.deepEqual(timePerQuestions(60,250),{hours:4,minutes:10,seconds:0});
 assert.deepEqual(timePerQuestions(120,250,12600),{hours:3,minutes:30,seconds:0});
});
