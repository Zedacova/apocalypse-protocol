--!strict
-- Sinal mínimo (conectar / disparar / desconectar) para o estado do cliente.

export type Connection = { Disconnect: (Connection) -> () }

local Signal = {}
Signal.__index = Signal

function Signal.new()
	return setmetatable({ _handlers = {} :: { [any]: (...any) -> () } }, Signal)
end

function Signal.Connect(self: any, fn: (...any) -> ()): Connection
	local key = {}
	self._handlers[key] = fn
	return {
		Disconnect = function()
			self._handlers[key] = nil
		end,
	} :: any
end

function Signal.Fire(self: any, ...: any)
	for _, fn in self._handlers do
		task.spawn(fn, ...)
	end
end

return Signal
