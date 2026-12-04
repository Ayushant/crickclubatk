import { chromium } from 'playwright';
import fs from 'node:fs';
const base='http://localhost:3000';
const browser=await chromium.launch({headless:true,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--no-sandbox']});
fs.mkdirSync('evidence/screenshots',{recursive:true});
const report=[];
for(const width of [320,375,768,1024,1440]){
  const page=await browser.newPage({viewport:{width,height:900},deviceScaleFactor:1});
  for(const path of ['','membership','sample','calendar','login']){
    await page.goto(`${base}/${path}`,{waitUntil:'networkidle'});
    const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1);
    const badLinks=await page.locator('a[href="#"]').count();
    const file=`evidence/screenshots/${path||'home'}-${width}.png`;
    await page.screenshot({path:file,fullPage:true});
    report.push({path:path||'home',width,overflow,badLinks,title:await page.title()});
  }
  if(width===375){await page.goto(`${base}/sample`);await page.getByLabel('One decision I would repeat').fill('Check the gap before setting off.');await page.getByRole('button',{name:'Save on this device'}).click();await page.reload();const preserved=(await page.getByLabel('One decision I would repeat').inputValue())==='Check the gap before setting off.';report.push({path:'sample-persistence',width,preserved});await page.keyboard.press('Tab');report.push({path:'keyboard-focus',width,focused:await page.evaluate(()=>document.activeElement?.tagName)});}
  await page.close();
}
fs.writeFileSync('evidence/visual-check.json',JSON.stringify(report,null,2));
await browser.close();
console.log(JSON.stringify(report.filter(r=>r.overflow||r.badLinks||r.preserved===false),null,2));
