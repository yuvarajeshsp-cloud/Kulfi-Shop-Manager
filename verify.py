import json,sqlite3,os
a=json.load(open('review-db.json')); r=json.load(open('review.json'))
db=sqlite3.connect(':memory:')
q=db.execute
for t in a['schema']:
 if t['type']=='table':q(t['sql'])
for k,v in a['data'].items():
 if not v or k.startswith('auth_'):continue
 cols=[x[1] for x in q("pragma table_info("+k+")")]
 v=[{c:x[c] for c in cols} for x in v]
 db.executemany('insert into '+k+' ('+','.join(v[0])+') values ('+','.join('?'*len(v[0]))+')',[list(x.values()) for x in v])
for t in a['schema']:
 if t['type']!='table':q(t['sql'])
assert not q('pragma foreign_key_check').fetchall()
assert q('pragma integrity_check').fetchone()==('ok',)
assert q('select count(*) from v_cash_reconciliation where cash_variance=0 and upi_variance=0 and reported_variance=0').fetchone()==(182,)
assert q("select count(distinct business_date),count(*) from daily_sessions where status='closed'").fetchone()==(91,182)
for m,b in r['reports'].items():
 t=b['profit']['totals']
 assert t['net']==t['revenue']-sum(t[x] for x in ['cost','loss','salary','expense'])
 assert q('select sum(revenue_paise),sum(net_paise) from v_profit_loss where business_date like ?',(m+'%',)).fetchone()==(t['revenue'],t['net'])
 for day in b['profit']['rows']:
  rows=[x for x in r['rows'] if x['date']==day['day']]
  assert len(rows)==2 and sum(x['cash']+x['upi'] for x in rows)==day['revenue']
  for x in rows:
   for l in x['lines']:
    assert q('select issued_qty,final_qty,non_sale_qty,revenue_paise from v_daily_sales join staff_profiles s on s.id=staff_id join users u on u.id=s.user_id where business_date=? and u.name=? and product_id=?',(x['date'],x['name'],l['product_id'])).fetchone()==(l['qty'],l['qty']-l['reported_qty'],l['lost'],l['sales'])
print('Verified',sum(x['profit']['totals']['net'] for x in r['reports'].values()))
db.commit()
db.backup(sqlite3.connect('Kulfi_Demo.sqlite'))
def money(x):return '₹'+format(x//100,',')
def table(headers,rows):
 return '<div><table><thead><tr>'+''.join('<th>'+x+'</th>' for x in headers.split('|'))+'</tr></thead><tbody>'+''.join('<tr>'+''.join('<td>'+str(y)+'</td>' for y in x)+'</tr>' for x in rows)+'</tbody></table></div>'
h="""<!doctype html><html lang=en><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>Kulfi • Sample ledger</title><style>
*{box-sizing:border-box}body{margin:auto;max-width:1080px;padding:4%;font:16px system-ui;background:#faf7ef;color:#173e39}header{background:#103e38;color:white;padding:5%;border-radius:20px}small{letter-spacing:2px;color:#ffe09d;font-weight:700}h1{font:normal clamp(30px,5vw,54px) Georgia;margin:18px 0}h2{margin-top:36px}a{color:inherit}div{overflow:auto;border-radius:10px}table{border-collapse:collapse;background:white;width:100%;font-size:14px;white-space:nowrap;font-variant-numeric:tabular-nums}th,td{text-align:right;padding:12px 10px;border-bottom:1px solid #eee}th{background:#e0ebe3}td:first-child,th:first-child{text-align:left}td:last-child{font-weight:bold;color:#085e49}details{margin:6px 0;background:white;border-radius:10px;padding:12px}summary{cursor:pointer;font-size:14px;line-height:1.8}summary span{float:right;color:#09634f;font-weight:bold}p{line-height:1.6}article{color:#52675e;font-size:14px}b{color:#9b4624}body>div:first-of-type tr:last-child{font-weight:bold;background:#ffedcf}@media(max-width:560px){summary span{float:none;display:block}td,th{padding:9px 6px}}
</style><header><small>KULFI &nbsp; / &nbsp; SAMPLE DATA</small><h1>September – November 2026</h1>91 trading days &nbsp; · &nbsp; 182 closed sessions &nbsp; · &nbsp; ₹0 settlement difference</header><h2>Monthly results</h2>"""
keys='revenue cost loss salary expense net'.split()
months=['September','October','November']
totals=[x['profit']['totals'] for x in r['reports'].values()]
h+=table('Month|Sales|Cost of sales|Losses|Payroll|Expenses|Net profit',[[f'<a href="#m{i}">{months[i]}</a>' if i<3 else 'Total']+[money(t[k]) for k in keys] for i,t in enumerate(totals+[{k:sum(t[k] for t in totals) for k in keys}])])
h+='<p>Choose a month above, then expand a date to check each seller’s stock and collections. All figures are synthetic. Losses are valued at cost. Payroll is counted once when earned.</p>'
names={x['id']:x['name'] for x in a['data']['products']}
for i,b in enumerate(r['reports'].values()):
 c=b['reconciliation']['totals']
 h+=f'<h2 id=m{i}>{months[i]}</h2><p>Cash {money(c["cash"])} &nbsp; · &nbsp; UPI {money(c["upi"])} &nbsp; · &nbsp; {c["count"]} settlements</p>'
 h+=table('Product|Sold|Sales|Cost|Gross profit',[[x['name'],x['qty'],*[money(x[k]) for k in ['revenue','cost','gross']]] for x in b['productSales']['rows']])
 h+='<h3>Daily ledger</h3>'
 for t in reversed(b['profit']['rows']):
  h+=f'<details><summary><span>Net {money(t["net"])}</span>{t["day"]} &nbsp; · &nbsp; Sales {money(t["revenue"])}</summary><article><p>Cost of sales {money(t["cost"])} · Losses {money(t["loss"])} · Payroll {money(t["salary"])} · Expenses {money(t["expense"])}</p></article>'
  for x in r['rows']:
   if x['date']!=t['day']:continue
   h+=f'<p><b>{x["name"]}</b> &nbsp; Cash {money(x["cash"])} · UPI {money(x["upi"])}</p>'
   h+=table('Product|Issued|Usable returns|Lost|Sold|Sales',[[names[l['product_id']],l['qty'],l['reported_qty']-l['lost'],l['lost'],l['qty']-l['reported_qty'],money(l['sales'])] for l in x['lines']])
  h+='</details>'
 h+='<a href="#">Back to monthly results ↑</a>'
open('Kulfi_Review.html','w').write(h+'</html>')
