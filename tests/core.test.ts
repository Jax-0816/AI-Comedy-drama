import { describe, expect, it } from 'vitest';
import type { LlmProvider } from '../core/types';
import { buildHotpotProject } from '../core/project_builder';
import { buildTalkingHeadProject, buildTalkingHeadProjectWithProvider } from '../core/talking_head_storyboard';

describe('hotpot project generation', () => {
  it('generates a 60 second six-shot storyboard', async () => {
    const project = await buildHotpotProject('火锅店后厨的牛肉自己在减少');

    expect(project.total_duration).toBe(60);
    expect(project.shot_list).toHaveLength(6);
    expect(project.shot_list.every((shot) => shot.duration === 10)).toBe(true);
  });

  it('creates complete shot records', async () => {
    const project = await buildHotpotProject('外卖员送火锅发现收货地址是自己家');

    for (const shot of project.shot_list) {
      expect(shot.action).toBeTruthy();
      expect(shot.emotion).toBeTruthy();
      expect(shot.character_ref).toMatch(/^C\d{3}$/);
      expect(shot.camera.shot_type).toBeTruthy();
      expect(shot.camera.movement).toBeTruthy();
      expect(shot.camera.lens).toMatch(/mm$/);
      expect(shot.prompt).toContain('cinematic shot');
      expect(shot.prompt).toContain('consistent character design');
    }
  });

  it('generates front side and back character prompts', async () => {
    const project = await buildHotpotProject('女孩在火锅店等一个永远不会来的客人');
    const character = project.character_system[0];

    expect(character.three_view_prompt.front).toContain('front view');
    expect(character.three_view_prompt.side).toContain('profile side view');
    expect(character.three_view_prompt.back).toContain('rear back view');
    expect(character.three_view_generation_prompt).toContain('three-view character reference sheet');
    expect(character.three_view_lock_prompt).toContain('FACE_LOCK');
  });

  it('coerces non-hotpot ideas back into the hotpot domain', async () => {
    const project = await buildHotpotProject('办公室打印机突然开始唱歌');

    expect(project.environment_system.hotpot_domain_lock).toContain('火锅店');
    expect(project.shot_list[0].scene).toContain('火锅');
    expect(project.theme).toBe('hotpot short drama');
  });
});


describe('talking-head storyboard generation', () => {
  it('generates a 30 second storyboard with reusable character locks', () => {
    const project = buildTalkingHeadProject({
      script: '今天我想分享一个方法，帮助你在做短视频前先固定人物形象，再把口播内容拆成稳定分镜，让每次生成都更一致。',
      characterDescription: '25-year-old Asian woman, shoulder-length straight black hair, white suit, silver slim-frame glasses',
      stylePreference: 'cinematic realistic studio style'
    });

    expect(project.mode).toBe('talking-head');
    expect(project.total_duration).toBe(30);
    expect(project.shot_list.length).toBeGreaterThanOrEqual(3);
    expect(project.shot_list.length).toBeLessThanOrEqual(4);
    expect(project.shot_list.reduce((sum, shot) => sum + shot.duration, 0)).toBe(30);

    for (const shot of project.shot_list) {
      expect(shot.narration).toBeTruthy();
      expect(shot.narration.length).toBeLessThanOrEqual(45);
      expect(shot.visual_prompt).toContain(`"${shot.narration}"`);
      expect(shot.visual_prompt).toContain('speaking this exact Chinese voiceover to camera');
      expect(shot.visual_prompt).toContain('natural mouth movement synchronized with the voiceover');
      expect(shot.visual_prompt).toContain('shoulder-length straight black hair');
      expect(shot.visual_prompt).toContain('white suit');
      expect(shot.visual_prompt).toContain('cinematic realistic studio style');
      expect(shot.visual_prompt).toContain('composition');
      expect(shot.visual_prompt).toContain('lighting');
      expect(shot.visual_prompt).toContain('2k resolution');
      expect(shot.visual_prompt).toContain('--ar 9:16');
    }
  });


  it('applies a DeepSeek-style provider draft when available', async () => {
    const provider: LlmProvider = {
      async generateTalkingHeadStoryboardDraft() {
        return {
          title: 'DeepSeek 口播分镜',
          shots: [
            {
              narration: '第一段讲清人物固定的重要性。',
              visual_prompt: 'A presenter explains character consistency, camera/composition: medium close-up, lighting/atmosphere: soft studio lighting, 8k resolution, --ar 16:9'
            },
            {
              narration: '第二段展示三视图如何反复锁定。',
              visual_prompt: 'A presenter points to a turnaround reference, camera/composition: close-up shot, lighting/atmosphere: clean cinematic lighting, 8k resolution, --ar 16:9'
            },
            {
              narration: '第三段总结复制即用提示词。',
              visual_prompt: 'A presenter finishes with a confident look, camera/composition: static hold, lighting/atmosphere: warm key light, 8k resolution, --ar 16:9'
            }
          ]
        };
      }
    };

    const project = await buildTalkingHeadProjectWithProvider({
      script: '先固定人物三视图，再拆分口播文案，最后生成画面视觉提示词。',
      characterDescription: '25-year-old Asian woman, shoulder-length straight black hair, white suit, silver slim-frame glasses',
      stylePreference: 'cinematic realistic studio style'
    }, provider);

    expect(project.title).toBe('DeepSeek 口播分镜');
    expect(project.shot_list[0].visual_prompt).toContain('A presenter explains character consistency');
    expect(project.shot_list[0].visual_prompt).toContain('"第一段讲清人物固定的重要性。"');
    expect(project.shot_list[0].visual_prompt).toContain('speaking this exact Chinese voiceover to camera');
    expect(project.shot_list[0].visual_prompt).toContain('natural mouth movement synchronized with the voiceover');
    expect(project.shot_list[0].visual_prompt).toContain('shoulder-length straight black hair');
    expect(project.shot_list[0].visual_prompt).toContain('2k resolution');
    expect(project.shot_list[0].visual_prompt).toContain('--ar 9:16');
    expect(project.shot_list[0].visual_prompt).not.toContain('8k resolution');
    expect(project.shot_list[0].visual_prompt).not.toContain('--ar 16:9');
  });

  it('uses four shots for longer narration scripts', () => {
    const project = buildTalkingHeadProject({
      script: '很多人在制作口播视频时，会把所有注意力放在文案上，却忽略了人物一致性。其实只要先固定角色三视图，再让每个分镜反复引用发型服装配饰和体型，AI 生成时就更不容易漂移，画面也会更稳定。',
      characterDescription: '30-year-old male presenter, neat short hair, navy jacket, black turtleneck, square glasses',
      stylePreference: 'documentary studio realism'
    });

    expect(project.shot_list).toHaveLength(4);
    expect(project.shot_list.map((shot) => shot.duration)).toEqual([8, 8, 7, 7]);
  });
});
