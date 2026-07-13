import type { CharacterProfile, IdeaAnalysis } from './types';

export function buildCharacterSystem(analysis: IdeaAnalysis): CharacterProfile[] {
  return analysis.roles.slice(0, 3).map((role, index) => createCharacter(index + 1, role, analysis));
}

function createCharacter(order: number, role: string, analysis: IdeaAnalysis): CharacterProfile {
  const isIngredient = role.includes('食材');
  const id = `C${String(order).padStart(3, '0')}`;
  const name = isIngredient ? '会动的牛肉盘' : nameForRole(role, order);
  const appearance = isIngredient
    ? {
        face: '拟人化食材表情，细小眼神，高辨识度',
        hair: '无头发，牛肉纹理清晰',
        clothing: '白瓷肉盘，边缘带红色火锅油光',
        body: '低矮盘状轮廓，牛肉片层次分明'
      }
    : {
        face: order === 1 ? '圆脸，清晰五官，眼神紧张但坚定' : '长脸，五官利落，眉眼有职业感',
        hair: order === 1 ? '黑色短发，微卷，发梢固定不漂移' : '黑色束发或厨师帽下短发',
        clothing: role.includes('外卖员') ? '黄色外卖夹克+黑色长裤' : '红色围裙+黑色T恤，胸前小火锅店标',
        body: order === 1 ? '瘦高，肩线清晰' : '中等身材，动作干练'
      };

  return {
    character_id: id,
    name,
    age: isIngredient ? 1 : order === 1 ? 22 : 31,
    role,
    appearance_lock: appearance,
    three_view_prompt: {
      front: characterSheetPrompt(id, name, appearance, analysis.title, 'front view, neutral expression, even frontal light'),
      side: characterSheetPrompt(id, name, appearance, analysis.title, 'profile side view, clear silhouette, hair and costume structure visible'),
      back: characterSheetPrompt(id, name, appearance, analysis.title, 'rear back view, complete costume structure, back details visible')
    },
    three_view_generation_prompt: threeViewGenerationPrompt(id, name, role, appearance, analysis.title),
    three_view_lock_prompt: threeViewLockPrompt(id, name, role, appearance)
  };
}

function nameForRole(role: string, order: number): string {
  if (role.includes('女孩')) return '等人的女孩阿雾';
  if (role.includes('外卖员')) return '外卖员阿诚';
  if (role.includes('厨师')) return '后厨厨师老周';
  if (role.includes('收货人')) return '神秘收货人';
  return order === 1 ? '火锅店服务员小林' : '火锅店同事阿敏';
}

function characterSheetPrompt(
  id: string,
  name: string,
  appearance: CharacterProfile['appearance_lock'],
  title: string,
  view: string
): string {
  return [
    `cinematic character sheet for ${id} ${name}`,
    view,
    `locked face: ${appearance.face}`,
    `locked hair: ${appearance.hair}`,
    `locked clothing: ${appearance.clothing}`,
    `locked body: ${appearance.body}`,
    `hotpot short drama ${title}`,
    'consistent character design, high realism, clean neutral background'
  ].join(', ');
}

function threeViewGenerationPrompt(
  id: string,
  name: string,
  role: string,
  appearance: CharacterProfile['appearance_lock'],
  title: string
): string {
  return [
    `Create a cinematic three-view character reference sheet for ${id} ${name}, role: ${role}.`,
    'Layout: one image with three aligned full-body views: front view, side profile view, back view.',
    'Front view: neutral expression, even frontal lighting, clear facial structure.',
    'Side view: clear silhouette, readable head structure, clothing thickness and body profile.',
    'Back view: full costume structure, back details, readable silhouette.',
    `Visual lock: face=${appearance.face}; hair_or_head=${appearance.hair}; clothing=${appearance.clothing}; body=${appearance.body}.`,
    `Project context: hotpot short drama "${title}".`,
    'Style: cinematic realism, clean neutral background, consistent character design, sharp material details, no pose drift, no outfit drift, no face inconsistency.'
  ].join(' ');
}

function threeViewLockPrompt(
  id: string,
  name: string,
  role: string,
  appearance: CharacterProfile['appearance_lock']
): string {
  return [
    `CHARACTER_ID: ${id}`,
    `NAME: ${name}`,
    `ROLE: ${role}`,
    `FACE_LOCK: ${appearance.face}`,
    `HAIR_OR_HEAD_LOCK: ${appearance.hair}`,
    `CLOTHING_LOCK: ${appearance.clothing}`,
    `BODY_SHAPE_LOCK: ${appearance.body}`,
    'CONSISTENCY_RULES: keep the same face, head structure, outfit color, body proportion, silhouette, and signature props across every shot.'
  ].join('\n');
}
