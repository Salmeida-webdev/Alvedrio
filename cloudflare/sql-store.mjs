// Adapts a private SQLite-backed store to the subset of D1 used by the service.
export function sqliteStore(storage) {
 const sql=storage.sql;
 function execute(query,params,mode) {
  const cursor=sql.exec(query,...params);
  const rows=cursor.toArray();
  if(mode==="first")return rows[0]??null;
  if(mode==="all")return {results:rows};
  const meta=sql.exec("SELECT changes() changes, last_insert_rowid() last_row_id").one();
  return {meta:{changes:Number(meta.changes),last_row_id:Number(meta.last_row_id)}};
 }
 function statement(query,params=[]) {
  return {
   bind(...values){return statement(query,values)},
   async first(){return execute(query,params,"first")},
   async all(){return execute(query,params,"all")},
   async run(){return execute(query,params,"run")},
   // These values stay within the Durable Object.
   query,params
  };
 }
 return {prepare:statement,async batch(statements){
  return storage.transactionSync(()=>statements.map(s=>execute(s.query,s.params,"run")));
 }};
}
