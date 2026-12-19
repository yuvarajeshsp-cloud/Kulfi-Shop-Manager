import json,sqlite3,pathlib,time
root=pathlib.Path('kulfi-site/drizzle')
f='088fde10-d9d8-4ddd-81b2-c57c1a3e2f0c'
d=json.load(open('review-db.json'))['data']
owner=next(x for x in d['users'] if x['role']=='owner')
d['users'].remove(owner)
db=sqlite3.connect(':memory:')
db.execute('pragma foreign_keys=on')
sep='\n--> statement-breakpoint\n'
for file in sorted(root.glob('000[1-8]*.sql')):db.executescript(file.read_text())
db.execute("insert into franchises(id,name,default_locale,timezone,status) values(?,'Test','en-IN','Asia/Kolkata','active')",(f,))
db.execute("insert into users(id,franchise_id,role,name,mobile,status) values(?,?,'owner','Test','9999999999','active')",(owner['id'],f))
for i,u in enumerate(d['users']):u.update(status='disabled',mobile='000000000'+str(i+1),auth_ref=None)
d['categories'][0]['name']='Demo Kulfi'
for x in d['products']:x.update(name='Demo '+x['name'],sku='DEMO-'+x['sku'])
for x in d['purchases']:x.update(status='draft',version=1)
for x in d['daily_sessions']:x.update(status='allocated',version=1,closed_at=None,closed_by=None)
out=[]
def emit(sql):
 assert len(sql.encode())<85000
 try: db.execute(sql)
 except Exception as e:print(sql[:130],e);raise
 out.append(sql+';')
scope=f"franchise_id='{f}'"
who=f"(SELECT id FROM users WHERE {scope} AND role='owner')"
def insert(k):
 rows=d[k]
 cols=[c for c in rows[0] if c not in ['shop_delta','staff_delta','created_at','updated_at']]
 fields=[];values=[]
 for c in cols:
  if c=='franchise_id':fields.append("'"+f+"'")
  elif all(x[c]==owner['id'] for x in rows):fields.append(who)
  elif all(x[c]==None for x in rows):fields.append('NULL')
  else:fields.append("json_extract(j.value,'$["+str(len(values))+"]')");values.append(c)
 def chunk(group):
  data=json.dumps([[x[c] for c in values] for x in group],separators=(',',':')).replace("'","''")
  if len(data)>70000:
   n=len(group)//2;chunk(group[:n]);chunk(group[n:]);return
  emit(f"INSERT INTO {k} ({','.join(cols)}) SELECT {','.join(fields)} FROM json_each('{data}') j WHERE EXISTS(SELECT 1 FROM franchises WHERE id='{f}') AND NOT EXISTS(SELECT 1 FROM {k} prior WHERE prior.id=json_extract(j.value,'$[0]')) ORDER BY j.key")
 chunk(rows)
for k in ['users','staff_profiles','categories','products','product_price_history','purchases','purchase_items','inventory_lots']:insert(k)
def ids(k):return 'id IN ('+','.join("'"+x['id']+"'" for x in d[k])+')'
emit(f"UPDATE purchases SET status='confirmed',version=version+1 WHERE {scope} AND status='draft' AND "+ids('purchases'))
for k in ['daily_sessions','stock_allocations','stock_returns','wastage','cash_settlements','salary_transactions','expenses','stock_ledger']:insert(k)
for status,prev in [('pending','allocated'),('closed','pending')]:
 extra=f",closed_by={who},closed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')" if status=='closed' else ''
 emit(f"UPDATE daily_sessions SET status='{status}',version=version+1{extra} WHERE {scope} AND status='{prev}' AND "+ids('daily_sessions'))
for sql in out:db.execute(sql)
assert not db.execute('pragma foreign_key_check').fetchall()
assert db.execute("select count(*) from v_cash_reconciliation where cash_variance=0 and upi_variance=0 and reported_variance=0").fetchone()==(182,)
print(db.execute('select count(*),sum(revenue_paise),sum(net_paise) from v_profit_loss').fetchone(),len(out))
tag='0009_dev_review_sep_nov'
(root/(tag+'.sql')).write_text(sep.join(out)+'\n')
p=root/'meta/_journal.json';a=json.loads(p.read_text());a['entries']=a['entries'][:8]+[dict(idx=8,version='6',when=1797529000008,tag=tag,breakpoints=True)];p.write_text(json.dumps(a,indent=2)+'\n')
