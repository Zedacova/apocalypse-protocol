--!strict
-- Acesso aos remotes do servidor (Shared/Net.lua). Toda chamada volta como { ok, err, ... } mesmo se o remote
-- falhar, e o texto de erro em português vem de Net.Errors.

local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Net = require(ReplicatedStorage:WaitForChild("Shared"):WaitForChild("Net"))

local Remote = {}

local folder: Folder? = nil
local function remotes(): Folder
	if not folder then
		folder = Net.folder()
	end
	return folder :: Folder
end

function Remote.call(name: string, payload: any?): any
	local fn = remotes():WaitForChild(name, 20) :: RemoteFunction?
	if not fn then
		return { ok = false, err = "store_unavailable" }
	end
	local ok, res = pcall(function()
		return fn:InvokeServer(payload)
	end)
	if not ok or type(res) ~= "table" then
		return { ok = false, err = "store_unavailable" }
	end
	return res
end

function Remote.on(name: string, handler: (...any) -> ()): RBXScriptConnection
	local ev = remotes():WaitForChild(name) :: RemoteEvent
	return ev.OnClientEvent:Connect(handler)
end

-- Texto da resposta de erro (mensagem do servidor quando houver, senão o texto padronizado).
function Remote.errorText(res: any): string
	if type(res) ~= "table" then
		return Net.Errors.store_unavailable
	end
	if type(res.message) == "string" and res.message ~= "" then
		return res.message
	end
	return Net.Errors[res.err or ""] or ("Erro: " .. tostring(res.err))
end

return Remote
