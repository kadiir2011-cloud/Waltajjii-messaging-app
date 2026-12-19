"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const express = require("express");
const Database = require("better-sqlite3");
const { createMarketplaceRouter } = require("../src/routes/marketplace");
const schema = fs.readFileSync(path.join(__dirname,"..","migrations","sqlite","20261214_phase173_marketplace.sql"),"utf8");

async function fixture(run) {
  const db = new Database(":memory:"); db.pragma("foreign_keys=ON");
  db.exec("CREATE TABLE users(id INTEGER PRIMARY KEY,username TEXT NOT NULL UNIQUE,role TEXT NOT NULL DEFAULT 'member')");
  db.prepare("INSERT INTO users(id,username,role) VALUES(1,'seller','member'),(2,'admin','admin'),(3,'other','member')").run();
  db.exec(schema);
  db.prepare("INSERT INTO marketplace_categories(id,slug,name_en,listing_policy,is_active) VALUES(1,'general','General','allowed',1)").run();
  const objects = new Map();
  const storage = {configured:true,async uploadObject(key,buffer){objects.set(key,Buffer.from(buffer));return true;},async downloadObject(key){return objects.get(key)||null;},async removeObject(key){objects.delete(key);return true;}};
  const app=express(); app.use(express.json({limit:"20kb"}));
  app.use("/api/marketplace",createMarketplaceRouter({db,storage,jwtSecret:"phase186-test-secret-long-enough-to-sign",verifyAccessToken(token){if(token==="seller")return{userId:1};if(token==="admin")return{userId:2};if(token==="other")return{userId:3};throw new Error("invalid token");}}));
  const server=app.listen(0); await new Promise(resolve=>server.once("listening",resolve));
  const base="http://127.0.0.1:"+server.address().port+"/api/marketplace";
  const json=async(url,token,method="GET",body)=>{const response=await fetch(base+url,{method,headers:{...(token?{Authorization:"Bearer "+token}:{}),...(body?{"Content-Type":"application/json"}:{})},...(body?{body:JSON.stringify(body)}:{})});return{response,body:await response.json().catch(()=>({}))};};
  try{await run({db,base,json,objects});}finally{await new Promise(resolve=>server.close(resolve));db.close();}
}
const listing={title:"Marketplace preview item",description:"An item with buyer preview attachments.",condition:"new",priceType:"fixed",priceMinor:12500,categoryId:1,locationId:null};

test("seller uploads PDF attachments privately; approval publishes buyer preview",async()=>{
 await fixture(async({db,base,json,objects})=>{
  const created=await json("/listings","seller","POST",listing); assert.equal(created.response.status,201);
  const id=created.body.listing.id;
  const form=new FormData();form.append("media",new Blob([Buffer.from("%PDF-1.7\npreview document")],{type:"application/pdf"}),"product-details.pdf");
  const uploaded=await fetch(base+"/my/listings/"+id+"/media",{method:"POST",headers:{Authorization:"Bearer seller"},body:form});
  assert.equal(uploaded.status,201);
  const mine=await json("/my/listings","seller");assert.equal(mine.body.listings[0].media.length,1);assert.equal(mine.body.listings[0].media[0].moderationState,"pending");
  const hidden=await json("/listings/"+id);assert.equal(hidden.response.status,404);
  const mediaId=mine.body.listings[0].media[0].id;
  const privateFile=await fetch(base+"/media/"+mediaId);assert.equal(privateFile.status,404);
  const submitted=await json("/my/listings/"+id+"/submit","seller","POST",{});assert.equal(submitted.response.status,202);
  const approved=await json("/moderation/listings/"+id+"/decision","admin","POST",{action:"approve",reason:"Listing and attached preview reviewed."});assert.equal(approved.response.status,200);
  assert.equal(db.prepare("SELECT moderation_state FROM marketplace_listing_media WHERE id=?").get(Number(mediaId)).moderation_state,"approved");
  const publicListing=await json("/listings/"+id);assert.equal(publicListing.response.status,200);assert.equal(publicListing.body.listing.media.length,1);
  const file=await fetch(base+"/media/"+mediaId);assert.equal(file.status,200);assert.equal(file.headers.get("content-type"),"application/pdf");assert.match(file.headers.get("content-disposition"),/^attachment/);
  assert.equal((await file.text()).startsWith("%PDF-1.7"),true);
  assert.equal(objects.size,1);
 });
});

test("media upload enforces seller ownership and validates file signatures",async()=>{
 await fixture(async({base,json})=>{
  const created=await json("/listings","seller","POST",listing);const id=created.body.listing.id;
  const form=new FormData();form.append("media",new Blob(["not really a PDF"],{type:"application/pdf"}),"fake.pdf");
  const invalid=await fetch(base+"/my/listings/"+id+"/media",{method:"POST",headers:{Authorization:"Bearer seller"},body:form});
  assert.equal(invalid.status,400);
  const otherForm=new FormData();otherForm.append("media",new Blob([Buffer.from("%PDF-1.4\nvalid")],{type:"application/pdf"}),"valid.pdf");
  const forbidden=await fetch(base+"/my/listings/"+id+"/media",{method:"POST",headers:{Authorization:"Bearer other"},body:otherForm});
  assert.equal(forbidden.status,404);
  const unauthForm=new FormData();unauthForm.append("media",new Blob([Buffer.from("%PDF-1.4\\nvalid")],{type:"application/pdf"}),"valid.pdf");
  const unauth=await fetch(base+"/my/listings/"+id+"/media",{method:"POST",body:unauthForm});
  assert.equal(unauth.status,401);
 });
});
