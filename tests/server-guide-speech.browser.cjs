const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {chromium}=require('playwright');
test('verified guide audio highlights the actual recorded sentence, pauses, resumes and advances',async()=>{
  const root=path.resolve(__dirname,'..'),browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH});
  try{
    const page=await browser.newPage(),files=['mark-voice-profile.js','voice-loudness.js','platform/server-reader.js','platform/server-guide-speech.js'];
    await page.route('https://guide.test/**',async route=>{
      const file=new URL(route.request().url()).pathname.slice(1);
      if(!file)return route.fulfill({contentType:'text/html; charset=utf-8',body:'<main></main>'+files.map(f=>'<script src="/'+f+'"></script>').join('')});
      if(!files.includes(file)&&!/^assets\/mark-server-guide\/ar-[1-3]\.mp3$/.test(file))return route.abort();
      return route.fulfill({body:await fs.readFile(path.join(root,file)),contentType:file.endsWith('mp3')?'audio/mpeg':'application/javascript'});
    });
    await page.goto('https://guide.test/');
    await page.evaluate(()=>{window.clean=WFPlatformGuideSpeech.mount(document.querySelector('main'),'ar');});
    const first=page.locator('main > section > div > button').first();
    await first.click();
    const live=()=>page.evaluate(()=>[...(CSS.highlights.get('wf-guide-active-sentence')||[])].map(r=>r.toString()).join(''));
    await page.waitForFunction(()=>CSS.highlights.has('wf-guide-active-sentence'));
    const firstRange=await live();assert(firstRange.startsWith('من لوحة الإدارة'),JSON.stringify(firstRange));
    await first.click();assert.equal(await live(),'');
    await first.click();
    await page.waitForFunction(()=>[...(CSS.highlights.get('wf-guide-active-sentence')||[])].some(r=>r.toString().startsWith('افتح صفحة الشركة')));
    await page.waitForFunction(()=>[...(CSS.highlights.get('wf-guide-active-sentence')||[])].some(r=>r.toString().startsWith('إذا غيّرت')));
    await page.getByText('انتهت القراءة.').waitFor();
    assert.equal(await live(),'');
    await page.evaluate(()=>clean());assert.equal(await page.locator('main section').count(),0);
  }finally{await browser.close();}
});
