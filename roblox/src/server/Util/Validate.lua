--!strict
-- Validação estrita dos payloads vindos do cliente: tipos exatos, limites, e nenhum campo extra.
-- Uso: local ok = Validate.shape(payload, { code = Validate.string(1, 16), password = Validate.optional(Validate.string(0, 32)) })

local Validate = {}

export type Check = (any) -> boolean

function Validate.string(minLen: number, maxLen: number): Check
	return function(v)
		if type(v) ~= "string" then
			return false
		end
		local n = utf8.len(v)
		return n ~= nil and n >= minLen and n <= maxLen and #v <= maxLen * 4
	end
end

function Validate.boolean(): Check
	return function(v)
		return type(v) == "boolean"
	end
end

function Validate.integer(lo: number, hi: number): Check
	return function(v)
		return type(v) == "number" and v == v and v % 1 == 0 and v >= lo and v <= hi
	end
end

function Validate.number(lo: number, hi: number): Check
	return function(v)
		return type(v) == "number" and v == v and v >= lo and v <= hi
	end
end

function Validate.enum(values: { any }): Check
	local set = {}
	for _, x in values do
		set[x] = true
	end
	return function(v)
		return set[v] == true
	end
end

function Validate.optional(check: Check): Check
	return function(v)
		return v == nil or check(v)
	end
end

function Validate.table(fields: { [string]: Check }): Check
	return function(v)
		return Validate.shape(v, fields)
	end
end

-- Tabela simples com exatamente os campos conhecidos (campos extras ou metatables = inválido).
function Validate.shape(v: any, fields: { [string]: Check }): boolean
	if type(v) ~= "table" or getmetatable(v) ~= nil then
		return false
	end
	local count = 0
	for k, x in v do
		count += 1
		if count > 32 then
			return false
		end
		if type(k) ~= "string" then
			return false
		end
		local check = fields[k]
		if not check or not check(x) then
			return false
		end
	end
	for k, check in fields do
		if v[k] == nil and not check(nil) then
			return false
		end
	end
	return true
end

return Validate
