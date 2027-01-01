"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const root=path.join(__dirname,"..");
const html=fs.readFileSync(path.join(root,"public/index.html"),"utf8");
const js=fs.readFileSync(path.join(root,"public/phase238-events-opportunities.js"),"utf8");
const css=fs.readFileSync(path.join(root,"public/phase238-events-opportunities.css"),"utf8");
const server=fs.readFileSync(path.join(root,"src/server.js"),"utf8");
const route=fs.readFileSync(path.join(root,"src/routes/hub-posts.js"),"utf8");

test("Phase 238 discovery assets are loaded alongside the existing Hub experience",()=>{
 assert.match(html,/phase238-events-opportunities\.css/);
 assert.match(html,/phase238-events-opportunities\.js/);
 assert.match(html,/id="wt-hub-posts-page"/);
 assert.match(html,/data-hub-kind="event"/);
 assert.match(html,/data-hub-kind="opportunity"/);
});
test("Events discovery supports upcoming dates, filters, RSVP and calendar export",()=>{
 assert.match(js,/Upcoming only/);
 assert.match(js,/Filter by location/);
 assert.match(js,/Filter by category/);
 assert.match(js,/\/api\/hub\/posts\?kind=/);
 assert.match(js,/\/rsvp/);
 assert.match(js,/text\/calendar/);
 assert.match(js,/DTSTART:/);
 assert.match(js,/aria-live/);
});
test("Opportunities discovery highlights deadlines and preserves safe application links",()=>{
 assert.match(js,/Closing soon \(30 days\)/);
 assert.match(js,/Application deadline:/);
 assert.match(js,/View application \/ details/);
 assert.match(js,/noopener noreferrer/);
 assert.match(js,/wt238-urgent/);
});
test("Phase 238 is additive and keeps existing member publishing and admin moderation gates",()=>{
 assert.match(server,/WALTAJJII_HUB_POSTS_API_ENABLED === "true"/);
 assert.match(route,/router\.post\("\/posts",auth,write/);
 assert.match(route,/router\.post\("\/posts\/:id\/rsvp",auth,write/);
 assert.match(route,/router\.patch\("\/admin\/posts\/:id\/moderation",auth,admin/);
 assert.doesNotMatch(server,/phase238.*migration/i);
 assert.match(css,/@media\(max-width:600px\)/);
});
