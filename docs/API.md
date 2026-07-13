# API

当前 Express API 入口位于 `api/generate.ts`。开发环境通过 `npm run dev` 同时启动 API 与前端。

## `GET /health`

健康检查接口。

响应示例：

```json
{
  "ok": true,
  "service": "hotpot-ai-director"
}
```

## `POST /generate-hotpot-video`

根据用户创意生成 AI Director 项目。

请求体：

```json
{
  "idea": "火锅店里服务员发现一盘牛肉会自己移动"
}
```

成功响应：

- HTTP `200`
- 返回生成后的项目 JSON。
- 结果会持久化到本地 `projects/` 目录。

错误响应：

```json
{
  "error": "idea is required"
}
```

- 当 `idea` 缺失或为空时返回 HTTP `400`。
- 生成过程抛出异常时返回 HTTP `500`。

## `POST /generate-talking-head-storyboard`

根据用户粘贴的口播文案、人物固定三视图特征和视频风格偏好生成 30 秒口播分镜。

请求体：

```json
{
  "script": "先固定人物三视图，再拆解口播文案。",
  "characterName": "白西装口播主持人",
  "characterDescription": "25-year-old Asian woman, shoulder-length straight black hair, white suit, silver slim-frame glasses",
  "stylePreference": "cinematic realistic studio style"
}
```

成功响应：

- HTTP `200`
- 返回 `TalkingHeadProject` JSON。
- 当配置 `DEEPSEEK_API_KEY` 时，会优先调用 DeepSeek 生成分镜和英文画面视觉提示词；未配置时使用本地规则生成。

错误响应：

- 缺少 `script` 时返回 HTTP `400`，错误为 `script is required`。
- 缺少 `characterDescription` 时返回 HTTP `400`，错误为 `characterDescription is required`。

## `POST /generate-talking-head-prompt-settings`

根据用户粘贴的口播文案，为口播模式输入区生成视频风格和角色风格备注。

请求体：

```json
{
  "script": "很多火锅店老板不敢上毛肚，因为处理太费人工。",
  "characterName": "白西装口播主持人",
  "characterDescription": "25-year-old Asian woman, white suit, silver slim-frame glasses"
}
```

成功响应：

```json
{
  "stylePreference": "cinematic realistic business explainer studio style",
  "characterStyleNote": "clean commercial studio, confident expert presenter mood"
}
```

- HTTP `200`
- 当配置 `DEEPSEEK_API_KEY` 时，会调用 DeepSeek 根据口播文案生成；未配置时使用本地规则兜底。

错误响应：

- 缺少 `script` 时返回 HTTP `400`，错误为 `script is required`。

## `POST /projects/:projectId/render-package`

根据已持久化项目生成 HyperFrames 渲染包。

路径参数：

- `projectId`：项目 ID。

成功响应：

- HTTP `200`
- 返回 HyperFrames 渲染包信息。

错误响应：

```json
{
  "error": "projectId is required"
}
```

- 当 `projectId` 为空时返回 HTTP `400`。
- 当项目文件不存在时返回 HTTP `404`。
- 其他异常返回 HTTP `500`。

## 环境变量

- `PORT`：API 端口，默认 `8787`。
- `DEEPSEEK_API_KEY`：可选，设置后启用 DeepSeek provider。
- `DEEPSEEK_MODEL`：可选，默认 `deepseek-chat`。
