--!strict
-- Modelos 3D das armas de fogo. Vêm do exportador (scripts/roblox/export-weapon-models.ts: os modelos
-- procedurais do original convertidos em malhas, uma por acabamento) e são montados em
-- ReplicatedStorage.Assets.Weapons.<id> depois do upload. Cada peça carrega os atributos Finish/SkinRegion
-- usados pelas skins (Rules/SkinRules.lua).
--
-- Enquanto uma arma não foi importada, get() devolve nil e a interface mostra "modelo pendente de importação":
-- nenhum modelo genérico é colocado no lugar.

local ReplicatedStorage = game:GetService("ReplicatedStorage")

local WeaponModels = {}

function WeaponModels.has(id: string): boolean
	local assets = ReplicatedStorage:FindFirstChild("Assets")
	local folder = assets and assets:FindFirstChild("Weapons")
	local m = folder and folder:FindFirstChild(id)
	return m ~= nil and m:IsA("Model")
end

function WeaponModels.get(id: string): Model?
	local assets = ReplicatedStorage:FindFirstChild("Assets")
	local folder = assets and assets:FindFirstChild("Weapons")
	local m = folder and folder:FindFirstChild(id)
	if m and m:IsA("Model") then
		return m:Clone()
	end
	return nil
end

-- Peça de acessório (Assets.Weapons.Accessories.<modelPart>), quando importada.
function WeaponModels.accessory(modelPart: string): Model?
	local assets = ReplicatedStorage:FindFirstChild("Assets")
	local folder = assets and assets:FindFirstChild("Weapons")
	local acc = folder and folder:FindFirstChild("Accessories")
	local m = acc and acc:FindFirstChild(modelPart)
	if m and m:IsA("Model") then
		return m:Clone()
	end
	return nil
end

return WeaponModels
