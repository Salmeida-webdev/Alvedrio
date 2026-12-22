import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import {handle} from "../lib/service.mjs";
const sql=new DatabaseSync(":memory:");
sql.exec(readFileSync(new URL("../drizzle/0000_alvedrio.sql",import.meta.url),"utf8"));
function prepare(query){
 const native=sql.prepare(query);
 function bound(args){return {first:async()=>native.get(...args)??null,all:async()=>({results:native.all(...args)}),run:async()=>{let r=native.run(...args);return {meta:{changes:Number(r.changes),last_row_id:Number(r.lastInsertRowid)}}}}}
 return {bind:(...args)=>bound(args),...bound([])};
}
const DB={prepare,async batch(statements){sql.exec("BEGIN");try{let result=[];for(let s of statements)result.push(await s.run());sql.exec("COMMIT");return result}catch(e){sql.exec("ROLLBACK");throw e}}};
let objects=new Map();const BUCKET={async put(k,v,opts){objects.set(k,{data:v,opts})},async get(k){let o=objects.get(k);return o?{body:new Response(o.data).body,httpMetadata:o.opts?.httpMetadata}:null},async delete(k){objects.delete(k)}};
process.env.BASE_URL="http://local.test";
globalThis.fetch=async(input,init)=>handle(new Request(input,init),{DB,BUCKET,DEMO_MODE:"true"});
for(let i=0;i<100;i++){let r=await handle(new Request("http://local.test/api/init",{method:"POST",headers:{origin:"http://local.test"}}),{DB,BUCKET,DEMO_MODE:"true"});let body=await r.json();if(!r.ok)throw Error(JSON.stringify(body));if(body.done)break;if(i===99)throw Error("Seed incomplete");}
await import("./integration.mjs");
