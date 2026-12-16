import os
import json
from playwright.sync_api import sync_playwright
origin=os.environ.get('ASCM_UI_ORIGIN','http://localhost:5173').rstrip('/')
user={'id':'ui-test','email':'ui-test@example.com','firstName':'Проверка','lastName':'Интерфейса','position':'Администратор'}
with sync_playwright() as p:
 browser=p.chromium.launch(headless=True)
 page=browser.new_page(viewport={'width':1440,'height':1000})
 errors=[];page.on('pageerror',lambda e: errors.append(str(e)))
 def route(request):
  path=request.request.url.split('/api/')[-1].split('?')[0]
  if path=='auth/me':data={'user':user}
  elif path=='auth/session-policy':data={'isIdleTimeoutEnabled':False,'timeoutMinutes':30}
  elif path=='profile/notifications':data={'items':[],'unreadCount':0}
  else:request.fulfill(status=404,json={'message':'UI fixture'});return
  request.fulfill(status=200,json=data)
 page.route('http://localhost:4000/api/**',route)
 page.route(origin+'/api/**',route)
 page.goto(origin+'/#/constructor');page.wait_for_load_state('networkidle')
 def active_scheme(): return page.locator('input[name="constructor-document"]').input_value()
 def choose(label,value):
  page.get_by_role('button',name=label,exact=True).click()
  page.locator('.custom-select__menu [data-value="'+value+'"]').click()
 assert page.locator('.constructor-page select').count()==0
 built_count=page.locator('.constructor-node').count()
 page.get_by_role('button',name='Новая схема',exact=True).click()
 page.get_by_label('Название новой схемы').fill('Резервный ввод')
 page.get_by_role('button',name='Создать схему',exact=True).click()
 assert page.get_by_text('Здесь будет ваша схема',exact=True).is_visible()
 custom_id=active_scheme();assert custom_id.startswith('custom-')
 page.get_by_role('button',name='МВ',exact=True).click()
 canvas=page.locator('.constructor-canvas');box=canvas.bounding_box();canvas.click(position={'x':box['width']/2,'y':box['height']/2})
 assert page.locator('.constructor-node').count()==1
 page.get_by_role('button',name='Сохранить',exact=True).click()
 choose('Схема','tp-1')
 assert page.locator('.constructor-node').count()==built_count
 choose('Схема',custom_id)
 assert page.locator('.constructor-node').count()==1
 page.reload();page.wait_for_load_state('networkidle')
 assert active_scheme()==custom_id
 assert page.locator('.constructor-node').count()==1
 page.get_by_role('button',name='Новая схема',exact=True).click();page.get_by_label('Название новой схемы').fill('Копия ввода');choose('Начать с','copy')
 page.get_by_role('button',name='Создать схему',exact=True).click()
 assert page.locator('.constructor-node').count()==1
 assert active_scheme()!=custom_id
 page.get_by_role('button',name='Новая схема',exact=True).click();page.get_by_label('Название новой схемы').fill('Резервный ввод');page.get_by_role('button',name='Создать схему',exact=True).click()
 assert page.get_by_role('alert').get_by_text('Схема с таким названием уже есть. Укажите другое.').count()
 page.keyboard.press('Escape');assert not page.locator('.constructor-create-form').count()
 choose('Схема','tp-1')
 # Copy a built-in scheme to another station without merging that station's template.
 original=page.evaluate("JSON.parse(localStorage.getItem('ascm:constructor:scheme:v1'))")
 page.get_by_role('button',name='Новая схема',exact=True).click()
 page.get_by_label('Название новой схемы').fill('Независимая копия ТП')
 choose('Подстанция новой схемы','2')
 choose('Начать с','copy')
 page.get_by_role('button',name='Создать схему',exact=True).click()
 page.get_by_role('button',name='Сохранить',exact=True).click()
 copied=page.evaluate("JSON.parse(localStorage.getItem('ascm:constructor:scheme:v1'))")
 assert copied['elements']==original['elements']
 assert copied.get('sections')==original.get('sections')
 assert copied['substationNumber']==2 and copied['schemeId'].startswith('custom-')
 with page.expect_download() as downloaded:page.get_by_role('button',name='Экспортировать схему',exact=True).click()
 exported=json.load(open(downloaded.value.path()))
 assert exported['name']=='Независимая копия ТП' and exported['elements']==copied['elements']
 previous_id=copied['schemeId']
 page.locator('.constructor-import-input').set_input_files({'name':'copy.json','mimeType':'application/json','buffer':json.dumps(exported).encode()})
 page.wait_for_timeout(150)
 assert active_scheme()!=previous_id
 # A storage failure must keep the active document and report a recovery action.
 active_id=active_scheme()
 page.evaluate("() => {window.savedStorageSet=Storage.prototype.setItem; Storage.prototype.setItem=function(key,value){if(key==='ascm:constructor:library:v1')throw new DOMException('full','QuotaExceededError');return window.savedStorageSet.call(this,key,value)}}")
 page.get_by_role('button',name='Новая схема',exact=True).click();page.get_by_label('Название новой схемы').fill('Не должна потерять данные')
 page.get_by_role('button',name='Создать схему',exact=True).click()
 assert page.get_by_role('alert').count()
 assert active_scheme()==active_id
 page.evaluate('() => {Storage.prototype.setItem=window.savedStorageSet}')
 page.keyboard.press('Escape')
 choose('Схема','tp-1')
 if page.get_by_role('button',name='Свойства',exact=True).get_attribute('aria-pressed')!='true':page.get_by_role('button',name='Свойства',exact=True).click()
 def no_overlap():
  rects=[]
  for selector in ['.constructor-toolbar','.constructor-canvas-card','.constructor-properties-pane']:
   loc=page.locator(selector)
   if loc.count():rects.append((selector,loc.bounding_box()))
  for i,(name,a) in enumerate(rects):
   for name2,b in rects[i+1:]:
    assert min(a['x']+a['width'],b['x']+b['width'])-max(a['x'],b['x'])<=1 or min(a['y']+a['height'],b['y']+b['height'])-max(a['y'],b['y'])<=1,(name,name2,a,b)
 for width,height in [(1440,1000),(1024,768),(768,900),(390,844)]:
  page.set_viewport_size({'width':width,'height':height});page.wait_for_timeout(150)
  no_overlap()
  page.screenshot(path=f'/tmp/constructor-{width}.png',full_page=True)
  page.get_by_role('button',name='Развернуть редактор на весь экран',exact=True).click();page.wait_for_timeout(200)
  no_overlap()
  assert page.locator('.constructor-fullscreen-root').is_visible()
  assert page.locator('#root').evaluate('(element)=>element.inert')
  page.get_by_role('button',name='Схема',exact=True).click()
  menu=page.get_by_role('listbox',name='Схема',exact=True)
  assert menu.is_visible()
  menu_box=menu.bounding_box();assert menu_box['y']>=0 and menu_box['x']>=0 and menu_box['x']+menu_box['width']<=width+1
  page.keyboard.press('Escape')
  assert not page.locator('.custom-select__menu').count()
  assert page.locator('.constructor-fullscreen-root').is_visible(), 'Escape must close the menu before fullscreen'

  page.screenshot(path=f'/tmp/constructor-full-{width}.png',full_page=True)
  page.get_by_role('button',name='Выйти из полноэкранного режима',exact=True).click();page.wait_for_timeout(230)
  assert not page.locator('.constructor-fullscreen-root').count()
  assert not page.locator('#root').evaluate('(element)=>element.inert')
 print('Creation, copy, duplicate validation, reload, independent built-ins: OK')
 print('Panel overlap checks: desktop/tablet/mobile, normal/fullscreen: OK')
 print('Browser exceptions:',errors);assert not errors,errors
 browser.close()
