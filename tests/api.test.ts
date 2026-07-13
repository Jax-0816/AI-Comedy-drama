import { describe, expect, it } from 'vitest';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  generateHotpotVideoResponse,
  generateRenderPackageResponse,
  generateTalkingHeadPromptSettingsResponse,
  generateTalkingHeadStoryboardResponse
} from '../api/generate';
import { DeterministicProvider } from '../core/llm_provider';
import type { HotpotProject, HyperframesRenderPackage, TalkingHeadPromptSettings, TalkingHeadProject } from '../core/types';

describe('generate-hotpot-video api', () => {
  it('returns a stable project response for a valid idea', async () => {
    const tempRoot = await mkdtemp(join(tmpdir(), 'hotpot-api-'));

    const response = await generateHotpotVideoResponse(
      { idea: '火锅店里服务员发现一盘牛肉会自己移动' },
      tempRoot
    );

    expect(response.status).toBe(200);
    const body = response.body as HotpotProject;
    expect(body).toMatchObject({
      theme: 'hotpot short drama',
      total_duration: 60
    });
    expect(body.project_id).toBeTruthy();
    expect(body.character_system).toEqual(expect.any(Array));
    expect(body.environment_system).toEqual(expect.any(Object));
    expect(body.cinematic_system).toEqual(expect.any(Object));
    expect(body.shot_list).toHaveLength(6);
  });

  it('rejects missing ideas', async () => {
    const response = await generateHotpotVideoResponse({});

    expect(response.status).toBe(400);
    expect((response.body as { error: string }).error).toBe('idea is required');
  });

  it('generates a HyperFrames package for a saved project', async () => {
    const tempRoot = await mkdtemp(join(tmpdir(), 'hotpot-render-'));
    const projectResponse = await generateHotpotVideoResponse(
      { idea: '虾滑与牛肉丸的故事' },
      tempRoot
    );
    const project = projectResponse.body as HotpotProject;

    const response = await generateRenderPackageResponse(project.project_id, tempRoot);

    expect(response.status).toBe(200);
    const body = response.body as HyperframesRenderPackage;
    expect(body.render_runtime).toBe('hyperframes');
    expect(body.entry_file).toContain('index.html');
    expect(body.files).toEqual(expect.arrayContaining([
      expect.stringContaining('timeline.json'),
      expect.stringContaining('render.json')
    ]));
    expect(body.commands.preview).toContain('npx hyperframes preview');
  });
});


describe('generate-talking-head-storyboard api', () => {
  it('generates talking-head prompt settings from narration script', async () => {
    const response = await generateTalkingHeadPromptSettingsResponse({
      script: '很多火锅店老板不敢上毛肚，因为处理太费人工，采购只看价格会忽略出成率和规格稳定性。',
      characterName: '白西装口播主持人',
      characterDescription: '25-year-old Asian woman, white suit, silver slim-frame glasses'
    }, new DeterministicProvider());

    expect(response.status).toBe(200);
    const body = response.body as TalkingHeadPromptSettings;
    expect(body.stylePreference).toContain('business explainer');
    expect(body.characterStyleNote).toContain('expert presenter');
  });

  it('rejects missing scripts when generating talking-head prompt settings', async () => {
    const response = await generateTalkingHeadPromptSettingsResponse({
      characterName: '白西装口播主持人'
    });

    expect(response.status).toBe(400);
    expect((response.body as { error: string }).error).toBe('script is required');
  });

  it('returns a talking-head project for valid input', async () => {
    const tempRoot = await mkdtemp(join(tmpdir(), 'talking-head-api-'));

    const response = await generateTalkingHeadStoryboardResponse({
      script: '先固定人物三视图，再拆解口播文案，就能让每个镜头都围绕同一个角色稳定生成。',
      characterDescription: '25-year-old Asian woman, shoulder-length straight black hair, white suit, silver slim-frame glasses',
      stylePreference: 'cinematic realistic studio style'
    }, tempRoot);

    expect(response.status).toBe(200);
    const body = response.body as TalkingHeadProject;
    expect(body.mode).toBe('talking-head');
    expect(body.total_duration).toBe(30);
    expect(body.shot_list.length).toBeGreaterThanOrEqual(3);
    expect(body.shot_list[0].visual_prompt).toContain('silver slim-frame glasses');
  });

  it('rejects missing talking-head scripts', async () => {
    const response = await generateTalkingHeadStoryboardResponse({
      characterDescription: 'fixed character description'
    });

    expect(response.status).toBe(400);
    expect((response.body as { error: string }).error).toBe('script is required');
  });

  it('rejects missing character descriptions', async () => {
    const response = await generateTalkingHeadStoryboardResponse({
      script: '这是一段口播文案'
    });

    expect(response.status).toBe(400);
    expect((response.body as { error: string }).error).toBe('characterDescription is required');
  });
});
