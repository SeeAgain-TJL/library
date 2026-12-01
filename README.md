# The Living Library · 知识图书馆

每个人，都有一座属于自己的知识图书馆。首页可以写学习笔记、摘录句子或翻开公共书架；进入书籍后，界面切换为安静的目录和阅读页。所有正式页面读取同一个 SQLite 数据库，无演示专用的登录态或假数据接口。

## 本地启动

使用 **Node.js 24、npm** 和本地可写磁盘。不要混用 pnpm。项目的 `.npmrc` 跳过第三方安装脚本，锁定的 `better-sqlite3` 自带主流平台原生二进制，避免 Windows 安装时不必要地调用编译器。

```sh
npm ci
npm run env:init
npm run db:migrate
npm run db:seed   # 可选：写入三本编辑部藏书，每本均有可读文章，可重复运行
npm run dev
```

打开 `http://localhost:10001`。`env:init` 生成随机认证密钥，不覆盖现有 `.env.local`；参数见 `.env.example`。修改域名或本地端口时，`BETTER_AUTH_URL` 必须与浏览器实际访问的来源一致。也可以 `npm run build` 后 `npm start` 运行本机生产版本（仅监听回环地址）。不要让 dev 和 start 同时使用同一端口、同一 `.next`。

## 手机号入馆

支持中国大陆手机号加密码注册和登录，无需配置短信服务。手机号仅作为登录名，系统保留未验证状态。注册自动分配公开用户名，昵称可在个人资料中修改。已有邮箱账号可继续使用邮箱入馆。

## 使用

1. **登记入馆**：在 `/register` 填写邮箱、密码、昵称、用户名；用户名用于作者页。`/library/settings` 可更新公开头像、昵称与简介。无需示例账号。
2. **装订一本书**：从 `/library/new` 选择主题颜色、装帧或本地封面。默认私有；简介、分享链接名和公开范围均可编辑。
3. **开始写作**：直接在首页记录纸输入，支持 Markdown、代码块和截图粘贴。点击「存下来」会写入自己的私有《随手记》；还未登录时，「登录保存」会在当前标签页接回文字，登录后再保存。需要预览、自动保存、发布或传附件时，选择「完整编辑器」。已保存的文章可以从「接着写」继续。
4. **分享**：先将书设为公开，再发布需要分享的笔记。公开书里的草稿仍只有作者可见。分享 `/u/用户名/books/书籍链接名` 或具体笔记的地址。撤回或改为私有会阻止后续的正文与媒体请求，不能撤回他人之前已下载的副本。
5. **探索**：首页可放大雷诺阿的帆船赛 4K 原图、在弧形书墙和目录之间切换。书墙上层展示真实封面和篇目，点开可翻页；下层的双页笔记可直接进入正文，也可以盲翻一篇。桌面按 `/` 或 `Ctrl/⌘ + K` 打开搜索，手机点底栏搜索；登录后可同时查自己的笔记、书和摘句，访客只检索公共馆藏；点击作者进入独立公开图书馆。图版支持键盘操作和减少动态效果；阅读页提供标题目录、滚动进度和前后篇。

6. **摘一句**：首页记录纸切到「摘句」，只填句子即可，出处选填。跨页面可用导航的「记一笔」或手机底栏的加号打开记录纸。

## 目录与数据

```text
app/                公共首页、登录注册、library/ 管理、u/ 阅读、api/ 鉴权上传
components/         auth/、book/、editor/、ui/ 交互与展品装帧
lib/auth/           Better Auth、客户端及请求级会话
lib/db/             数据库连接、SQLite/Drizzle 表和关联
lib/dal/            归属校验、公开可读性、搜索、书籍/章节/笔记/媒体操作
lib/storage/        StorageAdapter 接口、磁盘实现、类型识别和安全 key
lib/markdown.tsx    Markdown → 安全语法树 → React；标题锚点及语法高亮
drizzle/            版本化 SQL 迁移与快照
scripts/            环境初始化、迁移、可选编辑部书目及隔离测试服务
tests/              临时 SQLite 权限/存储测试、Markdown 测试、浏览器测试
deploy/             宿主机反向代理示例
```

- `DATABASE_PATH=./data/library.sqlite`，SQLite 开启外键、WAL、busy timeout。表包括 `user`、`session`、`account`、`verification`、`books`、`chapters`、`notes`、`media_assets`。
- `STORAGE_PATH=./storage/uploads`。只在数据库中保存资源 ID、存储 key 和元数据；附件不放在 `public/`。图片默认限 8 MiB，视频 64 MiB，PDF 附件使用图片大小上限并强制下载。头像、封面只接受图片。SVG、HTML 和未识别的格式拒绝上传。
- `/api/media/[file]` 解析标识而非文件路径；每次请求（包括 Range）重新校验可见性，资源不存在、无权访问均为 404。受可见性影响的响应使用 `private, no-store`。公开头像是例外类型：这是个人主页信息。数据库、WAL、上传目录、密钥和本机环境文件均不入 Git 或 Docker 构建上下文。
- 架构为**单实例、持久化磁盘**。不要用临时容器层保存文件，不要让多个实例跨主机挂载同一个 SQLite 文件。

## ECS 首选：Linux 二进制发布包 + Nginx

生产目标为 `/root/library`、回环端口 `10001` 和 `https://library.tingjieli.shop`。使用 [Linux 二进制发布手册](deploy/BINARY-DEPLOY.md)：在 Linux 预构建独立包，服务器不需要 Docker、npm 或现场编译。

## 备用方案：Docker Compose

以下为部署步骤，不表示域名或服务器已经上线。需要可用的 SSH 密钥、Docker Engine / Compose 插件，以及一个能终止 HTTPS 的宿主机反向代理。曾经分享过的密码应轮换。不要把密码、私钥或开发环境文件复制到源码包。

1. 在 DNS 服务商添加 `library` 的 A 记录，值为 `47.109.197.185`。若有 AAAA 记录，应确保其 IPv6 同样可达。允许入口 80/443，管理 SSH 限制来源，**不需要公网放行 10001**。
2. 检查 `/root/library` 是否已有文件或数据，先备份再部署。将本版本源码放入该目录（不要假定 GitHub 已有本地未推送修改）。不要打包本机 `node_modules`、`.next`、数据库、上传文件或 `.env*` 私密配置。
3. 首次部署可在 ECS 使用下列命令。如果宿主机没有 Node，可用同一 Node 镜像运行初始化脚本：

```sh
cd /root/library
# 以下 install 仅用于首次创建空的数据目录；升级时保留原目录和内容
install -d -m 750 -o 1000 -g 1000 data storage/uploads
# 这一步不会覆盖已有密钥
docker run --rm -v "$PWD:/app" -w /app node:24-bookworm-slim node scripts/init-env.mjs --production
docker compose up -d --build
docker compose logs --tail=80 library
curl -fsS -o /dev/null -w '%{http_code}\n' http://127.0.0.1:10001/
# 可选：创建可阅读的编辑部馆藏
docker compose exec -T library npm run db:seed
```

环境文件 `.env.production.local` 使用 `BETTER_AUTH_URL=https://library.tingjieli.shop`、独立随机密钥。容器以非 root 用户运行；`/root/library/data` 和 `/root/library/storage/uploads` 映射到容器。入口自动执行已提交的 Drizzle 迁移。更新源码后重新 `docker compose up -d --build`，不要删除挂载目录。

4. 宿主机使用 Caddy 时，**合并** `deploy/Caddyfile` 中站点块到现有配置，不覆盖其他站点；先 validate 再 reload。若已有 Nginx，可保留它，使用 `deploy/nginx-location.conf` 中的反代片段并在现有 HTTPS 虚拟主机配置域名及证书。代理必须保留 Host、正确设置转发协议并允许上传体积；不要将数据目录设为静态站点根目录。
5. 从外网验收：实际 HTTPS 首页、注册和登录、创建私有书并上传附件，匿名打开私有链接必须被拒绝；发布笔记后匿名可读，撤回后再次请求正文和附件均不可读。不要在生产库运行自动化冒烟脚本。

**备份与恢复**：最简单的一致性备份方式是先 `docker compose stop library`，同时备份 `data/`（含当时存在的 WAL/SHM 文件）、`storage/uploads/` 和加密保管的生产环境文件，再 `docker compose start library`。恢复到匹配的应用版本，确保目录可由容器 UID 1000 写入；先在隔离环境验证。不要只复制运行中的 SQLite 主文件。升级迁移前也应备份。

## 质量检查

```sh
npm run db:generate   # 仅在修改 schema 后使用，审查生成的 SQL；普通启动不需要
npm run lint
npm run typecheck    # 先生成当前 App Router 路由类型
npm test
npm run build
npm run test:smoke   # 127.0.0.1:10012，临时数据库、临时上传目录、独立密钥
npx playwright install chromium
npm run test:e2e     # 127.0.0.1:10011，另一个隔离的生产服务
```

测试覆盖跨账号私有书读写、草稿和草稿章节的隐藏、撤回公开权限、搜索过滤、文件类型和路径边界、Markdown 过滤等；浏览器流程会真实注册两个用户，编辑、上传、发布、匿名式公共检索与跨账号读回均使用本地服务。测试不会访问 ECS。

## 后续迁移边界与范围

- **PostgreSQL**：更换 `lib/db/client.ts`、`lib/db/schema/` 的方言及索引、Better Auth 的 Drizzle provider、迁移/初始化与种子事务。复查 DAL 中 `LIKE ... ESCAPE`、聚合、返回值和同步事务。为 PostgreSQL 创建独立迁移并显式导入数据及时间戳；不是把 SQLite 文件名改成连接串。
- **对象存储**：在 `lib/storage/` 实现 `put/read/stat/delete`（包括流和 Range），在工厂选用实现。迁移已有 key 对应的对象；`/api/media/[file]` 继续鉴权，不要给私有对象使用永久公开 URL。UI 和笔记里的资源 ID 不必变。
- **当前范围**：邮箱密码、手机号密码和会话登录、个人馆藏、发布阅读已实现；尚无邮件找回、历史版本、协同编辑、关注评论、后台孤儿上传清理或磁盘配额。阅读进度是当前文章滚动百分比，不跨设备同步。生产注册开放后应监控磁盘、备份和登录限流。


