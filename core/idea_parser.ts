import type { IdeaAnalysis, StoryPattern, Tone } from './types';

const HOTPOT_TERMS = ['火锅店', '后厨', '食材', '牛肉', '鸭血', '豆皮', '川粉', '虾滑', '外卖', '锅底', '蒸汽'];

export function parseIdea(idea: string): IdeaAnalysis {
  const rawIdea = idea.trim();
  const hasHotpotContext = HOTPOT_TERMS.some((term) => rawIdea.includes(term));
  const normalizedIdea = hasHotpotContext
    ? rawIdea
    : `火锅店里发生的短剧：${rawIdea || '一盘神秘食材打破了后厨平静'}`;

  const tone = detectTone(normalizedIdea);
  const storyPattern = detectPattern(normalizedIdea);
  const domainTerms = HOTPOT_TERMS.filter((term) => normalizedIdea.includes(term));

  return {
    rawIdea,
    normalizedIdea,
    title: buildTitle(normalizedIdea, tone),
    tone,
    storyPattern,
    domainTerms: domainTerms.length ? domainTerms : ['火锅店', '食材', '蒸汽'],
    roles: inferRoles(normalizedIdea, storyPattern)
  };
}

function detectTone(idea: string): Tone {
  if (/等|不会来|空|失去|女孩/.test(idea)) return 'emotional';
  if (/自己家|过去|反转|地址|外卖/.test(idea)) return 'twist';
  if (/笑|误会|搞笑|离谱/.test(idea)) return 'comedy';
  return 'suspense';
}

function detectPattern(idea: string): StoryPattern {
  if (/外卖|地址|送餐/.test(idea)) return 'delivery-twist';
  if (/等|不会来|空/.test(idea)) return 'waiting';
  if (/自己|移动|减少|消失|异常/.test(idea)) return 'mystery';
  return 'ingredient-conflict';
}

function inferRoles(idea: string, pattern: StoryPattern): string[] {
  if (pattern === 'delivery-twist') return ['外卖员 / 主角', '神秘收货人', '火锅店打包员'];
  if (pattern === 'waiting') return ['等待的女孩 / 主角', '火锅店服务员', '空座位的客人'];
  if (/厨师|后厨/.test(idea)) return ['后厨厨师 / 主角', '火锅店服务员', '异常食材'];
  return ['火锅店服务员 / 主角', '后厨厨师', '异常食材'];
}

function buildTitle(idea: string, tone: Tone): string {
  const prefix = {
    suspense: '会移动的火锅食材',
    emotional: '蒸汽里的空座位',
    twist: '送到自己家的火锅',
    comedy: '后厨食材大误会'
  } satisfies Record<Tone, string>;

  if (idea.length <= 14) return idea;
  return prefix[tone];
}
