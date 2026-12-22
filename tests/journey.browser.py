from playwright.sync_api import sync_playwright, expect
import os,subprocess,secrets,time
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
endpoint('user',()=>null,{auth:{mode:'trial'},areas:cache,viewKey:process.env.TESTKEY}).listen(4290,'127.0.0.1')
"""],env={**os.environ,'TESTKEY':key})
 try:
  time.sleep(.8)
  browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),args=['--no-sandbox','--disable-gpu'])
  page=browser.new_page();page.set_default_timeout(6000)
  errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  root='http://127.0.0.1:4290'
  page.route('https://tile.openstreetmap.org/**',lambda r:r.fulfill(status=200,content_type='image/svg+xml',body='<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><rect width="256" height="256" fill="#dfe5dc"/></svg>'))
  page.goto(root+'/?source=air4thai')
  expect(page.locator('#map polygon')).to_have_count(105)
  expect(page.locator('#member-reading')).to_be_hidden()
  expect(page.locator('#member-parameters')).to_be_hidden()
  expect(page.locator('#result')).to_have_text('—')
  for width in [320,390,768,1440]:
   page.set_viewport_size({'width':width,'height':850})
   assert page.evaluate('document.documentElement.scrollWidth')==width
   assert page.locator('#map').bounding_box()['y']<page.locator('#guest-action').bounding_box()['y']
  page.select_option('#place','bkk-E5')
  page.click('#assessment-link')
  expect(page.locator('#account-title')).to_have_text('สร้างบัญชีทดลอง')
  name='journey_'+secrets.token_hex(5);pw=secrets.token_urlsafe(16)
  page.fill('input[name=name]',name);page.fill('input[name=password]',pw);page.fill('input[name=confirmPassword]',pw)
  page.click('form[data-action=signup] button')
  page.wait_for_url(root+'/health')
  expect(page.locator('#member-reading')).to_be_visible()
  expect(page.locator('#place')).to_have_value('bkk-E5')
  expect(page.locator('#result')).to_have_text('—')
  for id,v in [('kg','70'),('hours','1'),('rate','0.5')]:page.fill('#'+id,v)
  page.click('#inputs button')
  assert page.locator('#result').inner_text()!='—'
  page.click('a.brand')
  expect(page.locator('#member-reading')).to_be_hidden()
  expect(page.locator('#result')).to_have_text('—')
  page.click('#health-link')
  expect(page.locator('#member-reading')).to_be_visible()
  page.click('#account-link');page.click('form[data-action=logout] button')
  page.wait_for_url(root+'/')
  expect(page.locator('#member-reading')).to_be_hidden()
  page.goto(root+'/health');page.wait_for_url(root+'/login')
  expect(page.locator('#account-title')).to_have_text('เข้าสู่ระบบทดลอง')
  page.fill('input[name=name]',name);page.fill('input[name=password]',pw);page.click('form[data-action=login] button')
  page.wait_for_url(root+'/health')
  expect(page.locator('#result')).to_have_text('—')
  expect(page.locator('#kg')).to_have_value('')
  page.goto(root+'/engine/')
  expect(page.locator('#unlock')).to_be_visible()
  assert not errors, errors
  print('PASS: public 105 cells and 4 viewports; signup; private ADD; logout; direct route gate; re-login; separate CoreEngine')
  browser.close()
 finally:proc.terminate();proc.wait()
