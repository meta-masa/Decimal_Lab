from playwright.sync_api import sync_playwright
from pathlib import Path
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 t=b.new_page(viewport=dict(width=390,height=844));t.on('pageerror',lambda e:print('ERR',e));t.set_default_timeout(2000)
 url='http://localhost:8756/index.html'
 t.route('http://localhost:8756/**',lambda r:r.fulfill(path=Path(r.request.url.split("?")[0].split("/")[-1])) if r.request.url.split("?")[0].split("/")[-1] in ("index.html","qr.js","lab.js","lab.css") else r.abort())
 t.goto(url)
 errors=[]
 t.on('pageerror',lambda error:errors.append(str(error)))
 e=t.evaluate
 click=lambda name:t.get_by_role('button',name=name,exact=True).first.click()
 click('単元 ☰');click('大小比較');click('出題設定')
 assert t.locator('.level').is_visible()
 click('5問に挑戦')
 for j in range(5):
  click(e('q.answer'));t.locator('#go').click();t.locator('#go').click()
 assert 'チャレンジ完了' in e('studio.innerText')
 click('閉じる')
 e('start(3,0)')
 item=e('q.text')
 click('＝' if e('q.answer')!='＝' else '＞')
 t.locator('#go').click()
 t.reload()
 click('記録');click(item)
 assert e('q.text')==item
 click(e('q.answer'));t.locator('#go').click();t.locator('#go').click()
 assert e('stats.missed.length')==0
 click('閉じる');click('実験室');click('100マスと分数')
 t.locator('#hundred button').first.click()
 assert '24%' in e('fraction.textContent')
 click('実験一覧');click('単位を変えよう')
 t.fill('#labAnswer','125');t.locator('#studio form button').click()
 assert '正解' in e('reaction.innerText')
 click('閉じる')
 e('start(5,0);shareItem()')
 link=e("document.querySelector('#sharing input').value")
 t.goto(link)
 assert e('q.text.replaceAll(" ","")')=='3.2+0.85'
 for w,h in [(390,844),(1280,800)]:
  t.set_viewport_size(dict(width=w,height=h))
  for j in range(7):
   e(f'start({j})')
   assert e('document.body.scrollWidth')<=w
  for j in range(6):
   e(f'lab({j});shareLab()')
   assert e('studio.scrollWidth-studio.clientWidth')==0
   assert t.locator('#sharing svg').count()==1
  e('studio.close()')
 for n in [1,2,3]:
  for p,count in enumerate(e('modes.map(a=>a.length)')):
   for k in range(count):
    if (p==0 and k in (2,3,4,7)) or (p==3 and k in (4,5)):continue
    e(f'commonLimit={n};start({p},{k})')
    val=e('JSON.stringify(q)')
    assert e('openItem(original)'),(p,k,n)
    assert val==e('JSON.stringify(q)'),(p,k,n)
    e('showClue();showClue()')
 assert not errors,errors
 print('OK')
