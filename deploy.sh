#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
state=.exafslive
config="$state/site.env"
die() { echo "$*" >&2; exit 1; }
compose() { docker compose --env-file "$config" "$@"; }

if [[ ${1:-} == stop ]]; then
    [[ -f $config ]] || die '尚未部署。'
    compose stop
    exit
fi
[[ $# -le 2 ]] || die '用法：./deploy.sh [服务器 IPv4 地址 [端口]]，或 ./deploy.sh stop'
docker compose version >/dev/null 2>&1 || die '请先安装 Docker 和 Docker Compose v2。'

umask 077
mkdir -p "$state"
exec 9>"$state/setup.lock"
flock -n 9 || die '另一次部署正在进行。'

if [[ -f $config ]]; then
    ip=$(sed -n 's/^EXAFS_IP=//p' "$config")
    port=$(sed -n 's/^EXAFS_PORT=//p' "$config")
    [[ ${1:-$ip} == "$ip" && ${2:-$port} == "$port" ]] ||
        die "此部署已配置为 $ip:$port。运行 ./deploy.sh 可按原地址启动。"
else
    ip=${1:-$(ip -4 route get 1.1.1.1 2>/dev/null | awk '{for(i=1;i<NF;i++) if($i=="src"){print $(i+1);exit}}' || true)}
    port=${2:-8443}
    [[ $ip =~ ^[0-9]+(\.[0-9]+){3}$ ]] &&
        ip -4 -o addr show | awk '{split($4,a,"/"); print a[1]}' | grep -Fx "$ip" >/dev/null ||
        die '请指定服务器的内网地址，例如 ./deploy.sh 192.168.1.20'
    [[ $port =~ ^[1-9][0-9]{0,4}$ ]] && ((port <= 65535)) || die '端口范围是 1–65535。'
    while [[ -n $(ss -H -ltn "sport = :$port") ]]; do
        [[ $# -lt 2 && $port -lt 65535 ]] || die "端口 $port 已占用，请换一个端口。"
        ((port+=1))
    done
    echo "部署地址 https://$ip:$port，登录账号 exafs"
    IFS= read -rs -p '设置网页登录密码：' password || die '需要输入网页登录密码。'
    echo
    IFS= read -rs -p '再次输入密码：' confirmation || die '需要确认密码。'
    echo
    [[ -n $password && $password == "$confirmation" ]] || die '两次密码需相同且非空。'

    mkdir -p "$state/tls"
    openssl req -x509 -newkey rsa:3072 -sha256 -nodes -days 365 \
        -subj "/CN=$ip" -addext "subjectAltName=IP:$ip" -addext 'basicConstraints=critical,CA:FALSE' \
        -addext 'extendedKeyUsage=serverAuth' -keyout "$state/tls/privkey.pem" \
        -out "$state/tls/fullchain.pem" 2>"$state/cert.log" || die "生成证书失败，请查看 $state/cert.log。"
    { printf 'exafs:'; printf '%s\n' "$password" | openssl passwd -6 -stdin; } >"$state/users.htpasswd"
    unset password confirmation
    # The proxy worker reads this bind-mounted file. The host directory stays private.
    chmod 0644 "$state/users.htpasswd"
    sed -e 's@/run/exafs-researcher1/http.sock@/run/exafs/http.sock@g' \
        -e 's/researcher1/exafs/g' -e "s/xafs.example.org/$ip/g" \
        deploy/nginx.conf.example >"$state/nginx.conf"
    origin="https://$ip"; [[ $port == 443 ]] || origin+=":$port"
    printf 'EXAFS_IP=%s\nEXAFS_PORT=%s\nEXAFS_ORIGIN=%s\n' "$ip" "$port" "$origin" >"$config.tmp"
    mv "$config.tmp" "$config"
fi

compose up -d --build
origin=$(sed -n 's/^EXAFS_ORIGIN=//p' "$config")
for ((i=0; i<20; i++)); do
    status=$(curl --noproxy '*' -s --max-time 3 --cacert "$state/tls/fullchain.pem" \
        -o /dev/null -w '%{http_code}' "$origin/?demo=start") || true
    if [[ $status == 401 ]]; then
        printf '\n铜箔示例  %s/?demo=start\n登录账号  exafs\n' "$origin"
        openssl x509 -in "$state/tls/fullchain.pem" -noout -fingerprint -sha256
        exit 0
    fi
    sleep 1
done
die '网页入口尚未就绪。查看日志：docker compose --env-file .exafslive/site.env logs --tail=30'
