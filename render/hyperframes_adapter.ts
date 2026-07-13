import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import type { HotpotProject, HyperframesRenderPackage, StoryboardShot } from '../core/types';

export async function loadProject(projectId: string, rootDir = process.cwd()): Promise<HotpotProject> {
  const filePath = join(rootDir, 'projects', `project_${projectId}`, 'storyboard.json');
  const content = await readFile(filePath, 'utf8');
  return JSON.parse(content) as HotpotProject;
}

export async function createHyperframesPackage(
  project: HotpotProject,
  rootDir = process.cwd()
): Promise<HyperframesRenderPackage> {
  const projectDir = join(rootDir, 'projects', `project_${project.project_id}`);
  const packageDir = join(projectDir, 'hyperframes');
  await mkdir(packageDir, { recursive: true });

  const timeline = buildTimeline(project);
  const renderManifest = {
    project_id: project.project_id,
    render_runtime: 'hyperframes',
    composition_id: compositionId(project.project_id),
    duration: project.total_duration,
    width: 1920,
    height: 1080,
    source_storyboard: '../storyboard.json',
    generated_at: new Date().toISOString(),
    notes: [
      'This is a local HyperFrames render package generated from HotpotProject JSON.',
      'It can be previewed as HTML now; MP4 render requires FFmpeg and HyperFrames CLI.'
    ]
  };

  const files = [
    ['index.html', buildHtml(project, timeline)],
    ['timeline.json', `${JSON.stringify(timeline, null, 2)}\n`],
    ['render.json', `${JSON.stringify(renderManifest, null, 2)}\n`],
    ['README.md', buildReadme(project)]
  ] as const;

  await Promise.all(files.map(([filename, content]) => writeFile(join(packageDir, filename), content, 'utf8')));

  return {
    project_id: project.project_id,
    render_runtime: 'hyperframes',
    duration: project.total_duration,
    package_dir: relative(rootDir, packageDir),
    entry_file: relative(rootDir, join(packageDir, 'index.html')),
    files: files.map(([filename]) => relative(rootDir, join(packageDir, filename))),
    commands: {
      preview: `cd "${relative(rootDir, packageDir)}" && npx hyperframes preview`,
      lint: `cd "${relative(rootDir, packageDir)}" && npx hyperframes lint`,
      validate: `cd "${relative(rootDir, packageDir)}" && npx hyperframes validate`,
      render_draft: `cd "${relative(rootDir, packageDir)}" && npx hyperframes render --quality draft --output ../renders/${project.project_id}.mp4`
    },
    notes: [
      '当前步骤只生成 HyperFrames 工程包，不自动渲染 MP4。',
      '本机渲染 MP4 前需要安装 FFmpeg。',
      '镜头素材可先用 prompt 占位；后续可接图像/视频模型替换每个 shot 的视觉资产。'
    ]
  };
}

function buildTimeline(project: HotpotProject) {
  let cursor = 0;
  return {
    project_id: project.project_id,
    title: project.title,
    composition_id: compositionId(project.project_id),
    duration: project.total_duration,
    global_style: {
      theme: project.theme,
      environment: project.environment_system.atmosphere,
      cinematic: project.cinematic_system
    },
    shots: project.shot_list.map((shot) => {
      const start = cursor;
      cursor += shot.duration;
      return {
        ...shot,
        start,
        end: cursor,
        motion_preset: motionPresetForShot(shot)
      };
    })
  };
}

function buildHtml(project: HotpotProject, timeline: ReturnType<typeof buildTimeline>): string {
  const id = compositionId(project.project_id);
  const shotMarkup = timeline.shots.map((shot) => buildShotMarkup(shot)).join('\n');
  const timelineJson = JSON.stringify(timeline).replace(/</g, '\\u003c');

  return `<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(project.title)} - HyperFrames Package</title>
  </head>
  <body>
    <div id="${id}" data-composition-id="${id}" data-start="0" data-duration="${project.total_duration}" data-width="1920" data-height="1080">
      <style>
        html, body { margin: 0; width: 100%; height: 100%; background: #170f0b; font-family: sans-serif; }
        #${id} { position: relative; width: 1920px; height: 1080px; overflow: hidden; color: #fff7ed; background: radial-gradient(circle at 24% 18%, rgba(251, 146, 60, .28), transparent 28%), linear-gradient(135deg, #170f0b 0%, #2b130c 48%, #0f0b09 100%); }
        .steam { position: absolute; inset: 0; background: radial-gradient(circle at 22% 70%, rgba(255,255,255,.18), transparent 18%), radial-gradient(circle at 72% 42%, rgba(255,255,255,.12), transparent 22%); filter: blur(18px); opacity: .72; }
        .grain { position: absolute; inset: 0; background-image: linear-gradient(rgba(255,255,255,.035) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.025) 1px, transparent 1px); background-size: 6px 6px; mix-blend-mode: overlay; opacity: .35; }
        .shot { position: absolute; inset: 72px; display: grid; grid-template-columns: 1.05fr .95fr; gap: 42px; align-items: center; opacity: 0; transform: scale(.985); }
        .shot-card { min-height: 620px; padding: 46px; border: 1px solid rgba(255, 237, 213, .22); border-radius: 18px; background: rgba(24, 15, 10, .72); box-shadow: 0 34px 90px rgba(0,0,0,.38); }
        .shot-id { color: #fed7aa; font-size: 28px; letter-spacing: 0; }
        .scene { margin-top: 26px; font-size: 72px; line-height: 1.05; font-weight: 800; letter-spacing: 0; }
        .action { margin-top: 28px; color: #ffedd5; font-size: 34px; line-height: 1.35; }
        .meta { display: flex; flex-wrap: wrap; gap: 14px; margin-top: 34px; }
        .tag { padding: 10px 16px; border: 1px solid rgba(251, 146, 60, .48); border-radius: 999px; color: #fed7aa; font-size: 22px; background: rgba(194, 65, 12, .18); }
        .prompt-panel { padding: 36px; border-radius: 18px; background: rgba(255, 247, 237, .94); color: #2b130c; }
        .prompt-title { font-size: 24px; font-weight: 800; color: #9a3412; }
        .prompt { margin-top: 18px; font-size: 25px; line-height: 1.42; }
        .footer { position: absolute; left: 72px; right: 72px; bottom: 34px; display: flex; justify-content: space-between; color: rgba(255, 247, 237, .68); font-size: 22px; }
      </style>
      <div class="steam"></div>
      ${shotMarkup}
      <div class="grain"></div>
      <div class="footer"><span>${escapeHtml(project.title)}</span><span>Hotpot AI Cinematic Director / HyperFrames package</span></div>
      <script type="application/json" id="timeline-data">${timelineJson}</script>
      <script src="https://cdn.jsdelivr.net/npm/gsap@3/dist/gsap.min.js"></script>
      <script>
        window.__timelines = window.__timelines || {};
        const shots = Array.from(document.querySelectorAll('.shot'));
        const duration = ${project.total_duration};
        if (window.gsap) {
          const tl = gsap.timeline({ paused: true });
          shots.forEach((shot) => {
            const start = Number(shot.dataset.start);
            const shotDuration = Number(shot.dataset.duration);
            tl.to(shot, { opacity: 1, scale: 1, duration: .6, ease: 'power2.out', overwrite: 'auto' }, start);
            tl.to(shot, { opacity: 0, scale: 1.018, duration: .6, ease: 'power2.in', overwrite: 'auto' }, start + shotDuration - .6);
          });
          window.__timelines['${id}'] = tl;
        } else {
          shots.forEach((shot, index) => { shot.style.opacity = index === 0 ? '1' : '0'; });
          window.__timelines['${id}'] = { duration: () => duration, seek: () => {}, pause: () => {}, play: () => {} };
        }
      </script>
    </div>
  </body>
</html>
`;
}

function buildShotMarkup(shot: ReturnType<typeof buildTimeline>['shots'][number]): string {
  return `      <section id="shot-${shot.shot_id.toString().padStart(2, '0')}" class="shot clip" data-start="${shot.start}" data-duration="${shot.duration}" data-track-index="0">
        <div class="shot-card">
          <div class="shot-id">SHOT ${shot.shot_id.toString().padStart(2, '0')} / ${shot.duration}s</div>
          <div class="scene">${escapeHtml(shot.scene)}</div>
          <div class="action">${escapeHtml(shot.action)}</div>
          <div class="meta">
            <span class="tag">${escapeHtml(shot.emotion)}</span>
            <span class="tag">${escapeHtml(shot.camera.shot_type)}</span>
            <span class="tag">${escapeHtml(shot.camera.movement)}</span>
            <span class="tag">${escapeHtml(shot.camera.lens)}</span>
            <span class="tag">${escapeHtml(shot.motion_preset)}</span>
          </div>
        </div>
        <aside class="prompt-panel">
          <div class="prompt-title">AI VIDEO PROMPT</div>
          <div class="prompt">${escapeHtml(shot.prompt)}</div>
        </aside>
      </section>`;
}

function buildReadme(project: HotpotProject): string {
  return `# ${project.title} HyperFrames Package

Generated from \`projects/project_${project.project_id}/storyboard.json\`.

## Files

- \`index.html\`: local HyperFrames-style composition preview
- \`timeline.json\`: structured timeline generated from shot list
- \`render.json\`: render metadata

## Commands

\`\`\`bash
npx hyperframes lint
npx hyperframes validate
npx hyperframes preview
npx hyperframes render --quality draft --output ../renders/${project.project_id}.mp4
\`\`\`

MP4 render requires FFmpeg.
`;
}

function motionPresetForShot(shot: StoryboardShot): string {
  if (/rack focus/i.test(shot.camera.movement)) return 'focus-swap';
  if (/follow|handheld/i.test(shot.camera.movement)) return 'handheld-follow';
  if (/dolly|push/i.test(shot.camera.movement)) return 'slow-push';
  if (/tilt/i.test(shot.camera.movement)) return 'tilt-reveal';
  return 'static-steam';
}

function compositionId(projectId: string): string {
  return `hotpot-${projectId.toLowerCase().replace(/[^a-z0-9_-]/g, '-')}`;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
