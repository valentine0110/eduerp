// Run against the development preview with Supabase disabled.
const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const origin = 'http://127.0.0.1:5181';
(async () => {
 const browser = await chromium.launch({args:['--host-resolver-rules=MAP fonts.googleapis.com ~NOTFOUND, MAP fonts.gstatic.com ~NOTFOUND'],executablePath:process.env.CHROMIUM_PATH || '/usr/bin/chromium'});
 try {
 const page = await browser.newPage();
 page.setDefaultTimeout(30000);
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto(origin+'/auth/login',{waitUntil:'domcontentloaded'});
 await page.evaluate(()=>{
   sessionStorage.setItem('erp_demo_session','admin@school.com');
   localStorage.setItem('erp_notices',JSON.stringify(['published','draft'].map(status=>({id:status,status,title:'Test '+status,content:'Preview only',audience:'everyone',priority:'important',created_at:new Date().toISOString()}))));
 });
 const open = async route=>{
   await page.goto(origin+'/app/'+route,{waitUntil:'domcontentloaded'});
   await page.locator('main').waitFor();
   await page.waitForFunction(()=>document.querySelector('main')?.innerText.length>200);
   assert.ok(!/something went wrong|page not found/i.test(await page.locator('body').innerText()),route);
 };
 await open('dashboard');
 const bell=page.getByLabel('View school notices and announcements');
 await bell.click();
 await page.getByText('Test published',{exact:true}).first().waitFor();
 assert.equal(await page.getByText('Test draft',{exact:true}).count(),0);
 await page.getByText('Mark all read').click();
 await open('dashboard');
 await bell.click();
 await page.getByText('All caught up',{exact:true}).waitFor();
 await open('classes');
 await page.getByRole('button',{name:'Add Class'}).click();
 const dialog=page.getByRole('dialog');
 await dialog.locator('input').first().fill('Verification class');
 await dialog.getByRole('button',{name:'Create Class'}).click();
 await open('classes');
 await page.getByText('Verification class',{exact:true}).first().waitFor();
 await open('settings');
 await page.getByRole('button',{name:'Mon–Fri'}).click();
 await page.getByRole('button',{name:'Sunday',exact:true}).click();
 await page.getByRole('button',{name:'Friday',exact:true}).click();
 await page.getByRole('button',{name:'Save Institution Profile'}).click();
 await page.getByText(/profile and branding updated successfully/i).waitFor();
 await open('settings');
 assert.equal(await page.getByRole('button',{name:'Sunday',exact:true}).getAttribute('aria-pressed'),'true');
 await page.getByRole('tab',{name:'Modules',exact:true}).click();
 await page.getByLabel('Search modules').fill('Library');
 const library = page.locator('aside nav a[href="/app/library"]');
 await library.first().waitFor();
 await page.getByRole('button',{name:'Turn Off',exact:true}).click();
 await page.getByRole('button',{name:'Confirm Disable',exact:true}).click();
 await library.first().waitFor({state:'hidden'});
 await page.getByRole('button',{name:'Turn On',exact:true}).click();
 await library.first().waitFor();
 await open('timetable');
 assert.deepEqual(await page.locator('main thead th').allTextContents(),
   ['Period / Time','Monday','Tuesday','Wednesday','Thursday','Sunday']);
 await open('attendance');
 await page.getByText('Monthly Matrix',{exact:true}).click();
 await page.getByText(/blank working days through today .*Mon, Tue, Wed, Thu, Sun/).waitFor();
 await page.locator('input[type=month]').fill('2025-01');
 const day = date => page.locator('td[title^="'+date+':"]').first();
 await day('2025-01-01').click();
 await day('2025-01-01').click();
 assert.equal(await day('2025-01-01').innerText(),'A');
 await page.getByText('Mark blank days present').click();
 assert.equal(await day('2025-01-01').innerText(),'A');
 assert.equal(await day('2025-01-03').innerText(),'–');
 assert.equal(await day('2025-01-05').innerText(),'P');
 page.once('dialog',dialog=>dialog.dismiss());
 await page.getByText('Daily Marking',{exact:true}).click();
 assert.equal(await day('2025-01-01').innerText(),'A');
 await page.getByText('Discard edits').click();
 assert.equal(await day('2025-01-01').innerText(),'-');
 await page.getByText('Daily Marking',{exact:true}).click();
 await page.getByText('Mark All Present',{exact:true}).click();
 await page.getByText('Save Attendance',{exact:true}).click();
 await page.getByText(/Attendance saved successfully/).first().waitFor();
 await open('dashboard');
 const links = await page.locator('aside nav a').evaluateAll(items=>items.map(item=>item.pathname.slice(5)));
 assert.ok(links.length>=25);
 for (const route of links) {
   await open(route);
   for(const width of [1440,390]){
     await page.setViewportSize({width,height:860});
     await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
     const overflow=await page.locator('main').evaluate(el=>el.scrollWidth-el.clientWidth);
     if(overflow>2) errors.push(route+' overflow '+overflow+'px at '+width);
   }
 }
 console.log(links.length,'modules at desktop and mobile widths');
 assert.deepEqual(errors,[]);
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
