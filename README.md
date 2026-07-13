# Hotpot AI Director

Hotpot AI Director 是一个 AI 视频内容生成工作台，用于把短视频、短剧或广告创意转换为可生产的角色资产、镜头分镜、镜头语言和 AI 生成 prompt 数据。

项目当前聚焦火锅短剧场景：从一个简短创意出发，生成结构化项目 JSON，并可继续生成 HyperFrames 渲染包。

## 快速开始

```bash
npm install
npm run dev
```

常用命令：

```bash
npm run dev        # 同时启动 API 与 Vite 前端
npm run build      # TypeScript 检查并构建前端
npm test           # 运行 Vitest 测试
npm run preview    # 预览生产构建
```

## 环境变量

复制 `.env.example` 为 `.env` 后按需填写：

- `PORT`：Express API 端口，默认 `8787`。
- `VITE_API_BASE_URL`：前端 API 基础地址；同源或 Vite 代理场景可留空。
- `DEEPSEEK_API_KEY`：可选。为空时使用确定性的本地生成器。
- `DEEPSEEK_MODEL`：可选。默认 `deepseek-chat`。

## 目录结构

```text
.
├── README.md
├── AGENTS.md
├── TODO.md
├── docs/
├── src/
├── public/
├── server/
├── scripts/
├── tests/
├── api/
├── core/
└── render/
```

- `src/`：React 前端工作台。
- `api/`：当前 Express API 入口，主要文件是 `api/generate.ts`。
- `core/`：AI Director 核心生成逻辑。
- `render/`：HyperFrames 渲染包适配逻辑。
- `docs/`：设计、数据结构、API 和技术决策文档。
- `public/`：静态资源目录。
- `server/`：后续后端模块目录；当前运行入口仍在 `api/`。
- `scripts/`：迁移、种子数据和维护脚本目录。
- `tests/`：测试文件。

## 输出规范

任何涉及 AI 视频内容生成、分镜生成、角色视觉资产、镜头语言或 prompt 输出的实现和测试，都必须遵守 [AI Director Engine Output Spec](docs/AI_DIRECTOR_ENGINE_SPEC.md)。

该规范是项目内容生成结果的产品协议，也是后续实现、测试和验收的基准。
