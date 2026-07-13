import cors from 'cors';
import 'dotenv/config';
import express from 'express';
import type { LlmProvider } from '../core/types';
import { buildHotpotProject, persistProject } from '../core/project_builder';
import { buildTalkingHeadProjectWithProvider, persistTalkingHeadProject } from '../core/talking_head_storyboard';
import { createConfiguredProvider, createFallbackTalkingHeadPromptSettings } from '../core/llm_provider';
import { createHyperframesPackage, loadProject } from '../render/hyperframes_adapter';

export async function generateHotpotVideoResponse(body: unknown, rootDir = process.cwd()) {
  const requestBody = body as { idea?: unknown } | null;
  const idea = typeof requestBody?.idea === 'string' ? requestBody.idea.trim() : '';
  if (!idea) {
    return { status: 400, body: { error: 'idea is required' } };
  }

  const project = await buildHotpotProject(idea, createConfiguredProvider());
  await persistProject(project, rootDir);
  return { status: 200, body: project };
}

export async function generateTalkingHeadStoryboardResponse(body: unknown, rootDir = process.cwd()) {
  const requestBody = body as {
    script?: unknown;
    characterDescription?: unknown;
    stylePreference?: unknown;
    characterName?: unknown;
  } | null;
  const script = typeof requestBody?.script === 'string' ? requestBody.script.trim() : '';
  const characterDescription = typeof requestBody?.characterDescription === 'string'
    ? requestBody.characterDescription.trim()
    : '';
  const stylePreference = typeof requestBody?.stylePreference === 'string'
    ? requestBody.stylePreference.trim()
    : '';
  const characterName = typeof requestBody?.characterName === 'string'
    ? requestBody.characterName.trim()
    : '';

  if (!script) {
    return { status: 400, body: { error: 'script is required' } };
  }
  if (!characterDescription) {
    return { status: 400, body: { error: 'characterDescription is required' } };
  }

  const project = await buildTalkingHeadProjectWithProvider(
    { script, characterDescription, stylePreference, characterName },
    createConfiguredProvider()
  );
  await persistTalkingHeadProject(project, rootDir);
  return { status: 200, body: project };
}

export async function generateTalkingHeadPromptSettingsResponse(body: unknown, provider: LlmProvider = createConfiguredProvider()) {
  const requestBody = body as {
    script?: unknown;
    characterName?: unknown;
    characterDescription?: unknown;
  } | null;
  const script = typeof requestBody?.script === 'string' ? requestBody.script.trim() : '';
  const characterName = typeof requestBody?.characterName === 'string' ? requestBody.characterName.trim() : '';
  const characterDescription = typeof requestBody?.characterDescription === 'string'
    ? requestBody.characterDescription.trim()
    : '';

  if (!script) {
    return { status: 400, body: { error: 'script is required' } };
  }

  const input = {
    script,
    characterName,
    characterDescription
  };
  const settings = await provider.generateTalkingHeadPromptSettings?.(input)
    ?? createFallbackTalkingHeadPromptSettings(input);
  return { status: 200, body: settings };
}

export async function generateRenderPackageResponse(projectId: string, rootDir = process.cwd()) {
  if (!projectId.trim()) {
    return { status: 400, body: { error: 'projectId is required' } };
  }

  const project = await loadProject(projectId, rootDir);
  const renderPackage = await createHyperframesPackage(project, rootDir);
  return { status: 200, body: renderPackage };
}

export function createApp() {
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '1mb' }));

  app.get('/health', (_req, res) => {
    res.json({ ok: true, service: 'hotpot-ai-director' });
  });

  app.post('/generate-hotpot-video', async (req, res) => {
    try {
      const result = await generateHotpotVideoResponse(req.body);
      res.status(result.status).json(result.body);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown generation error';
      res.status(500).json({ error: message });
    }
  });

  app.post('/generate-talking-head-storyboard', async (req, res) => {
    try {
      const result = await generateTalkingHeadStoryboardResponse(req.body);
      res.status(result.status).json(result.body);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown talking-head generation error';
      res.status(500).json({ error: message });
    }
  });

  app.post('/generate-talking-head-prompt-settings', async (req, res) => {
    try {
      const result = await generateTalkingHeadPromptSettingsResponse(req.body);
      res.status(result.status).json(result.body);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown talking-head settings generation error';
      res.status(500).json({ error: message });
    }
  });

  app.post('/projects/:projectId/render-package', async (req, res) => {
    try {
      const result = await generateRenderPackageResponse(req.params.projectId);
      res.status(result.status).json(result.body);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown render package error';
      const status = /ENOENT/.test(message) ? 404 : 500;
      res.status(status).json({ error: message });
    }
  });

  return app;
}

const isDirectRun = process.argv[1]?.endsWith('api/generate.ts');

if (isDirectRun) {
  const port = Number(process.env.PORT ?? 8787);
  createApp().listen(port, () => {
    console.log(`Hotpot AI Director API listening on http://localhost:${port}`);
  });
}
