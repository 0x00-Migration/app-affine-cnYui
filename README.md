# AFFiNE on Dopame OS

0x00「摘星猎人」的 [AFFiNE 项目](https://0x00.community/zh-CN/events/star-hunter/projects/#sh-004)，使用 AFFiNE Community Edition 的[官方 v0.27.4 发布版](https://github.com/toeverything/AFFiNE/releases/tag/v0.27.4)。上游源码提交为 `b4c8548c09da21b2898443559a5b846f0ccf5dd8`。运行目标为 Linux x86_64 的 Dopame OS。

## 构建

在 Linux x86_64 安装 Bun 1.4 或更新版本、acdev 0.1.3、Docker、Python 3、GNU tar 和 gzip。首次构建需要网络访问 GitHub Container Registry、Docker Hub 和 Dopame SDK。

```sh
bun install --frozen-lockfile
bun run prepare:runtime
acdev check --platform linux
acdev build
```

`scripts/package-runtime.sh` 从按 SHA-256 固定的镜像提取官方自托管服务、网页、Node.js 22、Linux Rust N-API 模块、Prisma 引擎、PostgreSQL 16、pgvector 和 Redis 7.2.4。构建机使用 Docker，安装后的应用直接在 Dopame 中启动这些进程。首次启动会在用户数据目录验证并解包运行文件，然后执行上游数据库迁移。请等到管理员设置页或工作区出现。

## 安装到 Dopame OS

在宿主机启动官方虚拟机后，把构建目录复制到镜像的系统应用目录。下列命令适用于首次安装。

```sh
acdev vm push .acde /opt/acdev/affine-install
acdev vm run -- install -d /usr/share/acde/packages/affine
acdev vm run -- cp -a /opt/acdev/affine-install/. /usr/share/acde/packages/affine/
```

在 Dopame 桌面的应用列表中打开 AFFiNE。如果应用列表已经打开，可重新登录桌面。分发压缩包的顶层是 `affine/`，含 `package.json`、`backend/` 和 `web/`，可直接解压到 `/usr/share/acde/packages/`。更新前请关闭所有 AFFiNE 窗口。

初次使用时创建管理员并登录，再新建一个存储在当前自托管服务器的工作区。打开文档，使用页面与白板切换按钮。右下角的「在新窗口打开」会在同一个 Dopame 桌面再打开一次当前文档。多窗口功能需要完整桌面会话，SDK 的单应用预览只运行一个窗口。

## 存储和服务

数据库、Redis、附件和实例密钥保存在 Dopame 提供的 `ACDE_APP_DATA` 中，通常为 `~/.local/share/acde/apps/affine/`。窗口通过应用私有 Unix 套接字访问服务。每个窗口有独立的 Bun 代理，同一用户的所有窗口共享一个 PostgreSQL、Redis 和 AFFiNE 服务实例。备份时关闭所有窗口，完整复制应用数据目录。

Dopame 的 Web 运行时暂不支持向 Worker 转移 MessagePort。适配层将上游 nbstore 的消息消费者绑定在页面线程，继续使用原有 BlockSuite、Yjs、IndexedDB 和同步实现。白板视口依据编辑区实际高度调整。

## 已验证

2026-12-02，在官方 x86_64 Dopame OS 镜像（2026.11.22）中从桌面应用列表启动，并使用独立测试数据完成以下检查。

- 新管理员注册返回 HTTP 201，密码登录返回 HTTP 200，随后能读取已登录会话。
- 新建并命名文档，写入标题块、项目列表和代码块。重启后重新打开，内容仍在。
- 白板保存自由画笔笔迹和带文字的便签，再次打开可读回。
- 通过「在新窗口打开」产生两个原生应用窗口。两个窗口分别编辑同一篇文档，另一边在不刷新的情况下显示了对方的修改。

## 上游与许可

仓库保留上游 `LICENSE`、`LICENSE-MIT` 和 `LICENSE-AFFINE-SERVER`。上游对 Community Edition 服务端与原生代码指定 MPL-2.0，其他部分按对应上游条款处理。此构建使用上游公开的自托管发布产物，未导入企业版源码目录。Redis 和 pgvector 的许可文件在 `third-party/`；打包脚本也会保留镜像中附带的第三方版权声明。

[上游源码](https://github.com/toeverything/AFFiNE/tree/b4c8548c09da21b2898443559a5b846f0ccf5dd8) · [赛事提交指南](https://0x00.community/zh-CN/events/star-hunter/guide/)
