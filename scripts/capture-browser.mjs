import {chromium} from 'playwright';
import fs from 'node:fs/promises';
let input='';for await (const c of process.stdin) input+=c;
const credentials=JSON.parse(input);
const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
const page=await browser.newPage({viewport:{width:1440,height:1000}});
const snapshots=JSON.parse(await fs.readFile('reference/api-snapshots.json','utf8'));
page.on('response',async r=>{if(r.url().includes('/api/')&&r.request().method()==='GET'){try{const u=new URL(r.url());snapshots[u.pathname+u.search]=await r.json();await fs.writeFile('reference/browser-api.json',JSON.stringify(snapshots,null,2));}catch{}}});
await page.goto('http://hubdemo.finctra.com/',{waitUntil:'domcontentloaded',timeout:60000});
await page.locator('#email').fill(credentials.email);await page.locator('#password').fill(credentials.password);
await page.locator('#submitBtn').click();await page.waitForSelector('#sidebar, .sidebar, #hubRisk',{timeout:60000}).catch(()=>{});
await page.waitForTimeout(2500);
await fs.mkdir('reference/screenshots',{recursive:true});
const routes=[...new Set(await page.locator('a[href^="#/"]').evaluateAll(es=>es.map(e=>e.getAttribute('href'))))];
for(const route of routes){await page.evaluate(r=>location.hash=r,route);await page.waitForTimeout(1200);await page.screenshot({path:`reference/screenshots/${route.slice(2)}.png`,fullPage:true});console.log(route);}
await fs.writeFile('reference/browser-api.json',JSON.stringify(snapshots,null,2));await browser.close();
