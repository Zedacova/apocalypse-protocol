--!strict
-- Aplicação das skins por região sobre modelos de arma. Só aparência: nada aqui toca em atributos de jogo.
--
-- Convenção dos modelos (gerados por scripts/roblox/export-weapon-models.ts e montados em
-- ReplicatedStorage.Assets.Weapons.<id>): cada BasePart tem os atributos
--   Finish      chave do acabamento original (Generated/Finishes.lua ou própria da arma)
--   SkinRegion  Metal | Polimero | Madeira | Detalhe | Optica | Brilho
--   BaseColor   (opcional) cor original quando o acabamento é próprio da arma (hex)
--   BaseMetal / BaseRough  (opcionais) metal e rugosidade originais desse acabamento próprio

local Shared = script.Parent.Parent
local Skins = require(Shared.Config.Skins)
local Finishes = require(Shared.Generated.Finishes)

local SkinRules = {}

export type Appearance = { Color: Color3, Material: Enum.Material, Reflectance: number, Transparency: number }

-- Tradução de um acabamento PBR do original para os materiais do Roblox. Os valores `fallback*` descrevem um
-- acabamento próprio de uma arma (que não está em Generated/Finishes.lua): cor, metal, rugosidade e região.
function SkinRules.finishAppearance(
	finishKey: string,
	fallbackHex: string?,
	fallbackMetal: number?,
	fallbackRough: number?,
	fallbackRegion: string?
): Appearance?
	local f = (Finishes :: any)[finishKey]
	local colorHex = if f then f.color else fallbackHex
	if not colorHex then
		return nil
	end
	local metal = if f then f.metalness else (fallbackMetal or 0.5)
	local rough = if f then f.roughness else (fallbackRough or 0.5)
	local region = Skins.FinishRegion[finishKey] or (if f then nil else fallbackRegion)
	local material: Enum.Material
	if finishKey == "lens" then
		material = Enum.Material.Glass
	elseif region == "Madeira" and finishKey ~= "bone" then
		material = Enum.Material.Wood
	elseif metal >= 0.5 then
		material = Enum.Material.Metal
	elseif finishKey == "rubber" then
		material = Enum.Material.Fabric
	else
		material = Enum.Material.SmoothPlastic
	end
	local reflect = if metal >= 0.5 then math.clamp((1 - rough) * 0.3, 0, 0.3) else 0
	local transparency = if f and f.transparent then 1 - (f.opacity or 1) else 0
	return { Color = Color3.fromHex(colorHex), Material = material, Reflectance = reflect, Transparency = transparency }
end

-- Aparência final de uma peça com a skin: a região trocada pela skin, ou o acabamento original da peça.
function SkinRules.partAppearance(
	skinId: string,
	finishKey: string,
	region: string,
	baseHex: string?,
	baseMetal: number?,
	baseRough: number?
): Appearance?
	local skin = Skins.get(skinId)
	if skin and region ~= "Optica" and region ~= "Brilho" then
		local override = skin.regions[region]
		if override then
			return SkinRules.finishAppearance(override, nil)
		end
	end
	return SkinRules.finishAppearance(finishKey, baseHex, baseMetal, baseRough, region)
end

-- Aplica a skin a um modelo (cópia local: interface ou arma na mão). Retorna quantas peças foram tratadas.
function SkinRules.apply(model: Instance, skinId: string): number
	local n = 0
	for _, d in model:GetDescendants() do
		if d:IsA("BasePart") then
			local finishKey = d:GetAttribute("Finish")
			local region = d:GetAttribute("SkinRegion")
			-- lentes e miras luminosas mantêm a aparência importada (vidro, Neon), com qualquer skin
			if type(finishKey) == "string" and type(region) == "string" and region ~= "Optica" and region ~= "Brilho" then
				local baseHex = d:GetAttribute("BaseColor")
				local baseMetal, baseRough = d:GetAttribute("BaseMetal"), d:GetAttribute("BaseRough")
				local a = SkinRules.partAppearance(
					skinId,
					finishKey,
					region,
					if type(baseHex) == "string" then baseHex else nil,
					if type(baseMetal) == "number" then baseMetal else nil,
					if type(baseRough) == "number" then baseRough else nil
				)
				if a then
					d.Color = a.Color
					d.Material = a.Material
					d.Reflectance = a.Reflectance
					d.Transparency = a.Transparency
					n += 1
				end
			end
		end
	end
	return n
end

return SkinRules
