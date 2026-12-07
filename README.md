# 知识图书馆 · The Living Library

一个用来整理知识的个人书房。把学习笔记编成书，收藏读到的句子，也可以把写好的内容分享给别人。

[在线体验](https://library.tingjieli.shop/)

## 能做什么

- **逛书墙**。穿过 3D 长廊后直接进入富士山背景的书墙。开场可以跳过，也可以用馆藏索引选书、读笔记或查看高清图版。
- **写笔记、摘句子**。从「记一笔」快速保存笔记和摘句，或在「我的书房」新建书籍、按章节整理。完整编辑器支持 Markdown、代码块和附件。
- **管理藏书**。填好书名就能建书。可从山川、四季、动物三组中选用 36 款摄影封面或上传图片。点封面翻阅，点笔记数管理章节，点「接着写」中的笔记继续编辑。书籍、章节、笔记和摘句删除前都会让你确认。
- **摘抄本与资料**。摘句可附出处，按 Ctrl/⌘ + Enter 保存，支持修改和复制。点头像可换头像、修改昵称和简介，保存前能预览公开资料。
- **注册与分享**。用邮箱或中国大陆手机号加密码注册。系统自动分配公开用户名。书籍默认私有，将书设为公开并发布选定笔记后，即可分享阅读链接。公开书里的草稿仍只有作者可见。
- **搜索馆藏**。访客可搜索公开书籍与笔记。登录后还可以搜索自己的书、笔记和摘句。桌面端按 `/` 或 `Ctrl/⌘ + K` 打开搜索。

## 本地启动

安装 **Node.js 24**，在仓库目录运行以下命令。

```sh
npm ci
npm run env:init
npm run db:migrate
npm run db:seed   # 可选，添加可直接阅读的示例馆藏
npm run dev
```

打开 [http://localhost:10001](http://localhost:10001)。`env:init` 会在首次运行时创建 `.env.local` 和随机认证密钥。配置项见 [.env.example](.env.example)。修改域名或端口时，把 `BETTER_AUTH_URL` 改为浏览器实际访问的来源。

## 管理后台

管理员使用账号 `admin` 登录后进入 `/admin`。可搜索用户、查看该用户的藏书，按可见范围筛选全站书籍。删除前会显示受影响的内容。点击后台页首的钥匙可修改密码。

首次配置时，先迁移数据库，再向 `node scripts/create-admin.mjs` 的标准输入传入临时密码。脚本在 `DATABASE_PATH` 指向的数据库创建账号，并输出 `LIBRARY_ADMIN_ID`。将这行写入服务环境配置后重启。已有同名账号时脚本会停止。

## 技术与数据

项目使用 Next.js、React、Three.js、Better Auth 和 SQLite。数据库默认保存在 `data/library.sqlite`，附件保存在 `storage/uploads/`。私有附件经过权限校验后才可读取。部署使用单实例和持久化磁盘，升级前一并备份数据库、附件和环境配置。

## 检查与部署

```sh
npm run check       # ESLint、TypeScript、单元测试
npm run build       # 生产构建
npm run test:smoke  # 用隔离数据库检查生产版本
```

运行浏览器测试前，先执行 `npm run build` 和 `npx playwright install chromium`，再运行 `npm run test:e2e`。

- ECS 使用 Linux 发布包、systemd 和 Nginx。[ECS 部署手册](deploy/BINARY-DEPLOY.md)
- 容器部署可使用 [Docker Compose 部署手册](deploy/DOCKER-DEPLOY.md)。
- [富士山照片署名](public/art/fuji-blue-hour-credits.txt)、[晨雾湖景](public/art/lake-at-dawn-credits.txt)、[书封和摘抄本背景](public/art/landscapes/CREDITS.txt)、[馆藏图版来源](public/art/CREDITS.txt)。
