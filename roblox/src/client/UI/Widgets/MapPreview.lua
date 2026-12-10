--!strict
-- Prévia vista de cima de um mapa. Usa a imagem enviada (Config/AssetIds.MapPreview) quando existir; senão
-- desenha a partir de Generated/Maps.lua (as células reais do mapa, mesma coloração de client/mapPreview.ts),
-- uma faixa de quadro por sequência de cor (RLE), então funciona sem upload.

local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Shared = ReplicatedStorage:WaitForChild("Shared")
local Maps = require(Shared.Generated.Maps)
local AssetIds = require(Shared.Config.AssetIds)

local MapPreview = {}

function MapPreview.build(mapId: string, size: UDim2): Frame
	local holder = Instance.new("Frame")
	holder.Name = "MapPreview_" .. mapId
	holder.BackgroundColor3 = Color3.fromRGB(12, 12, 24)
	holder.BorderSizePixel = 0
	holder.Size = size
	holder.ClipsDescendants = true
	local ratio = Instance.new("UIAspectRatioConstraint")
	ratio.AspectRatio = 1
	ratio.Parent = holder
	local uri = AssetIds.uri((AssetIds.MapPreview :: any)[mapId])
	if uri then
		local img = Instance.new("ImageLabel")
		img.BackgroundTransparency = 1
		img.Size = UDim2.fromScale(1, 1)
		img.Image = uri
		img.ResampleMode = Enum.ResamplerMode.Pixelated
		img.Parent = holder
		return holder
	end
	local map = (Maps.Maps :: any)[mapId]
	if not map then
		return holder
	end
	local pv = map.preview
	local n = pv.size
	local cell = 1 / n
	for y, row in pv.rows do
		local x = 0
		for i = 1, #row, 2 do
			local idx, run = row[i], row[i + 1]
			if idx ~= 1 then -- índice 1 = fundo (já é a cor do quadro)
				local col = pv.palette[idx]
				local f = Instance.new("Frame")
				f.BorderSizePixel = 0
				f.BackgroundColor3 = Color3.fromRGB(col[1], col[2], col[3])
				f.Position = UDim2.fromScale(x * cell, (y - 1) * cell)
				f.Size = UDim2.fromScale(run * cell + 0.0005, cell + 0.0005)
				f.Parent = holder
			end
			x += run
		end
	end
	return holder
end

return MapPreview
