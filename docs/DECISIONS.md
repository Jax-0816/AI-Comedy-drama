# Decisions

## 2026-06-30: 保留当前 API 入口

- 决策：当前 Express API 入口继续保留在 `api/generate.ts`。
- 原因：`package.json` 中的 `dev:api` 已依赖该入口，立即迁移会扩大变更范围。
- 后续：`server/` 作为后端模块目录预留，稳定后再逐步整理服务代码。

## 2026-06-30: AI Director 规范作为产品协议

- 决策：`docs/AI_DIRECTOR_ENGINE_SPEC.md` 是内容生成结果的产品协议。
- 原因：项目核心价值依赖稳定、可解析、可生产的角色、镜头和 prompt 输出。
- 后续：新增类型、接口和测试都应引用该规范作为验收基准。

## 2026-06-30: DeepSeek provider 为可选能力

- 决策：未配置 `DEEPSEEK_API_KEY` 时使用确定性本地生成器。
- 原因：保证本地开发和测试无需外部网络或密钥即可运行。
- 后续：增加多 provider 配置时，应保持本地确定性路径可用。
