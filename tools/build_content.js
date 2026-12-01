// Bundles the English content of the tirgul app into data/content.json and
// copies the recordings it needs. Usage: node tools/build_content.js ../tirgul
const fs = require('fs');
const path = require('path');
const src = path.resolve(process.argv[2] || '../tirgul');
const out = path.resolve(__dirname, '..');
const manifest = JSON.parse(fs.readFileSync(path.join(src, 'content/manifest.json'), 'utf8'));

function slug(en) {
  return String(en).toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
}
const WORLD_META = {
  A1: { icon: '🌱', hue: 130 }, A2: { icon: '🏖️', hue: 190 }, B1: { icon: '🌋', hue: 20 },
  B2: { icon: '🏰', hue: 265 }, C1: { icon: '🌌', hue: 225 }, g5: { icon: '🎒', hue: 45 }, g8: { icon: '🎓', hue: 330 },
};
const worlds = [];
for (const l of manifest.ladderLevels) {
  worlds.push({ id: l.id, name: l.id + ' · ' + l.name, desc: l.description, icon: WORLD_META[l.id].icon, hue: WORLD_META[l.id].hue, stages: [] });
}
worlds.push({ id: 'g5', name: 'כיתה ה׳', desc: 'המילים והמשפטים מבית הספר', icon: '🎒', hue: 45, stages: [] });
worlds.push({ id: 'g8', name: 'כיתה ח׳', desc: 'המילים והמשפטים מבית הספר', icon: '🎓', hue: 330, stages: [] });
const byId = {}; worlds.forEach(w => { byId[w.id] = w; });

const audio = new Set();
const pickItem = (it, sent) => {
  const o = { en: it.en, he: it.he };
  if (it.heM) o.heM = it.heM;
  if (it.group) o.group = it.group;
  if (sent && it.blank && it.en.toLowerCase().indexOf(String(it.blank).toLowerCase()) >= 0) o.blank = it.blank;
  if (sent && Array.isArray(it.choices)) o.choices = it.choices;
  audio.add(slug(it.en));
  return o;
};
const topics = manifest.topics.filter(t => t.type === 'vocab');
topics.sort((a, b) => (a.ladder && b.ladder) ? (a.ladder.unit - b.ladder.unit) : ((a.order || 0) - (b.order || 0)));
for (const t of topics) {
  const c = JSON.parse(fs.readFileSync(path.join(src, 'content', t.id + '.json'), 'utf8'));
  const w = t.track === 'ladder' ? byId[t.ladder.level] : byId['g' + t.grade];
  if (!w) continue;
  w.stages.push({
    id: t.id, name: String(t.name).replace(/^אנגלית — /, ''), icon: t.icon || '🔤',
    words: (c.words || []).map(x => pickItem(x, false)),
    sentences: (c.sentences || []).map(x => pickItem(x, true)),
  });
}
fs.writeFileSync(path.join(out, 'data/content.json'), JSON.stringify({ worlds: worlds.filter(w => w.stages.length) }));
let copied = 0, missing = 0;
for (const s of audio) {
  const from = path.join(src, 'audio/en', s + '.mp3');
  if (fs.existsSync(from)) { fs.copyFileSync(from, path.join(out, 'audio/en', s + '.mp3')); copied++; } else missing++;
}
console.log('worlds', worlds.map(w => w.id + ':' + w.stages.length).join(' '), '| audio copied', copied, 'missing', missing);
