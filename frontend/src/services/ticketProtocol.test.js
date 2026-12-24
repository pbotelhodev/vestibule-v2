import {test} from "node:test";
import assert from "node:assert/strict";
import {ticketProtocol} from "./ticketProtocol.js";
test("protocol is identical in every view and matches the searchable UUID prefix",()=>{
 const id="2f63dbc0-8562-4374-bf3e-84e2b5dd5de5";
 const code=ticketProtocol(id);
 assert.equal(code,"#2F63DBC0-8562");
 assert.ok(id.startsWith(code.slice(1).toLowerCase()));
 assert.equal(ticketProtocol(null),"");
});
