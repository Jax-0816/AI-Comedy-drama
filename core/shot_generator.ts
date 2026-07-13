import type { CharacterProfile, CinematicSystem, EnvironmentSystem, IdeaAnalysis, StoryboardShot } from './types';
import { composeShotPrompt } from './prompt_composer';

type ShotSeed = Omit<StoryboardShot, 'prompt' | 'duration'>;

export function generateShots(
  analysis: IdeaAnalysis,
  characters: CharacterProfile[],
  environment: EnvironmentSystem,
  cinematic: CinematicSystem
): StoryboardShot[] {
  const seeds = seedsForPattern(analysis, characters[0]?.character_id ?? 'C001');
  return seeds.map((seed) => {
    const character = characters.find((item) => item.character_id === seed.character_ref) ?? characters[0];
    const shot = { ...seed, duration: 10 as const };
    return {
      ...shot,
      prompt: composeShotPrompt(shot, character, environment, cinematic)
    };
  });
}

function seedsForPattern(analysis: IdeaAnalysis, protagonistId: string): ShotSeed[] {
  if (analysis.storyPattern === 'delivery-twist') {
    return [
      seed(1, '火锅店打包区', '外卖员接到一单地址异常的火锅订单', '疑惑', protagonistId, 'medium', 'slow push in', '35mm'),
      seed(2, '夜晚街道', '外卖员提着保温箱穿过蒸汽弥漫的街口', '不安', protagonistId, 'wide', 'handheld follow', '24mm'),
      seed(3, '老旧楼道', '门牌号与订单地址完全重合', '紧张', protagonistId, 'close-up', 'tilt up', '50mm'),
      seed(4, '收货门口', '门从里面打开，暖红火锅光泄出', '悬疑', protagonistId, 'medium', 'static hold', '35mm'),
      seed(5, '屋内餐桌', '外卖员看见一个和自己相同背影的人坐在锅前', '震惊', protagonistId, 'wide', 'dolly in', '35mm'),
      seed(6, '门口特写', '订单小票上的名字慢慢变成自己的名字', '反转', protagonistId, 'close-up', 'rack focus', '85mm')
    ];
  }

  if (analysis.storyPattern === 'waiting') {
    return [
      seed(1, '火锅店靠窗双人桌', '女孩点燃火锅，把第二套餐具摆正', '期待', protagonistId, 'medium', 'static hold', '35mm'),
      seed(2, '桌面红油锅前', '她盯着手机未读消息，筷子没有动', '等待', protagonistId, 'close-up', 'slow push in', '50mm'),
      seed(3, '蒸汽弥漫的座位', '蒸汽遮住她的脸，只露出泛红的眼睛', '失落', protagonistId, 'close-up', 'handheld micro shake', '85mm'),
      seed(4, '火锅店走道', '服务员路过又撤下一副没有使用的碗筷', '克制', protagonistId, 'medium', 'dolly lateral', '35mm'),
      seed(5, '靠窗桌远景', '对面空座位被红色锅光照亮', '孤独', protagonistId, 'wide', 'static hold', '24mm'),
      seed(6, '锅面特写', '她把最后一片牛肉放进锅里，像放下一句没说出口的话', '释然', protagonistId, 'close-up', 'slow tilt down', '50mm')
    ];
  }

  if (analysis.storyPattern === 'mystery') {
    return [
      seed(1, '火锅店后厨监控角落', '监控画面里一盘牛肉在无人触碰时轻轻偏移', '诡异', protagonistId, 'wide', 'static surveillance', '24mm'),
      seed(2, '后厨备菜台', '主角数盘时发现牛肉分量少了一圈', '怀疑', protagonistId, 'medium', 'handheld push in', '35mm'),
      seed(3, '红油锅旁明档', '肉盘边缘沾着新鲜红油痕迹', '紧张', protagonistId, 'close-up', 'rack focus', '85mm'),
      seed(4, '狭窄后厨通道', '主角跟着地上的油点走向冷柜', '追踪', protagonistId, 'medium', 'handheld follow', '35mm'),
      seed(5, '冷柜门前', '冷柜门缝里传出轻微敲击，蒸汽从门边冒出', '恐惧', protagonistId, 'close-up', 'slow push in', '50mm'),
      seed(6, '备菜台终点', '肉盘回到原位，盘底留下“别下锅”的油字', '反转', protagonistId, 'medium', 'dolly in', '35mm')
    ];
  }

  return [
    seed(1, '火锅店明档', '主角端起一盘食材时听见盘子轻响', '好奇', protagonistId, 'medium', 'handheld push in', '35mm'),
    seed(2, '食材备菜台', '豆皮和川粉像排队一样挪到锅边', '荒诞', protagonistId, 'wide', 'dolly lateral', '24mm'),
    seed(3, '红油锅特写', '虾滑勺停在半空，汤面蒸汽突然加重', '紧张', protagonistId, 'close-up', 'rack focus', '85mm'),
    seed(4, '店内食客区', '食客们同时停筷看向明档', '尴尬', protagonistId, 'wide', 'static hold', '24mm'),
    seed(5, '后厨门口', '厨师和主角交换眼神，决定保护异常食材', '温暖', protagonistId, 'medium', 'slow push in', '35mm'),
    seed(6, '火锅桌前', '所有食材重新摆成一个小小的笑脸', '治愈', protagonistId, 'close-up', 'tilt down', '50mm')
  ];
}

function seed(
  shot_id: number,
  scene: string,
  action: string,
  emotion: string,
  character_ref: string,
  shot_type: ShotSeed['camera']['shot_type'],
  movement: string,
  lens: ShotSeed['camera']['lens']
): ShotSeed {
  return {
    shot_id,
    scene,
    action,
    emotion,
    character_ref,
    camera: { shot_type, movement, lens }
  };
}
