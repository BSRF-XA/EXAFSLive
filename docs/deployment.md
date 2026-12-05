# 部署与维护

## 内网工作区

默认使用服务器的内网 IPv4 地址，端口从 8443 起选择首个空闲端口。首次部署时，可指定网卡地址和端口，例如 `./deploy.sh 192.168.1.20 9443`。之后直接运行 `./deploy.sh` 即可使用原地址。

| 操作 | 命令 |
|---|---|
| 启动或应用更新 | `./deploy.sh` |
| 停止并保留数据 | `./deploy.sh stop` |
| 查看容器状态 | `docker compose --env-file .exafslive/site.env ps` |
| 查看最近的日志 | `docker compose --env-file .exafslive/site.env logs --tail=30` |

网页账号 `exafs` 对应一个工作区。浏览器可通过「项目 → 保存项目」导出数据和操作记录。服务器上的计算数据存放在 Compose 的 `data` 卷，站点配置和证书在 `.exafslive/`。备份时先停止服务，再备份数据卷和该目录。

## 多人独立账号与正式域名

每人需要独立的项目和计算队列时，使用仓库提供的 [systemd 实例模板](../deploy/exafslive@.service) 和 [Nginx 站点模板](../deploy/nginx.conf.example)。以下示例使用账号 `researcher1`。

1. 将源码部署至 `/opt/exafslive`，准备 CPython 3.12，运行 `bash scripts/install.sh`。安装到其他位置时同步修改实例模板中的路径。
2. 在 `/etc/exafslive/site.env` 写入 `PUBLIC_ORIGIN=https://实际域名`。将站点证书链和私钥分别放到 `/etc/exafslive/tls/fullchain.pem` 和 `privkey.pem`。
3. 创建仅管理员和 Nginx 可读的 `/etc/exafslive/users.htpasswd` 文件，运行 `htpasswd -B /etc/exafslive/users.htpasswd researcher1` 设置密码。将实例模板复制到 `/etc/systemd/system/`，将 Nginx 模板复制到 `/etc/nginx/conf.d/exafslive.conf`，把 `server_name` 改为实际域名。
4. 启动实例并加载站点配置：

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now exafslive@researcher1
sudo nginx -t && sudo systemctl reload nginx
```

每增加一个账号，在 Nginx 的 `upstream` 与 `map` 中加入对应项，并启动同名的 systemd 实例。个人工作目录为 `/var/lib/exafs-登录名/`。域名指向服务器并配置好证书后，在浏览器打开 `https://实际域名/?demo=start` 验证。

## 回归测试

在装好计算依赖和 Node.js 的源码目录运行：

```bash
.venv/bin/python -m pip install -r requirements-test.txt
bash scripts/verify.sh
```

[Linux 0.14.6 验收结果](ACCEPTANCE-zh.md)
