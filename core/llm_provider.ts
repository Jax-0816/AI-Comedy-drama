import type {
  IdeaAnalysis,
  LlmProvider,
  TalkingHeadPromptSettings,
  TalkingHeadPromptSettingsInput,
  TalkingHeadStoryboardDraft,
  TalkingHeadStoryboardInput
} from './types';

export class DeterministicProvider implements LlmProvider {
  async refineIdeaAnalysis(analysis: IdeaAnalysis): Promise<IdeaAnalysis> {
    return analysis;
  }

  async generateStoryboardDraft(_analysis: IdeaAnalysis): Promise<Record<string, never>> {
    return {};
  }

  async generateTalkingHeadPromptSettings(input: TalkingHeadPromptSettingsInput): Promise<TalkingHeadPromptSettings> {
    return createFallbackTalkingHeadPromptSettings(input);
  }
}

export class DeepSeekProvider implements LlmProvider {
  constructor(
    private readonly apiKey: string,
    private readonly model = process.env.DEEPSEEK_MODEL ?? 'deepseek-chat'
  ) {}

  async refineIdeaAnalysis(analysis: IdeaAnalysis): Promise<IdeaAnalysis> {
    const response = await fetch('https://api.deepseek.com/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.apiKey}`
      },
      body: JSON.stringify({
        model: this.model,
        temperature: 0.3,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content: [
              '你是 AI 火锅短剧导演系统的 Idea Parser。',
              '只输出 JSON，不要输出 markdown。',
              '必须保持火锅短剧领域：火锅店、后厨、食材、食客、外卖、供应链。',
              'tone 只能是 suspense, emotional, twist, comedy。',
              'storyPattern 只能是 mystery, waiting, delivery-twist, ingredient-conflict。',
              'roles 输出 3 个角色，必须包含主角。'
            ].join('\n')
          },
          {
            role: 'user',
            content: JSON.stringify({
              input_schema: {
                normalizedIdea: 'string',
                title: 'string',
                tone: 'suspense | emotional | twist | comedy',
                storyPattern: 'mystery | waiting | delivery-twist | ingredient-conflict',
                domainTerms: ['string'],
                roles: ['string']
              },
              current_analysis: analysis
            })
          }
        ]
      })
    });

    if (!response.ok) {
      throw new Error(`DeepSeek request failed: ${response.status}`);
    }

    const payload = await response.json() as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = payload.choices?.[0]?.message?.content;
    if (!content) return analysis;

    try {
      const refined = JSON.parse(content) as Partial<IdeaAnalysis>;
      return {
        ...analysis,
        normalizedIdea: stringOr(refined.normalizedIdea, analysis.normalizedIdea),
        title: stringOr(refined.title, analysis.title),
        tone: isTone(refined.tone) ? refined.tone : analysis.tone,
        storyPattern: isStoryPattern(refined.storyPattern) ? refined.storyPattern : analysis.storyPattern,
        domainTerms: stringArrayOr(refined.domainTerms, analysis.domainTerms),
        roles: stringArrayOr(refined.roles, analysis.roles).slice(0, 3)
      };
    } catch {
      return analysis;
    }
  }
  async generateTalkingHeadStoryboardDraft(input: TalkingHeadStoryboardInput): Promise<TalkingHeadStoryboardDraft> {
    const response = await fetch('https://api.deepseek.com/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.apiKey}`
      },
      body: JSON.stringify({
        model: this.model,
        temperature: 0.4,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content: [
              '你是顶级的视频分镜脚本专家和 AI 视频 Prompt Engineer。',
              '根据用户粘贴的口播文案、人物固定三视图特征、视频风格偏好，生成 30 秒口播 AI 视频分镜。',
              '只输出 JSON，不要输出 markdown，不要解释。',
              '必须输出 3 到 4 个 shots。',
              '每个 shot 的 narration 是中文口播片段，约 30-45 个中文汉字，适合 7-10 秒朗读。',
              '每个 shot 的 visual_prompt 必须是英文，结构为：主体动作 + 运镜/构图 + 光影/氛围 + 画质标签。',
              '每个 visual_prompt 必须完整插入对应 shot.narration 的中文原文，并明确人物正在对镜头说出这段口播。',
              '每个 visual_prompt 必须要求自然开口、口型与这段中文口播同步、表情和语气符合口播内容。',
              '每个 visual_prompt 必须高频重申人物固定三视图特征，包含发型、服装、配饰、体型、脸部结构、轮廓等，防止视频生成走形。',
              'visual_prompt 必须包含 camera/composition、lighting/atmosphere、strict character consistency、2k resolution、--ar 9:16。'
            ].join('\n')
          },
          {
            role: 'user',
            content: JSON.stringify({
              output_schema: {
                title: 'string, short Chinese title',
                shots: [
                  {
                    narration: 'string, Chinese narration segment',
                    visual_prompt: 'string, English prompt ready to copy into AI video tools, including the exact Chinese narration as spoken voiceover text'
                  }
                ]
              },
              input
            })
          }
        ]
      })
    });

    if (!response.ok) {
      throw new Error(`DeepSeek request failed: ${response.status}`);
    }

    const payload = await response.json() as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = payload.choices?.[0]?.message?.content;
    if (!content) return { shots: [] };

    try {
      const parsed = JSON.parse(content) as Partial<TalkingHeadStoryboardDraft>;
      return {
        title: typeof parsed.title === 'string' ? parsed.title.trim() : undefined,
        shots: normalizeTalkingHeadDraftShots(parsed.shots)
      };
    } catch {
      return { shots: [] };
    }
  }

  async generateTalkingHeadPromptSettings(input: TalkingHeadPromptSettingsInput): Promise<TalkingHeadPromptSettings> {
    const response = await fetch('https://api.deepseek.com/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.apiKey}`
      },
      body: JSON.stringify({
        model: this.model,
        temperature: 0.35,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content: [
              '你是 AI 口播视频提示词策划专家。',
              '根据用户粘贴的中文口播文案和当前人物固定三视图描述，为口播视频生成两个英文短字段。',
              '只输出 JSON，不要输出 markdown，不要解释。',
              'stylePreference 是整体视频生成风格，必须是英文短语，8 到 14 个英文词，适合直接进入 AI 视频 prompt。',
              'characterStyleNote 是当前人物的风格备注，必须是英文短语，8 到 16 个英文词，描述工作室、情绪、质感或视觉调性。',
              '两个字段都必须根据口播文案的行业、语气和表达目标生成，不要复述整段口播。'
            ].join('\n')
          },
          {
            role: 'user',
            content: JSON.stringify({
              output_schema: {
                stylePreference: 'string, English short phrase for video generation style',
                characterStyleNote: 'string, English short phrase for the selected character style note'
              },
              input
            })
          }
        ]
      })
    });

    if (!response.ok) {
      throw new Error(`DeepSeek request failed: ${response.status}`);
    }

    const payload = await response.json() as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = payload.choices?.[0]?.message?.content;
    if (!content) return createFallbackTalkingHeadPromptSettings(input);

    try {
      const parsed = JSON.parse(content) as Partial<TalkingHeadPromptSettings>;
      const fallback = createFallbackTalkingHeadPromptSettings(input);
      return {
        stylePreference: stringOr(parsed.stylePreference, fallback.stylePreference),
        characterStyleNote: stringOr(parsed.characterStyleNote, fallback.characterStyleNote)
      };
    } catch {
      return createFallbackTalkingHeadPromptSettings(input);
    }
  }

}

export function createFallbackTalkingHeadPromptSettings(input: TalkingHeadPromptSettingsInput): TalkingHeadPromptSettings {
  const compactScript = input.script.replace(/\s+/g, '');
  const isProductOrBusiness = /老板|门店|采购|供应链|成本|转化|客户|成交|品牌|产品|价格|规格/u.test(compactScript);
  const isEducational = /方法|技巧|步骤|逻辑|为什么|如何|指标|标准/u.test(compactScript);
  const isEmotional = /痛点|焦虑|信任|体验|选择|担心|害怕/u.test(compactScript);

  if (isProductOrBusiness) {
    return {
      stylePreference: 'cinematic realistic business explainer studio style',
      characterStyleNote: 'clean commercial studio, confident expert presenter mood'
    };
  }
  if (isEducational) {
    return {
      stylePreference: 'clear cinematic educational talking-head studio style',
      characterStyleNote: 'bright creator studio, calm instructional presenter mood'
    };
  }
  if (isEmotional) {
    return {
      stylePreference: 'warm cinematic realistic storytelling studio style',
      characterStyleNote: 'soft warm studio, empathetic trustworthy presenter mood'
    };
  }
  return {
    stylePreference: 'cinematic realistic talking-head studio style',
    characterStyleNote: 'clean creator studio, natural confident presenter mood'
  };
}


function normalizeTalkingHeadDraftShots(value: unknown): TalkingHeadStoryboardDraft['shots'] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => {
      if (!item || typeof item !== 'object') return null;
      const record = item as { narration?: unknown; visual_prompt?: unknown; visualPrompt?: unknown; prompt?: unknown };
      const narration = typeof record.narration === 'string' ? record.narration.trim() : '';
      const visual_prompt = typeof record.visual_prompt === 'string'
        ? record.visual_prompt.trim()
        : typeof record.visualPrompt === 'string'
          ? record.visualPrompt.trim()
          : typeof record.prompt === 'string'
            ? record.prompt.trim()
            : '';
      return narration && visual_prompt ? { narration, visual_prompt } : null;
    })
    .filter((item): item is TalkingHeadStoryboardDraft['shots'][number] => Boolean(item))
    .slice(0, 4);
}

export function createConfiguredProvider(): LlmProvider {
  const apiKey = process.env.DEEPSEEK_API_KEY?.trim();
  return apiKey ? new DeepSeekProvider(apiKey) : new DeterministicProvider();
}

function stringOr(value: unknown, fallback: string): string {
  return typeof value === 'string' && value.trim() ? value.trim() : fallback;
}

function stringArrayOr(value: unknown, fallback: string[]): string[] {
  if (!Array.isArray(value)) return fallback;
  const items = value
    .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    .map((item) => item.trim());
  return items.length ? items : fallback;
}

function isTone(value: unknown): value is IdeaAnalysis['tone'] {
  return value === 'suspense' || value === 'emotional' || value === 'twist' || value === 'comedy';
}

function isStoryPattern(value: unknown): value is IdeaAnalysis['storyPattern'] {
  return value === 'mystery' || value === 'waiting' || value === 'delivery-twist' || value === 'ingredient-conflict';
}
