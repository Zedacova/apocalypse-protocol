#!/usr/bin/env bash
# Instala ou atualiza o Apocalypse Protocol num VPS Ubuntu (rodar como root).
#   Primeira vez:  bash /www/wwwroot/jogo/deploy/instalar.sh
#   Depois:        atualizar-jogo
# Instala o Node 22 se faltar, baixa a versão mais nova do GitHub, monta o jogo
# e deixa o servidor rodando como serviço (liga sozinho e reinicia se cair).
set -euo pipefail

DIR="$(cd "$(dirname "$(readlink -f "$0")")/.." && pwd)"
PORT="${PORT:-8080}"

if [ "$(id -u)" -ne 0 ]; then echo "Rode como root."; exit 1; fi

echo "==> Pasta do jogo: $DIR"

if ! command -v git >/dev/null; then apt-get update && apt-get install -y git; fi

NODE_OK=0
if command -v node >/dev/null; then
  [ "$(node -p 'process.versions.node.split(".")[0]')" -ge 20 ] && NODE_OK=1
fi
if [ "$NODE_OK" -ne 1 ]; then
  echo "==> Instalando Node.js 22"
  apt-get update && apt-get install -y curl ca-certificates
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  apt-get install -y nodejs
fi
echo "==> Node $(node -v)"

cd "$DIR"
echo "==> Baixando a versão mais nova"
git pull --ff-only

echo "==> Instalando dependências e montando o jogo"
npm ci --include=dev --no-audit --no-fund
npm run build

echo "==> Configurando o serviço"
cat > /etc/systemd/system/apocalypse.service <<UNIT
[Unit]
Description=Apocalypse Protocol
After=network.target

[Service]
WorkingDirectory=$DIR
Environment=PORT=$PORT
Environment=PATH=$(dirname "$(command -v node)"):/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
ExecStart=$(command -v npm) start
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload
systemctl enable apocalypse >/dev/null 2>&1
systemctl restart apocalypse

ln -sf "$DIR/deploy/instalar.sh" /usr/local/bin/atualizar-jogo
chmod +x "$DIR/deploy/instalar.sh"

if command -v ufw >/dev/null && ufw status | grep -q "Status: active"; then
  ufw allow "$PORT/tcp" >/dev/null || true
fi

echo "==> Esperando o servidor ligar"
for _ in $(seq 1 30); do
  if curl -fsS "http://127.0.0.1:$PORT/health" >/dev/null 2>&1; then
    IP="$(curl -fsS -4 -m 5 https://ifconfig.me 2>/dev/null || hostname -I | awk '{print $1}')"
    echo
    echo "PRONTO! O jogo está no ar em: http://$IP:$PORT"
    echo "Para atualizar no futuro, digite: atualizar-jogo"
    exit 0
  fi
  sleep 1
done
echo "O servidor não respondeu. Veja o erro com: journalctl -u apocalypse -n 50"
exit 1
