--!strict
-- Identidade visual do menu: militar/tático escuro, destaque cáqui (referências do projeto), tipografia
-- condensada em caixa alta para títulos (Oswald) e texto corrido legível (Builder Sans).

local Theme = {}

Theme.Color = {
	Bg = Color3.fromRGB(10, 11, 12),
	Panel = Color3.fromRGB(17, 18, 19),
	PanelHi = Color3.fromRGB(26, 27, 28),
	Line = Color3.fromRGB(48, 49, 48),
	Accent = Color3.fromRGB(184, 175, 143), -- cáqui das referências (JOGAR selecionado, barras dos controles)
	AccentDim = Color3.fromRGB(120, 114, 92),
	OnAccent = Color3.fromRGB(16, 16, 14),
	Text = Color3.fromRGB(234, 230, 220),
	TextDim = Color3.fromRGB(150, 147, 138),
	TextMute = Color3.fromRGB(96, 95, 90),
	Danger = Color3.fromRGB(200, 72, 60),
	Ok = Color3.fromRGB(122, 170, 104),
	Warn = Color3.fromRGB(214, 168, 72),
	Track = Color3.fromRGB(52, 52, 50),
	Knob = Color3.fromRGB(240, 238, 232),
	Overlay = Color3.fromRGB(0, 0, 0),
}

Theme.Font = {
	Display = Font.new("rbxasset://fonts/families/Oswald.json", Enum.FontWeight.Bold),
	DisplayMed = Font.new("rbxasset://fonts/families/Oswald.json", Enum.FontWeight.Medium),
	Body = Font.new("rbxasset://fonts/families/BuilderSans.json", Enum.FontWeight.Regular),
	BodyBold = Font.new("rbxasset://fonts/families/BuilderSans.json", Enum.FontWeight.Bold),
	Mono = Font.new("rbxasset://fonts/families/RobotoMono.json", Enum.FontWeight.Bold),
}

Theme.Size = {
	Title = 44,
	H1 = 30,
	H2 = 22,
	Label = 17,
	Body = 16,
	Small = 13,
	Button = 52,
	Pad = 24,
}

Theme.Tween = {
	Fast = TweenInfo.new(0.12, Enum.EasingStyle.Quad, Enum.EasingDirection.Out),
	Med = TweenInfo.new(0.24, Enum.EasingStyle.Quart, Enum.EasingDirection.Out),
	Slow = TweenInfo.new(0.45, Enum.EasingStyle.Quart, Enum.EasingDirection.Out),
}

return Theme
