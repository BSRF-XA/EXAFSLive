# EXAFS Live · Linux 部署

0.14.6 单吸收位点版。以下命令部署一个带网页登录的内网测试工作区。

## 1. 下载并启动

服务器需要 Ubuntu x86_64、Docker 和 Docker Compose v2。

```bash
git clone https://github.com/BSRF-XA/EXAFSLive.git
cd EXAFSLive
./deploy.sh
```

按提示设置网页登录密码。首次启动会下载镜像和计算依赖。

## 2. 验证部署

打开终端打印的「铜箔示例」网址，用账号 `exafs` 和刚设置的密码登录。看到 **Cu foil · 10 K** 和 E/k/R 三张曲线图，即部署成功。浏览器首次提示证书未受信任时，可核对终端打印的证书指纹。

停止用 `./deploy.sh stop`，再次启动用 `./deploy.sh`。已保存的数据会保留。

[独立账号、正式域名与常用维护命令](docs/deployment.md) · [验收报告](docs/ACCEPTANCE-zh.md)
