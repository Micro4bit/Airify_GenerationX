from playwright.sync_api import sync_playwright, expect
import os,subprocess,secrets,time,json
from urllib.parse import urlsplit,parse_qs
key=secrets.token_hex(32)
with sync_playwright() as p:
 proc=subprocess.Popen(['node','--input-type=module','-e',"""import {endpoint,encode} from './server.js'
import fs from 'node:fs'
import {areaCache} from './services/area-cache.js'
import {calculateAreas} from './engine/areas.js'
const data=JSON.parse(fs.readFileSync('fixtures/hour.json'))
const cache=areaCache(encode);cache.seed(data)
const snapshot=calculateAreas({...data,source:'air4thai',observedAt:new Date().toISOString()})
await cache.update(async()=>({snapshot,accepted:5}))
endpoint('user',()=>null,{production:true,auth:{mode:'supabase',configured:true,supabaseUrl:'https://airify-test.supabase.co',supabaseAnonKey:'sb_publishable_fixture'},areas:cache,viewKey:process.env.TESTKEY}).listen(4290,'127.0.0.1')
"""],env={**os.environ,'TESTKEY':key})
 try:
  time.sleep(1.5)
  browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),args=['--no-sandbox','--disable-gpu'])
  page=browser.new_page();page.set_default_timeout(6000)
  errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  root='http://127.0.0.1:4290'
  calls=[]
  choices=dict(member='fixture-user',terms=False,timeline=False,nickname='')
  def provider(route):
   req=route.request
   url=urlsplit(req.url)
   action=url.path.rsplit('/',1)[-1]
   headers={'Access-Control-Allow-Origin':root,'Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'GET,POST,PUT,OPTIONS'}
   if req.method=='OPTIONS':
    route.fulfill(status=204,headers=headers)
    return
   payload=json.loads(req.post_data or '{}')
   calls.append((action,payload))
   account={'id':'fixture-user','phone':'66812345678','user_metadata':{},'aud':'authenticated','role':'authenticated'}
   if action=='authorize':
    params=parse_qs(url.query)
    assert params['provider']==['google'] and params['redirect_to']==[root+'/auth/callback']
    assert params['code_challenge_method']==['s256'] and params['code_challenge']
    route.fulfill(status=302,headers={'location':root+'/auth/callback?code=provider-test-code'})
    return
   if action=='airify_choices':
    assert set(payload)=={'policy_version','action','nickname'}
    if payload['action']=='accept': choices.update(terms=True,nickname=payload['nickname'])
    if payload['action'] in ('allow','withdraw'): choices.update(timeline=payload['action']=='allow')
    result=choices
   elif action=='user': result=account
   elif action in ['token','verify']:
    result={'user':account,'access_token':'fixture-token','refresh_token':'fixture-refresh','expires_in':3600,'token_type':'bearer'}
   else: result={}
   route.fulfill(status=200,headers=headers,json=result)
  page.route('https://airify-test.supabase.co/**',provider)
  tiles=[]
  page.route('https://tile.openstreetmap.org/**',lambda r:(tiles.append(r.request.url),r.abort()))
  page.goto(root+'/?source=simulation')
  expect(page.locator('#thailand [data-province]')).to_have_count(77)
  expect(page.locator('#thailand [aria-disabled=true]')).to_have_count(71)
  expect(page.locator('#thailand [aria-disabled=false]')).to_have_count(6)
  page.click('#back-country')
  page.locator('[data-province="50"]').dispatch_event("click")
  expect(page.locator('#national')).to_be_visible()
  expect(page.locator('#status')).to_contain_text('รอบข้อมูล')
  if os.environ.get('CAPTURE'):page.screenshot(path='/tmp/atlas.png',full_page=True)
  for code in ['11','12','13','73','74','10']:
   page.click('[data-province="'+code+'"]')
   expect(page.locator('#province')).to_have_value(code)
   expect(page.locator('#map [data-regional-cells]')).to_have_count(1)
   if code!='10':page.click('#back-country')
  if os.environ.get('CAPTURE'):page.screenshot(path='/tmp/metro.png',full_page=True)
  expect(page.locator('#map [data-station-id]')).to_have_count(5)
  expect(page.locator('#station-reading')).to_be_visible()
  page.locator('#map [data-station-id="S01"]').focus()
  page.keyboard.press('Enter')
  expect(page.locator('#station-reading')).to_contain_text('S01')
  page.click('#stations')
  expect(page.locator('#map [data-station-id]')).to_have_count(0)
  page.click('#cells')
  expect(page.locator('#map [data-regional-cells]')).to_have_count(0)
  page.click('#cells')
  page.fill('#query','E5')
  page.press('#query','Enter')
  expect(page.locator('#place')).to_have_value('bkk-E5')
  page.click('[data-map-in]')
  page.wait_for_timeout(350)
  # Click the adjacent cell one grid step east of the selection.
  point=page.locator('#map svg polygon').evaluate('''p=>{
    const b=p.getBBox()
    const q=new DOMPoint(b.x+b.width/2+1000,b.y+b.height/2).matrixTransform(p.getScreenCTM())
    return [q.x,q.y]
  }''')
  page.mouse.click(*point)
  expect(page.locator('#place')).to_have_value('bkk-E6')
  page.click('#stations')
  page.click('[data-map-reset]')
  expect(page.locator('#member-reading')).to_be_hidden()
  expect(page.locator('#member-parameters')).to_be_hidden()
  expect(page.locator('#result')).to_have_text('—')
  for width in [320,390,768,850,851,1440]:
   page.set_viewport_size({'width':width,'height':850})
   assert page.evaluate('document.documentElement.scrollWidth')==width
   if width==390 and os.environ.get('CAPTURE'):page.screenshot(path='/tmp/phone.png',full_page=True)
   nav=page.locator('.user-nav')
   assert nav.locator('a:visible').count()==3
   assert nav.locator('a:visible').evaluate_all('els=>els.map(a=>a.pathname)')==['/','/login','/signup']
   assert not any(t in page.locator('body').inner_text() for t in ['ADD','รับสัมผัส','ประเมิน','ทดลอง'])
   assert page.locator('.brand svg').count()==0
   assert page.locator('.brand').evaluate("el=>getComputedStyle(el,'::before').backgroundColor")=='rgb(83, 58, 253)'
   expect(page.locator('#region')).to_contain_text(page.locator('#place option:checked').inner_text())
   expect(page.locator('#pm')).not_to_have_text('—')
   mark=page.locator('.brand').evaluate("""el=>{
     const css=getComputedStyle(el,'::before')
     return [css.width,css.height,css.clipPath.replaceAll(' 0px',' 0%')]
   }""")
   assert mark==['25px','23px','polygon(50% 0%, 100% 100%, 67% 100%, 50% 64%, 32% 100%, 0% 100%)'],mark
   box=nav.bounding_box()
   if width<=850:
    reading=page.locator('.readings').bounding_box()
    assert reading['y']+reading['height']<=page.locator('#map').bounding_box()['y']+1
    assert box['y']+box['height']>=845
    expect(page.locator('.map-label')).to_be_visible()
   else:
    assert box['y']<24
    expect(page.locator('.wordmark')).to_be_visible()
   if os.environ.get('CAPTURE'):page.screenshot(path=f'/tmp/home{width}.png')
  page.select_option('#place','bkk-E5')
  page.set_viewport_size({'width':390,'height':850})
  page.click('#account-link')
  expect(page.locator('#account-label')).to_have_text('เข้าสู่ระบบ')
  expect(page.locator('#account-link')).to_have_attribute('aria-current','page')
  page.click('a.brand')
  expect(page.locator('#place')).to_have_value('bkk-E5')
  page.click('#register-link')
  expect(page.locator('#register-link')).to_have_attribute('aria-current','page')
  page.set_viewport_size({'width':1440,'height':850})
  expect(page.locator('#account-title')).to_have_text('สร้างบัญชี Airify')
  if os.environ.get('CAPTURE'):page.screenshot(path='/tmp/login.png',full_page=True)
  page.fill('[name=phone]','081 234 5678')
  page.click('form[data-action=phone] button')
  page.fill('[name=token]','123456')
  page.click('form[data-action=verify] button')
  assert any(a=='otp' and b['phone']=='+66812345678' and b['create_user'] for a,b in calls)
  assert any(a=='verify' and b['type']=='sms' for a,b in calls)
  page.wait_for_url(root+'/health')
  expect(page.locator('#agree')).not_to_be_checked()
  page.click('#accept')
  expect(page.locator('#privacy')).to_be_visible()
  page.check('#agree')
  page.click('#accept')
  expect(page.locator('#member-reading')).to_be_visible()
  expect(page.locator('#place')).to_have_value('bkk-E5')
  expect(page.locator('#result')).to_have_text('—')
  for id,v in [('kg','70'),('hours','1'),('rate','0.5')]:page.fill('#'+id,v)
  page.click('#inputs button')
  assert page.locator('#result').inner_text()!='—'
  page.click('#save-result')
  expect(page.locator('#agree')).not_to_be_checked()
  page.click('#decline')
  expect(page.locator('#history li')).to_have_count(0)
  page.click('#save-result')
  page.check('#agree')
  page.click('#accept')
  expect(page.locator('#history li')).to_have_count(1)
  page.click('#privacy-settings')
  page.click('#accept')
  expect(page.locator('#history li')).to_have_count(0)
  assert not choices['timeline']
  page.click('a.brand')
  expect(page.locator('#member-reading')).to_be_hidden()
  expect(page.locator('#result')).to_have_text('—')
  page.click('#health-link')
  expect(page.locator('#member-reading')).to_be_visible()
  page.click('#account-link');page.click('form[data-action=logout] button')
  page.wait_for_url(root+'/')
  expect(page.locator('#member-reading')).to_be_hidden()
  expect(page.locator('#history li')).to_have_count(0)
  page.goto(root+'/health');page.wait_for_url(root+'/login')
  expect(page.locator('#account-title')).to_have_text('เข้าสู่ระบบ')
  page.goto(root+'/#area=bkk-E5')
  expect(page.locator('#place')).to_have_value('bkk-E5')
  page.click('#account-link')
  page.click('[data-google]')
  page.wait_for_url(root+'/health')
  expect(page.locator('#place')).to_have_value('bkk-E5')
  assert any(a=='token' and b['auth_code']=='provider-test-code' and b['code_verifier'] for a,b in calls)
  expect(page.locator('#result')).to_have_text('—')
  expect(page.locator('#kg')).to_have_value('')
  page.goto(root+'/engine/')
  expect(page.locator('#unlock')).to_be_visible()
  page.click('#unlock')
  page.fill('#view-key',key)
  page.click('#enter')
  expect(page.locator('#plot [data-regional-cells]')).to_have_count(1)
  expect(page.locator('#plot [data-station-id]')).to_have_count(5)
  page.select_option('#place','bkk-E5')
  expect(page.locator('#detail')).to_contain_text('D ·')
  assert not page.locator('#place option[value="bkk-r-64-c-78"]').count()
  page.select_option('#place',index=0)
  expect(page.locator('#value')).to_have_text('—')
  expect(page.locator('#plot [data-station-id]')).to_have_count(5)
  page.goto(root+'/account')
  page.click('form[data-action=logout] button')
  page.wait_for_url(root+'/')
  page.click('#account-link')
  page.fill('[name=phone]','+66 81 234 5678')
  page.click('form[data-action=phone] button')
  expect(page.locator('input[name=token]')).to_be_visible()
  assert any(a=='otp' and b['phone']=='+66812345678' and not b['create_user'] for a,b in calls)
  page.fill('[name=token]','123456')
  page.click('form[data-action=verify] button')
  page.wait_for_url(root+'/health')
  page.route(root+'/api/v1/auth/config',lambda r:r.fulfill(json={'mode':'supabase','configured':False}))
  page.route(root+'/api/v2/areas**',lambda r:r.fulfill(status=503,json={'error':'NO_SNAPSHOT'}))
  page.goto(root+'/health')
  page.wait_for_url(root+'/login')
  expect(page.locator('[data-google]')).to_be_disabled()
  expect(page.locator('input[name=phone]')).to_be_disabled()
  page.click('a.brand')
  for width in [320,390,768,850,851,1440]:
   page.set_viewport_size({'width':width,'height':850})
   assert page.evaluate('document.documentElement.scrollWidth')==width
  page.click('#back-country')
  page.click('[data-province="10"]')
  expect(page.locator('#map-empty')).to_be_visible()
  expect(page.locator('#pm')).to_have_text('—')
  expect(page.locator('#map [data-station-id]')).to_have_count(0)
  assert tiles,tiles
  assert not errors, errors
  print('PASS: 77 provinces, 6 enabled, 71 locked, station selection, OSM fallback, simulated Google PKCE and SMS and 6 viewports; signup; private ADD; logout; direct route gate; re-login; separate CoreEngine')
  browser.close()
 finally:proc.terminate();proc.wait()
