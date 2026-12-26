import puppeteer from '/workspace/16zero-app/node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js'
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--use-gl=angle','--ignore-gpu-blocklist'] })
const page = await browser.newPage()
const wait = ms => new Promise(r => setTimeout(r, ms))
for (const [w,h] of [[1280,800],[1440,900]]) {
  await page.setViewport({ width: w, height: h, deviceScaleFactor: 1 })
  let r = await page.goto('https://www.16zero.in/', { waitUntil: 'networkidle2', timeout: 45000 })
  await page.evaluate(() => localStorage.clear())
  await page.reload({ waitUntil: 'networkidle2' })
  await wait(2500)
  const stale = await page.evaluate(() => Math.round(document.querySelector('.fsw')?.getBoundingClientRect().width || 0) !== 480)
  if (stale) { r = await page.goto('https://www.16zero.in/?cb=' + Date.now(), { waitUntil: 'networkidle2', timeout: 45000 }); await wait(2500) }
  const start = await page.evaluate(() => ({ board: !!document.querySelector('.sw-reel'), cta: document.querySelector('.fsw-cta .sw-btn')?.innerText.replace(/\n/g,' | ') }))
  console.log(`\n${w}x${h}`, r.status(), JSON.stringify(start))
  if (!start.board) { console.log('  no board yet'); continue }
  const b = await page.evaluate(() => { const x = document.querySelector('.sw-reel').getBoundingClientRect(); return { x: x.x + x.width/2, y: x.y + x.height/2 } })
  await page.mouse.move(b.x, b.y)
  await wait(300)
  await page.mouse.wheel({ deltaY: 130 })
  await wait(3000)
  const after = await page.evaluate(() => ({
    cta: document.querySelector('.fsw-cta .sw-btn').innerText.replace(/\n/g,' | '),
    lit: [...document.querySelectorAll('.sw-row')].find(r => r.getAttribute('aria-selected') === 'true')?.innerText.split('\n')[0],
    scrollY: scrollY, docH: document.documentElement.scrollHeight, vh: innerHeight,
    overlap: (() => { const c = document.querySelector('.fsw-cta .sw-btn').getBoundingClientRect(); return [...document.querySelectorAll('.sw-row')].some(r => { const x = r.getBoundingClientRect(); return x.bottom > c.top + 1 && x.top < c.bottom }) })(),
    stageW: Math.round(document.querySelector('.fsw').getBoundingClientRect().width),
  }))
  console.log('  after wheel:', JSON.stringify(after))
  await page.screenshot({ path: `/downloads/fsw/live-${w}x${h}.png` })
}
await browser.close()
