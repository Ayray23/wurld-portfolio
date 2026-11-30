import test from "node:test";
import assert from "node:assert/strict";
import authorizeUpload from "../api/artwork-upload.js";
import { prepareArtwork } from "../artwork-images.js";

test("rejects empty, unsupported and oversized images before decoding", async () => {
  for (const file of [{type:"image/jpeg",size:0}, {type:"image/svg+xml",size:32}, {type:"image/png",size:26*1024*1024}]) {
    await assert.rejects(prepareArtwork(file), /Choose a JPEG/);
  }
});
test("issues signatures only after identity and artist access are verified", async t => {
  const env = { ...process.env };
  Object.assign(process.env, { FIREBASE_PROJECT_ID:"test", FIREBASE_API_KEY:"test", CLOUDINARY_URL:"cloudinary://key:example@demo" });
  t.after(() => {for(const k of ["FIREBASE_PROJECT_ID","FIREBASE_API_KEY","CLOUDINARY_URL"]) {
    if(env[k]===undefined) delete process.env[k]; else process.env[k]=env[k];
  }});
  const calls = [];
  let allowed = false;
  t.mock.method(globalThis,"fetch",async url => {
    calls.push(url);
    return url.includes("accounts:lookup") ? Response.json({users:[{localId:"artist"}]}) : new Response(null,{status:allowed?200:403});
  });
  const res = {setHeader(){},status(n){this.code=n;return this},json(body){this.body=body},end(){}};
  await authorizeUpload({method:"POST",headers:{}},res);
  assert.equal(res.code,401); assert.equal(calls.length,0);
  const req={method:"POST",headers:{authorization:"Bearer test"}};
  await authorizeUpload(req,res); assert.equal(res.code,403); assert.match(calls.at(-1),/admins\/artist$/);
  allowed=true; await authorizeUpload(req,res);
  assert.equal(res.code,200); assert.match(res.body.params.signature,/^[a-f0-9]{64}$/);
  assert.equal(res.body.params.overwrite,"false"); assert.match(res.body.params.public_id,/^wurld\/artworks\//);
  assert.ok(!JSON.stringify(res.body).includes("example"));
});
