# AFFiNE on Dopame OS

0x00「摘星猎人」的 [AFFiNE 项目](https://0x00.community/zh-CN/events/star-hunter/projects/#sh-004)，使用 AFFiNE Community Edition 的[官方 v0.27.4 发布版](https://github.com/toeverything/AFFiNE/releases/tag/v0.27.4)。上游源码提交为 `b4c8548c09da21b2898443559a5b846f0ccf5dd8`。运行目标为 Linux x86_64 的 Dopame OS。

## 构建

在 Linux x86_64 安装 Bun 1.4 或更新版本、CES 版 `acdev`（1.2.3-ces.7+）、Docker、Python 3、curl、GNU tar 和 gzip。首次构建需要网络访问 GitHub Container Registry、Docker Hub、GitHub Releases（PatchELF 0.18.0）和 Dopame SDK。

```sh
bun install --frozen-lockfile
bun run prepare:runtime
acdev check --platform linux
acdev build
```

`scripts/package-runtime.sh` 从按 SHA-256 固定的镜像提取官方自托管服务、网页、Node.js 22、Linux Rust N-API 模块、Prisma 引擎、PostgreSQL 16、pgvector 和 Redis 7.2.4，并将运行时打包到 `runtime/`（通过 `backend.files: ["runtime"]` 随后端一起分发）。在采用 Nix 的 Dopame 桌面上，数据库和服务套接字保存在该应用独占的持久化目录（`storage/app-affine/backend`）中，桌面异常注销后重新启动会自动清理残留私有套接字。首次启动时，随包的 [PatchELF 0.18.0](https://github.com/NixOS/patchelf/tree/0.18.0) 会将私有运行时中的 PostgreSQL、Redis、Node.js 和 Prisma Schema Engine 可执行文件适配到系统 glibc 加载器，其许可证随包提供，见 [PATCHELF-COPYING](third-party/PATCHELF-COPYING)。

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

套接字位于服务所属窗口的 `ACDE_APP_SOCKETS` 中。PostgreSQL 16（含 pgvector 0.8.7）使用 `.s.PGSQL.5432`，Redis 7.2.4 使用 `redis.sock`，AFFiNE 0.27.4 使用 `affine.sock` 传递 HTTP 和 WebSocket 流量。应用所需服务均随包提供，验收机无需另外安装或配置服务。

Dopame 的 Web 运行时暂不支持向 Worker 转移 MessagePort。适配层将上游 nbstore 的消息消费者绑定在页面线程，继续使用原有 BlockSuite、Yjs、IndexedDB 和同步实现。白板视口依据编辑区实际高度调整。

## 核心功能怎么验

1. 首次启动，在管理员设置页填写邮箱、姓名和密码（8–32 个字符）。创建账号后退出，用相同邮箱和密码重新登录，应能打开自己的工作区。
2. 在当前自托管服务器上新建工作区，点击侧栏的新建文档按钮，输入文档名。用编辑器的块菜单分别插入标题、项目列表和代码块，输入不同文字。关闭应用后重新打开该文档，三种块的类型和内容应保留。
3. 在同一文档切换到白板，使用画笔拖出一条线，再用便签工具放置一张便签，输入文字。切回页面后再回到白板，应能看到原来的笔迹和便签。
4. 打开文档右下角的「在新窗口打开」。在第一个窗口输入一行文字，观察第二个窗口，再在第二个窗口输入另一行。两个窗口应在无需刷新的情况下显示相同的两行内容。

## 新功能与总管

### 新增功能（4 项）

1. **原生多窗口打开当前文档**：「在新窗口打开」通过 Dopame 的 `acde:open` 原生窗口接口打开当前文档，用于多窗口实时协同编辑。
2. **当前文档一键导出 Markdown**：文档右下角 Dopame 工具栏提供 **导出 Markdown** 按钮，直接从当前 BlockSuite 文档模型提取标题、各级标题块、段落、列表与代码块，下载 `.md` 文件。
3. **文档块统计与大纲浮层**：点击右下角 **大纲与统计**，实时统计当前文档的标题、段落、列表、代码块、白板便签容器数量，并展示标题大纲及当前页面/白板模式。
4. **白板快捷便签**：切换到白板模式后，工具栏显示 **快捷便签** 按钮，可直接通过无障碍按钮快速向当前白板新增带文字的便签块。

### 总管可操作与声明的 Actions

启动页与工具栏提供明确的无障碍角色与名称，便于总管按语义操作。同时在 `acde.config.jsonc` 声明了 6 个供总管直接调用的 `actions`（启动页即刻注册处理函数、冷启动自动等待本地服务就绪并回报进度）：

- `get_workspace_status`（只读）：查询当前登录状态、文档路径、标题、模式（`page`/`edgeless`）及块统计。
- `create_doc`：在当前工作区新建文档、设置标题，并可批量写入标题、段落、项目列表与代码块（可选 `title`、`blocks`）。
- `append_blocks`：向当前打开文档追加结构化内容块（`blocks`: `heading` / `paragraph` / `bulleted` / `code`）。
- `add_edgeless_note`：自动切换到白板模式并在白板放置带指定文字的便签（`text`）。
- `open_in_new_window`：在第二个 Dopame 原生窗口打开当前文档。
- `export_doc_markdown`（只读）：提取当前文档的 Markdown 正文与块统计。

验证方式：在已登录工作区的会话中运行 `acdev action affine get_workspace_status`、`acdev action affine create_doc '{"title":"Action Note","blocks":[{"type":"heading","text":"Overview"},{"type":"bulleted","text":"Item A"},{"type":"code","text":"console.log(1)"}]}'`、`acdev action affine add_edgeless_note '{"text":"Sticky from Boss"}'`、`acdev action affine export_doc_markdown`。

## AI 工具

使用 OpenAI Codex 协助核对上游和赛事文档、编写 Dopame 适配代码，并通过 acdev 在官方镜像中构建、调试和验证。

## 已验证

2026-12-02，在官方 x86_64 Dopame OS 镜像（2026.11.22）中从桌面应用列表启动，并使用独立测试数据完成以下检查。

- 新管理员注册返回 HTTP 201，密码登录返回 HTTP 200，随后能读取已登录会话。
- 新建并命名文档，写入标题块、项目列表和代码块。重启后重新打开，内容仍在。
- 白板保存自由画笔笔迹和带文字的便签，再次打开可读回。
- 通过「在新窗口打开」产生两个原生应用窗口。两个窗口分别编辑同一篇文档，另一边在不刷新的情况下显示了对方的修改。

同日又使用 Codex CLI 0.160.1 连接官方 `acdev mcp --session vm`，在独立的 Dopame 测试虚拟机复测。首次设置接口返回 201，密码登录返回 200，并读到有效会话。在已有测试工作区新建文档，通过 BlockSuite 编辑接口写入标题、列表、代码和便签，再用 MCP 点击画笔并发送指针输入。在两个原生窗口分别编辑后，关闭两个窗口并重新启动应用，七项读回检查均通过（标题、列表、代码、便签、笔迹、两个窗口各自写入的文字）。开发控制台仍报告 Yjs 重复加载，本次双向同步和持久化检查均通过。

2026-12-09，在最新官方 NixOS 系镜像 `dopameos-20261208-2-x86_64.qcow2`（`acdev 1.2.3-ces.10` / `acdes-0.2.1-ces.13`）中以干净数据目录复测：自动适配沙盒缺少 `/usr/share/zoneinfo`（回退 `/etc/zoneinfo`）、将私有服务套接字放入跨窗口共享的 `ACDE_APP_DATA/run`、PostgreSQL 16 + Redis 7.2.4 + Prisma 迁移与 AFFiNE 0.27.4 完整启动到 `/admin/setup`；冷启动调用 `acdev action affine get_workspace_status --session vm` 与 `export_doc_markdown` 均通过系统总管审计放行并返回 `{"ok": true}`。

仓库最初在[热身期 #16](https://github.com/0x00-Migration/enroll/issues/16)领取，首次迁移推送发生在正式认领登记前。[正式赛 #93](https://github.com/0x00-Migration/enroll/issues/93)已由机器人确认归属，随后向同一仓库提交了复测记录。

## 上游与许可

仓库保留上游 `LICENSE`、`LICENSE-MIT` 和 `LICENSE-AFFINE-SERVER`。上游对 Community Edition 服务端与原生代码指定 MPL-2.0，其他部分按对应上游条款处理。此构建使用上游公开的自托管发布产物，未导入企业版源码目录。Redis 和 pgvector 的许可文件在 `third-party/`；打包脚本也会保留镜像中附带的第三方版权声明。

[上游源码](https://github.com/toeverything/AFFiNE/tree/b4c8548c09da21b2898443559a5b846f0ccf5dd8) · [赛事提交指南](https://0x00.community/zh-CN/events/star-hunter/guide/)
