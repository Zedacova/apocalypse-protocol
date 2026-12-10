--!strict
-- Limitador de frequência por chave (balde de fichas). Ex.: RateLimiter.new(5, 10) = até 5 seguidas,
-- recarregando 5 fichas a cada 10 s.

local RateLimiter = {}
RateLimiter.__index = RateLimiter

export type RateLimiter = typeof(setmetatable(
	{} :: { capacity: number, perSecond: number, buckets: { [any]: { tokens: number, t: number } }, clock: () -> number },
	RateLimiter
))

function RateLimiter.new(capacity: number, windowSeconds: number, clock: (() -> number)?): RateLimiter
	return setmetatable({
		capacity = capacity,
		perSecond = capacity / windowSeconds,
		buckets = {},
		clock = clock or os.clock,
	}, RateLimiter)
end

function RateLimiter.allow(self: RateLimiter, key: any, cost: number?): boolean
	local now = self.clock()
	local b = self.buckets[key]
	if not b then
		b = { tokens = self.capacity, t = now }
		self.buckets[key] = b
	end
	b.tokens = math.min(self.capacity, b.tokens + (now - b.t) * self.perSecond)
	b.t = now
	local c = cost or 1
	if b.tokens >= c then
		b.tokens -= c
		return true
	end
	return false
end

function RateLimiter.forget(self: RateLimiter, key: any)
	self.buckets[key] = nil
end

return RateLimiter
