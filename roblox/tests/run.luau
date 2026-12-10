-- Executa todos os testes:  lune run roblox/tests/run.luau   (a partir da raiz do repositório)
local process = require("@lune/process")
local H = require("./harness")

local suites = {
	"./rules.spec",
	"./data.spec",
	"./shop.spec",
	"./crates.spec",
	"./rooms.spec",
}

for _, s in suites do
	local ok, err = pcall(function()
		require(s)(H)
	end)
	if not ok then
		H.results.failed += 1
		table.insert(H.results.failures, s .. " (carregamento): " .. tostring(err))
		print("✗ falha ao carregar " .. s .. ": " .. tostring(err))
	end
end

print(string.format("\n%d passaram, %d falharam", H.results.passed, H.results.failed))
if H.results.failed > 0 then
	for _, f in H.results.failures do
		print(" - " .. f)
	end
	process.exit(1)
end
