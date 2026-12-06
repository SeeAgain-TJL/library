# Docker Compose 部署

准备 Docker Engine、Compose 插件和支持 HTTPS 的反向代理。下列命令在服务器上的项目目录运行。升级已有站点前，先备份数据目录、上传目录和生产环境文件。

## 启动

首次部署时创建数据目录。容器以 UID 1000 运行，需要对这两个目录有写权限。

```sh
install -d -m 750 -o 1000 -g 1000 data storage/uploads
docker run --rm -v "$PWD:/app" -w /app node:24-bookworm-slim node scripts/init-env.mjs --production
```

在生成的 `.env.production.local` 中，把 `BETTER_AUTH_URL` 设置为站点的 HTTPS 地址。初始化脚本会自动生成认证密钥，并保留已有环境文件。随后启动服务，入口会自动执行数据库迁移。

```sh
docker compose up -d --build
docker compose logs --tail=80 library
curl -fsS -o /dev/null -w '%{http_code}\n' http://127.0.0.1:10001/
# 可选，导入示例馆藏
# docker compose exec -T library npm run db:seed
```

## 对外访问

将域名指向服务器，开放 HTTP 和 HTTPS。Compose 将应用端口 `10001` 绑定到本机回环地址。可将 [Caddy 示例](Caddyfile) 或 [Nginx 反代片段](nginx-location.conf) 合并到现有配置，填入站点域名和证书，校验配置后重载代理。代理应保留 `Host`、转发访问协议并允许所需的上传体积。

通过公网 HTTPS 验证注册、登录、写作与上传。匿名访客应只能访问已公开发布的笔记和对应附件。

## 更新与恢复

备份时先运行 `docker compose stop library`，一并复制 `data/`（含存在的 WAL 和 SHM 文件）、`storage/uploads/` 与 `.env.production.local`，然后运行 `docker compose start library`。妥善保管含认证密钥的环境文件。

更新源码后运行 `docker compose up -d --build`，保留已有的持久化目录。恢复时选用与备份匹配的应用版本，恢复完整的目录和环境文件并确认 UID 1000 仍有写权限，再启动服务。
