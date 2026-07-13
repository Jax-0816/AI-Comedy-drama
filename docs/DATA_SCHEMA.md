# Data Schema

本项目的数据结构以 [AI Director Engine Output Spec](AI_DIRECTOR_ENGINE_SPEC.md) 为最高优先级协议。代码中的类型、测试和接口文档都应与该协议保持一致。

## 顶层输出

最终输出必须是一个顶层 JSON 对象，并包含以下核心模块：

```json
{
  "project_meta": {
    "title": "",
    "type": "短视频",
    "duration": 60,
    "style_preference": "电影级写实",
    "logline": ""
  },
  "character_asset_system": [],
  "cinematic_language_system": {},
  "storyboard_engine": {},
  "style_prompt_control_system": {}
}
```

当前代码中的 `HotpotProject` 类型会围绕同类概念组织数据，并包含项目 ID、标题、主题、角色系统、镜头列表、prompt 包和渲染包所需字段。

## 必需模块

- `character_asset_system`：角色三视图、视觉锁定、动作库、情绪库和角色 prompt。
- `cinematic_language_system`：镜头类型、运镜规则、电影风格、光影规则和情绪映射。
- `storyboard_engine`：总时长、镜头列表、叙事结构和每镜头生成信息。
- `style_prompt_control_system`：全局风格、风格锁、prompt 模板和逐镜头 prompt。

## 质量约束

- 所有镜头时长总和必须等于项目总时长。
- 每个镜头只表达一个核心动作和一个主情绪。
- 同一角色必须继承同一套视觉锁定。
- prompt 必须包含角色锁定、环境锁定、镜头语言、动作、情绪、光影、风格锁定和负向约束。
- 禁止只输出“高级感”“电影感”“氛围拉满”等不可执行描述。
