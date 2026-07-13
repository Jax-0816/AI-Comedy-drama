import type { EnvironmentSystem, IdeaAnalysis } from './types';

export function buildEnvironmentLock(analysis: IdeaAnalysis): EnvironmentSystem {
  const location = analysis.storyPattern === 'delivery-twist'
    ? '火锅店打包区、夜晚街道、收货门口'
    : analysis.storyPattern === 'mystery'
      ? '火锅店后厨与店内明档'
      : '火锅店靠窗双人桌';

  return {
    world_id: `ENV-${analysis.storyPattern.toUpperCase()}`,
    location,
    hotpot_domain_lock: ['火锅店', '食材', '蒸汽', '红油锅底', '厨房动线', '食客环境声'],
    atmosphere: '暖色红油反光，蒸汽氤氲，高对比食欲光，轻微手持纪实感',
    props: ['铜锅或鸳鸯锅', '红油汤面', '牛肉盘', '鸭血', '豆皮', '川粉', '虾滑', '点菜单'],
    continuity_rules: [
      '所有镜头保留火锅题材元素',
      '蒸汽、红油反光和暖色店内光贯穿全片',
      '角色服装、发型、脸型不得漂移',
      '场景空间关系保持一致'
    ]
  };
}
