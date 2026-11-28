# 二进制发布：ECS + systemd + Nginx

站点目录 `/root/library`，应用 `127.0.0.1:10001`，公网地址 `https://library.tingjieli.shop`。这是 **预构建 Linux 发布包**（Node ELF 运行时、Next.js standalone、SQLite `.node`），不是源码包、Docker 镜像或单文件原生程序。服务器只解包和启动，不需要 npm、Node 安装或编译。

## 1. 在 Linux 构建，选择正确版本

ECS 控制台执行 `uname -m; getconf GNU_LIBC_VERSION; cat /etc/os-release`：`x86_64` 选 `x64`，`aarch64` 选 `arm64`。包面向 glibc Linux。旧版系统的 glibc 或 libstdc++ 可能不满足官方运行时及 SQLite 模块要求；部署前用包里的 `bin/node --version` 和下面的 SQLite 冒烟命令实际验证，不能只比较架构。

在同架构的 Linux 上（Node 24、npm、curl、GNU tar、xz）：

```sh
npm ci
bash scripts/package-linux.sh
```

**Alibaba Cloud Linux 3 等较旧的 glibc**：若预编译的 SQLite 模块无法加载，在 ABI 不高于目标机的 Linux 构建环境中，使用官方 Node 24 发行包附带的 headers 和 `node-gyp` 编译模块（仅构建机需要 C++20 编译器、make、Python）。下例中 `NODE_BUILD_ROOT` 为官方 Node 24 解压目录，`PATH` 包含其 `bin`：

```sh
(cd node_modules/better-sqlite3 && \
  "$NODE_BUILD_ROOT/bin/node" "$NODE_BUILD_ROOT/lib/node_modules/npm/node_modules/node-gyp/bin/node-gyp.js" \
  rebuild --nodedir="$NODE_BUILD_ROOT" --jobs=1 -- -Dforce_build=1)
bash scripts/package-linux.sh
```

脚本优先封装本地构建的 `better_sqlite3.node`，并用随包 Node 在独立目录加载它、执行数据库迁移及 HTTP 冒烟检查。

也可以把源码推送到 GitHub 后，手动运行 **Linux binary release** 工作流，下载对应架构的 `.tar.gz` 和 `.sha256`。构建脚本完成迁移和打包后的 HTTP 冒烟检查才生成归档。仅将这两个文件上传到 ECS；旧的 `the-living-library-source.tar.gz` 不能当作二进制包启动。

## 2. 在 ECS 安装应用

需要可用的 SSH 访问、systemd、Nginx，以及 10001 本机端口空闲。升级时先停服务、备份 `/root/library/shared` 并检查新迁移兼容性。以下命令是**首次部署示例**；如果已经存在站点、服务或数据，先核对并保留原有设置。

```sh
cd /root/library
# 把示例文件名换成实际收到的包名。
archive=the-living-library-linux-x64-YYYYMMDDTHHMMSSZ.tar.gz
sha256sum -c "$archive.sha256" || exit 1
release="/root/library/releases/${archive%.tar.gz}"
install -d -m 0755 /root/library/releases
mkdir -m 0755 "$release" || exit 1
tar -xzf "$archive" -C "$release" --no-same-owner
"$release/bin/node" --version
(cd "$release" && ./bin/node -e 'new (require("better-sqlite3"))(":memory:").close()') || exit 1

getent passwd living-library >/dev/null || \
  useradd --system --user-group --no-create-home --shell "$(command -v nologin)" living-library
install -d -m 0700 /root/library/shared
install -d -m 0750 -o living-library -g living-library /root/library/shared/data /root/library/shared/uploads
# 旧版 systemd 创建 bind mount 父目录时会继承服务 Umask；先给服务组遍历权限。
install -d -m 0750 -o root -g living-library /var/lib/living-library
if [ ! -e /root/library/shared/library.env ]; then
    ( umask 077; set -C; secret=$(openssl rand -hex 48) || exit 1
      printf 'BETTER_AUTH_URL=https://library.tingjieli.shop\nBETTER_AUTH_SECRET=%s\n' "$secret" \
          > /root/library/shared/library.env ) || exit 1
fi
ln -s "$release" /root/library/current || exit 1
install -m 0644 "$release/deploy/living-library.service" /etc/systemd/system/living-library.service
systemctl daemon-reload
systemctl enable --now living-library.service
systemctl status living-library.service --no-pager
curl -fsS -o /dev/null -w '%{http_code}\n' http://127.0.0.1:10001/
```

`systemd` 将发布目录只读挂载给非 root 进程，并单独挂载持久化数据与上传目录，无需改 `/root` 的权限。SQLite 和上传实际分别存于 `/root/library/shared/data/library.sqlite`、`/root/library/shared/uploads`。密钥保存在 `shared/library.env`，换版本时不要覆盖。查看日志：`journalctl -u living-library.service -n 80 --no-pager`。升级解压到另一个发布目录，停服务并备份后用新的链接替换 `current` 再启动；只有数据库迁移向后兼容或已经恢复对应备份时，才能回退到旧包。

## 3. DNS、Nginx 与 HTTPS

在阿里云 DNS 给 `tingjieli.shop` 添加 **A 记录 `library` → `47.109.197.185`**；安全组和系统防火墙开放 TCP 80/443，管理 SSH 限制来源，**不开放 10001**。Nginx 可继续服务其他域名，不覆盖主配置。

1. 用 `nginx -T` 检查当前 `server_name` 和配置 include 目录。若已有 `library.tingjieli.shop` HTTPS 虚拟主机和有效证书，把 `deploy/nginx-location.conf` 合并到该虚拟主机，跳过下面的证书申请步骤。
2. 如果没有证书，先创建 `/var/www/living-library-acme`，将 `deploy/nginx-http.conf` 放到实际 include 的目录（例如 `/etc/nginx/conf.d/living-library.conf`）。执行 `nginx -t && systemctl reload nginx`。这一步只开放 ACME 验证，不提供 HTTP 登录。
3. 当 DNS 和 TCP 80 从公网可用时，在已安装 Certbot 的宿主机执行 `certbot certonly --webroot -w /var/www/living-library-acme -d library.tingjieli.shop`。把 `deploy/nginx-location.conf` 安装为 `/etc/nginx/snippets/living-library-proxy.conf`，再用 `deploy/nginx-https.conf` **替换同一个临时配置**。确认里面的证书路径正确、没有重复虚拟主机。
4. 执行 `nginx -t && systemctl reload nginx`，配置并检查证书续期与续期后 reload。用 `curl -fsS -o /dev/null -w '%{http_code}\n' https://library.tingjieli.shop/` 验证证书和首页，再在浏览器注册、登录、上传，确认新建私有书匿名不可见。

不要将 `data/` 或上传目录设为 Nginx 静态目录；附件必须经应用的鉴权路由。不要把 ECS 密码、私钥、数据库或 `library.env` 加入源码或发布归档。
