/**
 * Exporta os modelos 3D das armas (os mesmos modelos procedurais do jogo, src/client/render/weaponModels.ts)
 * para importação no Roblox Studio.
 *
 *   npx tsx scripts/roblox/export-weapon-models.ts [--only=warden,marshal]      (npm run roblox:export-models)
 *
 * Saída em roblox/assets/export/models/ (fora do git: arquivos gerados):
 *   weapons/<id>.obj        um objeto por (peça móvel × acabamento): o 3D Importer do Studio cria um MeshPart
 *                           para cada um, com o nome "<peça>__<acabamento>__<n>"
 *   accessories/<nome>.obj  acessórios que o original constrói como peças (miniReflex, tubeDot, brake)
 *   manifest.json           para cada objeto: acabamento original, região de skin, cor, metal/rugosidade,
 *                           transparência e brilho — lido por ApplyWeaponManifest.lua no Studio
 *   ApplyWeaponManifest.lua script para a barra de comandos do Studio: grava os atributos Finish/SkinRegion/
 *                           BaseColor e a aparência original em cada MeshPart importado
 *
 * Unidades: metros do jogo × (1 / 0,28) = studs (mesma escala de todo o projeto Roblox).
 * Nada no código original é alterado: os meshes já vêm nomeados pelo acabamento (gunKit.ts build()).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { WEAPON_IDS } from '../../src/shared/weapons';
import { brake, buildWeapon, miniReflex, tubeDot } from '../../src/client/render/weaponModels';
import { GunBuilder } from '../../src/client/render/gunKit';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = join(ROOT, 'roblox/assets/export/models');
const STUDS = 1 / 0.28;
const only = process.argv.slice(2).find((a) => a.startsWith('--only='))?.slice(7).split(',');

// Mesma tabela de roblox/src/shared/Config/Skins.lua (Skins.FinishRegion).
const FINISH_REGION: Record<string, string> = {
  steel: 'Metal', blued: 'Metal', bare: 'Metal', alu: 'Metal', gunBlue: 'Metal', blackened: 'Metal', casehard: 'Metal',
  nickel: 'Metal', engraved: 'Metal', lead: 'Metal', polymer: 'Polimero', olive: 'Polimero', tan: 'Polimero', rubber: 'Polimero',
  wood: 'Madeira', walnut: 'Madeira', walnutCheck: 'Madeira', rosewood: 'Madeira', rosewoodCheck: 'Madeira', oxblood: 'Madeira',
  bone: 'Madeira', brass: 'Detalhe', copper: 'Detalhe', gold: 'Detalhe', agedCopper: 'Detalhe', lens: 'Optica',
};

const hex = (c: THREE.Color) => '#' + c.getHexString();

interface PartInfo {
  name: string; part: string; finish: string; region: string; color: string;
  metalness: number; roughness: number; opacity: number; emissive: boolean; triangles: number;
}

/** Região de skin de um acabamento próprio da arma (ex. "deadwood:engraved"), pelas propriedades do material. */
function regionOf(finish: string, mat: THREE.MeshStandardMaterial): string {
  if (FINISH_REGION[finish]) return FINISH_REGION[finish];
  if (finish === 'paint') return 'Detalhe';
  if (mat.transparent && mat.opacity < 0.9) return 'Optica';
  if (finish === 'reticle' || finish === 'glow' || (mat.emissive && mat.emissive.getHex() !== 0 && mat.emissiveIntensity > 0)) return 'Brilho';
  const k = finish.toLowerCase();
  if (/brass|gold|copper|inlay/.test(k)) return 'Detalhe';
  if (/wood|walnut|rosewood|bone|stock|grip|panel|ivory|horn|plank|board/.test(k) && mat.metalness < 0.5) return 'Madeira';
  if (mat.metalness >= 0.5) return 'Metal';
  return 'Polimero';
}

function exportGroup(group: THREE.Object3D, file: string): PartInfo[] {
  group.updateMatrixWorld(true);
  const lines: string[] = ['# Apocalypse Protocol — exportado de src/client/render (escala: studs)'];
  const parts: PartInfo[] = [];
  const counts = new Map<string, number>();
  let vBase = 1;
  group.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || !mesh.visible) return;
    const mat = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as THREE.MeshStandardMaterial;
    const geo = mesh.geometry as THREE.BufferGeometry;
    const pos = geo.getAttribute('position');
    if (!pos || pos.count === 0) return;
    // peça móvel = primeiro ancestral nomeado abaixo da raiz (slide, mag, bolt...)
    let part = 'body';
    for (let p = mesh.parent; p && p !== group; p = p.parent) if (p.name) part = p.name;
    // peças soltas (não mescladas): retículo (material sem luz), lente, brilho (emissivo) ou pintura
    const basic = (mat as THREE.Material).type === 'MeshBasicMaterial';
    const glowing = !basic && !!mat.emissive && mat.emissive.getHex() !== 0 && mat.emissiveIntensity > 0;
    const finish = mesh.name || (basic ? 'reticle' : mat.transparent ? 'lens' : glowing ? 'glow' : 'paint');
    const base = `${part}__${finish.replace(/[^A-Za-z0-9]/g, '_')}`;
    const n = (counts.get(base) ?? 0) + 1;
    counts.set(base, n);
    const name = `${base}__${n}`;
    lines.push(`o ${name}`);
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld).multiplyScalar(STUDS);
      lines.push(`v ${v.x.toFixed(5)} ${v.y.toFixed(5)} ${v.z.toFixed(5)}`);
    }
    const idx = geo.getIndex();
    const tri = idx ? idx.count / 3 : pos.count / 3;
    for (let t = 0; t < tri; t++) {
      const a = idx ? idx.getX(t * 3) : t * 3, b = idx ? idx.getX(t * 3 + 1) : t * 3 + 1, c = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
      lines.push(`f ${a + vBase} ${b + vBase} ${c + vBase}`);
    }
    vBase += pos.count;
    parts.push({
      name, part, finish, region: regionOf(finish, mat), color: hex(glowing ? mat.emissive : mat.color),
      metalness: mat.metalness ?? 0, roughness: mat.roughness ?? 1, opacity: mat.transparent ? mat.opacity : 1, emissive: glowing || basic, triangles: tri,
    });
  });
  writeFileSync(file, lines.join('\n') + '\n');
  return parts;
}

function luaString(s: string) { return JSON.stringify(s); }

function main() {
  mkdirSync(join(OUT, 'weapons'), { recursive: true });
  mkdirSync(join(OUT, 'accessories'), { recursive: true });
  // com --only, as armas já exportadas antes continuam no manifesto (e no script do Studio)
  const prevFile = join(OUT, 'manifest.json');
  const manifest: Record<string, { file: string; triangles: number; parts: PartInfo[] }> =
    only && existsSync(prevFile) ? JSON.parse(readFileSync(prevFile, 'utf8')).weapons ?? {} : {};
  for (const id of only ?? WEAPON_IDS) {
    const w = buildWeapon(id, null, 0);
    const file = join(OUT, 'weapons', `${id}.obj`);
    const parts = exportGroup(w.group, file);
    const tris = parts.reduce((a, p) => a + p.triangles, 0);
    manifest[id] = { file: file.slice(ROOT.length + 1), triangles: tris, parts };
    console.log(`${id.padEnd(14)} ${String(parts.length).padStart(3)} objetos ${String(tris).padStart(7)} triângulos`);
  }
  // acessórios que existem como peças no original, com os mesmos parâmetros das armas que os usam
  // (trilho em y = 0,0085 acima do topo, como nas armas): miniReflex e tubeDot das SMGs, brake das pistolas grandes.
  // Supressor e carregador estendido não existem como peças separadas (são integrados a armas específicas).
  const acc: Record<string, { file: string; parts: PartInfo[] }> = {};
  for (const [name, build] of [
    ['miniReflex', (k: GunBuilder) => miniReflex(k, -0.025, 0.0085 + 0.022, 0.0085)],
    ['tubeDot', (k: GunBuilder) => tubeDot(k, 0.008, -0.064, 0.0085 + 0.034, 0.0085)],
    ['brake', (k: GunBuilder) => brake(k, 0, 0.038, 0, 0.012, 2, 'blued')],
  ] as const) {
    const k = new GunBuilder();
    build(k);
    const root = k.build();
    const file = join(OUT, 'accessories', `${name}.obj`);
    acc[name] = { file: file.slice(ROOT.length + 1), parts: exportGroup(root, file) };
    console.log(`acessório ${name}: ${acc[name].parts.length} objetos`);
  }
  writeFileSync(join(OUT, 'manifest.json'), JSON.stringify({ studsPerMeter: STUDS, weapons: manifest, accessories: acc }, null, 1));

  // script da barra de comandos do Studio: aplica atributos e aparência original aos MeshParts importados
  const rows: string[] = [];
  for (const [id, m] of Object.entries(manifest)) for (const p of m.parts) {
    rows.push(`\t{ ${luaString(id)}, ${luaString(p.name)}, ${luaString(p.finish)}, ${luaString(p.region)}, ${luaString(p.color)}, ${p.metalness}, ${p.roughness}, ${p.opacity} },`);
  }
  for (const [id, m] of Object.entries(acc)) for (const p of m.parts) {
    rows.push(`\t{ ${luaString('Accessories/' + id)}, ${luaString(p.name)}, ${luaString(p.finish)}, ${luaString(p.region)}, ${luaString(p.color)}, ${p.metalness}, ${p.roughness}, ${p.opacity} },`);
  }
  const lua = `-- GERADO por scripts/roblox/export-weapon-models.ts. Cole na barra de comandos do Roblox Studio DEPOIS de
-- importar os .obj (3D Importer) e organizar cada arma como Model em ReplicatedStorage.Assets.Weapons.<id>
-- (acessórios em ReplicatedStorage.Assets.Weapons.Accessories.<nome>). Grava em cada MeshPart os atributos
-- Finish / SkinRegion / BaseColor / BaseMetal / BaseRough usados pelas skins e aplica a aparência original. Pode rodar várias vezes.
local SkinRules = require(game.ReplicatedStorage.Shared.Rules.SkinRules)
local root = game.ReplicatedStorage.Assets.Weapons
local rows = {
${rows.join('\n')}
}
local done, missing = 0, 0
for _, r in rows do
	local modelPath, partName, finish, region, color, metal, rough, opacity = table.unpack(r)
	local model = root
	for seg in string.gmatch(modelPath, "[^/]+") do
		model = model and model:FindFirstChild(seg)
	end
	local part = model and model:FindFirstChild(partName, true)
	if part and part:IsA("BasePart") then
		part:SetAttribute("Finish", finish)
		part:SetAttribute("SkinRegion", region)
		part:SetAttribute("BaseColor", color)
		part:SetAttribute("BaseMetal", metal)
		part:SetAttribute("BaseRough", rough)
		local ap = SkinRules.finishAppearance(finish, color, metal, rough, region)
		if ap then
			part.Color, part.Material, part.Reflectance = ap.Color, ap.Material, ap.Reflectance
			part.Transparency = 1 - opacity
		end
		if region == "Brilho" then
			part.Material = Enum.Material.Neon -- retículos e miras luminosas (emissivos no original)
		end
		part.Anchored, part.CanCollide, part.CanQuery, part.CanTouch = true, false, false, false
		done += 1
	else
		missing += 1
	end
end
print(string.format("[Apocalypse Protocol] %d peças configuradas, %d não encontradas", done, missing))
`;
  writeFileSync(join(OUT, 'ApplyWeaponManifest.lua'), lua);
  console.log(`\nmanifesto: ${join(OUT, 'manifest.json').slice(ROOT.length + 1)}`);
}

main();
