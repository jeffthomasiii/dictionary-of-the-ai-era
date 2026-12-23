// Build-only projection. Preserve website collation and pronunciation overrides.
const fs = require('node:fs')
const assert = require('node:assert/strict')
const read = path => fs.readFileSync(__dirname + '/../../' + path, 'utf8')
const terms = JSON.parse(read('data/terms.json'))
const speech = JSON.parse(read('assets/js/app.js').match(/const speechOverrides = (\{[^;]+\});/)[1])
const daily = read('assets/js/word-of-the-day.js')
function section(from, to) {
  const start = daily.indexOf(from)
  const end = daily.indexOf(to, start)
  assert(start >= 0 && end > start, 'Update the watch adapter for ' + from)
  return daily.slice(start, end)
}
const settings = section('const TIME_ZONE', 'if (!document.querySelector')
const config = name => settings.match(new RegExp("const " + name + " = '([^']+)'"))[1]
const records = terms.map(({slug, term, definition, aliases, added}) => {
  assert(slug && term && definition && Array.isArray(aliases) && /^\d{4}-\d\d-\d\d$/.test(added))
  return {slug, term, definition, aliases, added, speak: speech[slug] || term}
}).sort((a,b) => a.slug.localeCompare(b.slug, 'en-US'))
assert.equal(new Set(records.map(t => t.slug)).size, terms.length)
const data = {records, zone: config('TIME_ZONE'), start: config('START_DATE'),
  version: config('ALGORITHM_VERSION'), window: Number(settings.match(/NO_REPEAT_DAYS = (\d+)/)[1])}
const dir = __dirname + '/build/generated/watchAssets'
fs.mkdirSync(dir, {recursive:true})
if (!process.argv.includes('--test')) fs.writeFileSync(dir + '/dictionary.json', JSON.stringify(data))
if (process.argv.includes('--test')) {
  // Generate a test oracle from the site's selector, outside the APK.
  const source = settings + section('const isYmd', 'const icons') +
    section('function getEpochLexDate', 'function categoryClass') + '\n buildSchedule(terms, "2027-03-16")'
  const schedule = require('node:vm').runInNewContext(source, {terms}, {timeout:15000})
  assert(schedule.size > 90)
  const expected = Object.fromEntries(Array.from(schedule, ([date,t]) => [date,t.slug]))
  fs.writeFileSync(__dirname + '/build/daily-test.json', JSON.stringify(expected))
  console.log(records.length, 'entries,', schedule.size, 'reference dates', expected['2026-12-22'])
}
