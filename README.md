# EXAFS Live 0.14.6 · Linux 单吸收位点版

EXAFS Live 是用于分析扩展 X 射线吸收精细结构（EXAFS）的网页工作台。此版本对单个吸收位点建模，提供正向计算、R 空间拟合、E/k/R 联动显示、单空间差值、操作日志，以及铜箔、Ni、Pt、FeO 示例。浏览器运行绘图与交互正向模型，服务器负责实验谱预处理、FEFF 路径计算、拟合和项目导入导出。

版本验证见 [Linux 验收报告](docs/ACCEPTANCE-zh.md)。

## 安装与本机验收

验收平台为 Ubuntu 22.04 x86_64、CPython 3.12、CPU。系统应能运行 Larch 提供的 Linux FEFF8L 可执行文件。首次安装需要可访问 Python 包源和 PyTorch CPU 软件源。在克隆后的仓库根目录执行以下命令。建议用普通维护账号安装到新目录，服务进程只读访问代码和虚拟环境。用于 systemd 的 Python 本体以及动态库应位于服务可读的系统目录，例如 `/usr` 或 `/opt`。

```bash
PYTHON_BIN=python3.12 bash scripts/install.sh
.venv/bin/python backend/server.py --work-dir "$PWD/work/local" --port 8765
```

本机铜箔示例为 `http://127.0.0.1:8765/?demo=start`。回环模式供单人调试使用。同机其他账号也能访问回环端口，多人内测应使用下方的 HTTPS 入口。

`requirements-compute.txt` 列出计算程序直接使用的依赖，`constraints-linux-cpu.txt` 固定 Linux 测试环境解析到的运行时版本。Node 只在运行数值对照测试时使用。浏览器静态资源已随源码提供，部署无需运行 npm 构建。

## 所内网页部署

下列模板适用于 Ubuntu 的 Nginx 与 systemd。将源码放到 `/opt/exafslive`，在最终位置运行安装脚本创建 `.venv`。Nginx 验证测试者的账号，并把整站请求转到该账号专用的 Unix 套接字。每个测试者使用一个计算实例、一个工作目录和一条任务队列。

1. 准备内网访问 IP 和包含该 IP 的可信 TLS 证书。将证书链和私钥放入 `/etc/exafslive/tls/`，文件名与 Nginx 模板保持一致。站点部署在独立主机名或 IP 的根路径，页面和 API 使用同一个来源。
2. 建立 `/etc/exafslive/site.env`，写一行 `PUBLIC_ORIGIN=https://内网IP`。如果使用非标准端口，同一行包含端口。安装 `deploy/exafslive@.service` 至 `/etc/systemd/system/`。模板使用 Ubuntu 的 `www-data` 组。
3. 给每名测试者分配单独的登录名。示例使用 `researcher1`。用 `htpasswd -B /etc/exafslive/users.htpasswd researcher1` 交互设置密码。首次可先用 `install -m 0640 -o root -g www-data /dev/null /etc/exafslive/users.htpasswd` **新建**文件，已有账号库应直接用 `htpasswd` 增改账号。密码文件由 Nginx 读取。
4. 将 `deploy/nginx.conf.example` 放入 Nginx 的 `http` 配置上下文，如 `/etc/nginx/conf.d/exafslive.conf`。将 `server_name` 改为实际内网 IP，核对证书路径和监听端口。每增加一个账号，在 `upstream` 和 `map` 中各增加一项，并启动同名实例。内网阶段可在现有网络入口限制访问网段。
5. 在部署机执行以下命令，登录后打开铜箔示例。

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now exafslive@researcher1.service
sudo nginx -t
sudo systemctl reload nginx
```

健康检查地址为 `https://内网IP/api/v1/health`，需通过站点认证。用 `systemctl status exafslive@researcher1` 检查实例，用 `journalctl -u exafslive@researcher1` 查启动记录。若浏览器提示站点地址不符，核对地址栏、证书、Nginx 传入的 Host 以及 `PUBLIC_ORIGIN` 的主机和端口。

域名获批后，将 DNS 指向已部署服务器，更新证书、Nginx 的 `server_name` 和 `PUBLIC_ORIGIN`。等待在途任务完成，再重启对应实例、校验 Nginx 配置并重载。用新域名登录后复测示例和项目导入。浏览器按来源保存会话，从 IP 切换到域名前请先导出需要继续编辑的项目。外部访问按所内网络审批配置。

## 项目、任务与备份

- 浏览器的「项目 → 保存项目」导出 `.exafslive`，包含实验数据、参数、拟合结果与操作记录。界面中可单独导出操作日志。浏览器会话支持刷新恢复。共用电脑的测试者应使用各自的浏览器用户配置。
- systemd 实例使用 `/var/lib/exafs-登录名/` 保存计算输入、按次任务状态、计算结果和导出的项目。服务重启会标记中断的任务，已有结果保留。备份时应在任务结束后停止该实例，备份整个工作目录和站点配置。恢复到原实例后重新启动并检查一个已保存项目。
- `backend/` 是 Python 服务与计算代码，`dist/` 包含可编辑的前端 ES 模块与同站静态资源，`reference/` 和 `examples/` 存放参考数据和示例。账号文件、证书私钥、测试机配置和用户工作目录单独保管。
- 随包第三方代码、字体与示例许可见 `backend/vendor/cma-4.5.0.dist-info/licenses/`、`dist/vendor/` 和 `dist/examples/`。示例来源见 `dist/examples/provenance.json`。

## 重跑验收

进入源码目录，确认 `node --version` 可用（本轮实测 Node 24），安装测试依赖，运行科学与接口回归。输出写到新建的验证目录。

```bash
.venv/bin/python -m pip install -r requirements-test.txt
bash scripts/verify.sh
```

以下命令从随包的 Nginx 模板启动临时 HTTPS 站点和两个测试实例。它只监听回环地址，退出后关闭测试进程。安装了 Nginx 与 OpenSSL 即可运行第一条。浏览器测试额外使用 Playwright 和 Chromium，可在单独的验收环境运行。

```bash
.venv/bin/python scripts/test_gateway.py --nginx /usr/sbin/nginx
.venv/bin/python -m pip install playwright
.venv/bin/python -m playwright install chromium --only-shell
.venv/bin/python scripts/test_gateway.py --nginx /usr/sbin/nginx --browser
```

站点认证与代理参数可查阅官方文档。[Nginx HTTP 认证](https://nginx.org/en/docs/http/ngx_http_auth_basic_module.html) · [Nginx 反向代理](https://nginx.org/en/docs/http/ngx_http_proxy_module.html) · [systemd 执行环境](https://www.freedesktop.org/software/systemd/man/latest/systemd.exec.html)
