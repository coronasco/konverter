import { JSDOM } from 'jsdom'
import fs from 'node:fs/promises'
const options=Object.fromEntries(process.argv.slice(2).filter(a=>a.startsWith('--')).map(a=>{const [key,...v]=a.slice(2).split('=');return [key,v.join('=')||true]}))
const origin=String(options.origin||process.env.BASE_URL||'http://127.0.0.1:3000').replace(/\/$/,'')
const canonicalOrigin='https://www.konverter-online.com'
const sitemapResponse=await fetch(`${origin}/sitemap.xml`)
const sitemapText=await sitemapResponse.text()
const canonicalUrls=[...sitemapText.matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>m[1])
const routes=[...new Set(canonicalUrls.map(u=>new URL(u).pathname))]
const results=[]
for(const path of routes){
  const start=performance.now(),response=await fetch(`${origin}${path}`),body=await response.text()
  const doc=new JSDOM(body).window.document
  const scripts=[...doc.querySelectorAll('script[type="application/ld+json"]')]
  let schemaValid=true; const schemas=[]
  for(const s of scripts){try{schemas.push(JSON.parse(s.textContent))}catch{schemaValid=false}}
  const main=doc.querySelector('main')
  const htmlText=main?.cloneNode(true)
  htmlText?.querySelectorAll('script,style').forEach(n=>n.remove())
  const links=[...doc.querySelectorAll('a[href]')].map(a=>a.getAttribute('href')).filter(h=>h.startsWith('/')&&!h.startsWith('//'))
  const canonical=doc.querySelector('link[rel="canonical"]')?.getAttribute('href')||null
  const robots=doc.querySelector('meta[name="robots"]')?.getAttribute('content')||''
  const h1=[...doc.querySelectorAll('h1')].map(x=>x.textContent.trim())
  const violations=[]
  if(response.status!==200)violations.push(`HTTP ${response.status}`)
  if(!canonical || new URL(canonical).href!==`${canonicalOrigin}${path}`)violations.push('canonical mismatch')
  if(h1.length!==1)violations.push(`${h1.length} H1 headings`)
  if(!doc.title)violations.push('missing title')
  const description=doc.querySelector('meta[name="description"]')?.getAttribute('content')||''
  if(!description)violations.push('missing description')
  if(options.preview ? !robots.includes('noindex') : robots.includes('noindex'))violations.push('wrong indexability')
  if(!schemaValid)violations.push('invalid JSON-LD')
  if(schemas.some(s=>JSON.stringify(s).includes('aggregateRating')))violations.push('unsupported aggregate rating')
  if(schemas.some(s=>JSON.stringify(s).includes('SearchAction')))violations.push('unsupported SearchAction')
  const ogImage=doc.querySelector('meta[property="og:image"]')?.getAttribute('content')||null
  const ogUrl=doc.querySelector('meta[property="og:url"]')?.getAttribute('content')||null
  if(!ogImage)violations.push('missing OG image')
  if(ogUrl!==canonical)violations.push('OG URL mismatch')
  if((htmlText?.textContent?.trim().length||0)<100)violations.push('insufficient initial HTML')
  const toolPaths=['/','/favicon-generator','/svg-icon-pack-generator','/design-token-generator','/json-formatter','/css-minifier','/base64-converter','/color-generator','/password-generator','/qr-generator','/url-shortener','/time-tracker']
  const missingToolLinks=toolPaths.filter(p=>!links.includes(p))
  if(missingToolLinks.length)violations.push(`missing global tool links: ${missingToolLinks.join(', ')}`)
  results.push({path,status:response.status,canonical,title:doc.title,description,h1,robots,ogImage,ogUrl,initialHtmlBytes:Buffer.byteLength(body),initialMainTextLength:htmlText?.textContent?.trim().length||0,internalLinks:[...new Set(links)],schemaTypes:schemas.map(s=>s['@type']),schemaValid,responseMs:Math.round(performance.now()-start),violations})
}
const alias=await fetch(`${origin}/blog/time-tracker-guide`,{redirect:'manual'})
const missing=await fetch(`${origin}/konverter-page-that-does-not-exist`,{redirect:'manual'})
const robotsResponse=await fetch(`${origin}/robots.txt`)
const robots=await robotsResponse.text()
const healthResponse=await fetch(`${origin}/api/health`)
const globalIssues=[]
if(canonicalUrls.length!==routes.length)globalIssues.push('duplicate sitemap routes')
if(![301,308].includes(alias.status))globalIssues.push(`legacy guide alias status ${alias.status}`)
if(missing.status!==404)globalIssues.push(`missing page status ${missing.status}`)
if(robotsResponse.status!==200)globalIssues.push('robots unavailable')
if(healthResponse.status!==200)globalIssues.push('health endpoint unavailable')
if(!options.baseline&&!healthResponse.headers.get('content-type')?.includes('application/json'))globalIssues.push('health endpoint is not JSON')
if(!options.preview&&!robots.includes('OAI-SearchBot'))globalIssues.push('OAI-SearchBot not explicit (implicit permission may still apply)')
const result={checkedAt:new Date().toISOString(),origin,canonicalOrigin,sitemapStatus:sitemapResponse.status,routes:results,legacyAlias:{status:alias.status,location:alias.headers.get('location')},missingPageStatus:missing.status,healthStatus:healthResponse.status,robots,globalIssues}
if(options.out)await fs.writeFile(String(options.out),JSON.stringify(result,null,2)+'\n')
console.log(JSON.stringify({routes:results.length,pageViolations:results.filter(x=>x.violations.length).map(x=>({path:x.path,violations:x.violations})),globalIssues},null,2))
if(!options.baseline&&(globalIssues.length||results.some(x=>x.violations.length)))process.exitCode=1
