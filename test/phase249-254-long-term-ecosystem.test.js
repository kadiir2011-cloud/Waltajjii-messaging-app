"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs");
const html=fs.readFileSync("public/index.html","utf8");
const base=fs.readFileSync("public/phase197-ecosystem.js","utf8");
const js=fs.readFileSync("public/phase249-254-long-term-ecosystem.js","utf8");
const css=fs.readFileSync("public/phase249-254-long-term-ecosystem.css","utf8");
test("Phases 249–254 are loaded additively after the existing Digital Ecosystem",()=>{
 assert.match(base,/phase249-254-long-term-ecosystem\.js/);
 assert.match(base,/phase249-254-long-term-ecosystem\.css/);
 assert.match(js,/wt-digital-ecosystem/);
});
test("all six ecosystem pillars are present with transparent delivery status",()=>{
 for(const phrase of ["Waltajjii Communities 2.0","Waltajjii Learning","Waltajjii Heritage","Waltajjii Professional","Waltajjii Developer Platform","Enterprise & institutional edition"]) assert.ok(js.includes(phrase),phrase);
 assert.match(js,/Roadmap · not yet enabled/);
 assert.match(js,/admin layer not enabled/);
 assert.match(js,/does not issue API credentials/);
});
test("community, learning, heritage and organization foundations route to existing workspaces",()=>{
 for(const target of ["#wt-groups-section","#wt-learning-section","#wt-ethiopia-open","#wt-business-hub"]) assert.ok(js.includes(target),target);
 for(const marker of ["wt-groups-section","wt-learning-section","wt-ethiopia-origins","wt-business-hub"]) assert.ok(html.includes(marker),marker);
});
test("new cards use safe DOM text, keyboard-operable buttons and responsive layouts",()=>{
 assert.doesNotMatch(js,/innerHTML\s*=/);
 assert.match(js,/button\.type = "button"/);
 assert.match(js,/aria-live/);
 assert.match(css,/@media\(max-width:600px\)/);
 assert.match(css,/:focus-visible/);
});
test("this navigation layer does not introduce public keys, credentials or API routes",()=>{
 assert.doesNotMatch(js,/api[_-]?key|secret[_-]?key|fetch\s*\(/i);
 assert.match(js,/No public developer keys or API portal are enabled/);
});
