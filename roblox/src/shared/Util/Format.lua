--!strict
-- Formatação de números para a interface em pt-BR (separador de milhar ".", decimal ",").

local Format = {}

function Format.thousands(n: number): string
	local negative = n < 0
	local s = tostring(math.floor(math.abs(n) + 0.5))
	local out = s:reverse():gsub("(%d%d%d)", "%1."):reverse()
	if out:sub(1, 1) == "." then
		out = out:sub(2)
	end
	return (if negative then "-" else "") .. out
end

function Format.decimal(n: number, places: number): string
	local s = string.format("%." .. tostring(places) .. "f", n)
	return (s:gsub("%.", ","))
end

-- Probabilidades guardadas em pontos-base (1/10000): 1234 -> "12,34%".
function Format.basisPoints(bp: number): string
	return Format.decimal(bp / 100, 2) .. "%"
end

function Format.percent(fraction: number): string
	return tostring(math.floor(fraction * 100 + 0.5)) .. "%"
end

return Format
