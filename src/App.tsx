import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Col,
  ConfigProvider,
  Descriptions,
  Divider,
  Image,
  Input,
  Layout,
  List,
  Popconfirm,
  Row,
  Segmented,
  Select,
  Space,
  Statistic,
  Table,
  Tabs,
  Tag,
  Typography,
  Upload,
  message
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  BadgeCheck,
  ClipboardCheck,
  Download,
  Film,
  Flame,
  PackageOpen,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  UploadCloud,
  UserRound,
  WandSparkles
} from 'lucide-react';
import type {
  CharacterProfile,
  HotpotProject,
  HyperframesRenderPackage,
  StoryboardShot,
  TalkingHeadCharacterPreset,
  TalkingHeadPromptSettings,
  TalkingHeadProject,
  TalkingHeadStoryboardShot
} from '../core/types';
import {
  WORKBENCH_RETENTION_MINUTES,
  clearWorkbenchState,
  cloneWorkbenchState,
  loadWorkbenchState,
  saveWorkbenchState,
  type ProjectRecord,
  type WorkbenchMode,
  type WorkbenchState
} from './workbenchPersistence';

const { Header, Content } = Layout;
const { TextArea } = Input;

async function readJsonResponse<T>(response: Response, fallbackMessage: string): Promise<T & { error?: string }> {
  const text = await response.text();
  if (!text.trim()) {
    return { error: fallbackMessage } as T & { error?: string };
  }

  try {
    return JSON.parse(text) as T & { error?: string };
  } catch {
    return { error: text } as T & { error?: string };
  }
}

const sampleIdea = '火锅店里服务员发现一盘牛肉会自己移动';
const sampleTalkingScript = '先固定人物三视图，再把口播文案拆成稳定分镜，每个镜头都反复引用角色特征，AI 视频就更容易保持同一个人。';
const defaultStylePreference = '';

const defaultCharacterPresets: TalkingHeadCharacterPreset[] = [
  {
    preset_id: 'asian-host-white-suit',
    name: '白西装口播主持人',
    character_description: '25-year-old Asian woman, shoulder-length straight black hair, white suit, silver slim-frame glasses, slim body proportions, clean professional presenter silhouette',
    style_note: ''
  },
  {
    preset_id: 'male-presenter-navy',
    name: '深蓝夹克讲述者',
    character_description: '30-year-old Asian male presenter, neat short black hair, navy jacket, black turtleneck, square black glasses, medium build, calm trustworthy face',
    style_note: ''
  },
  {
    preset_id: 'animated-coach',
    name: '3D 动画知识教练',
    character_description: 'friendly 3D animated female coach, auburn bob haircut, teal blazer, white shirt, round gold earrings, expressive eyes, balanced full-body proportions',
    style_note: ''
  }
];

const defaultWorkbenchState: WorkbenchState = {
  workspaceMode: 'hotpot',
  idea: sampleIdea,
  talkingScript: sampleTalkingScript,
  stylePreference: defaultStylePreference,
  characterPresets: defaultCharacterPresets,
  selectedCharacterId: defaultCharacterPresets[0].preset_id,
  projects: [],
  activeProjectId: null
};

export function App() {
  const [initialWorkbench] = useState(() => loadWorkbenchState(defaultWorkbenchState));
  const [workspaceMode, setWorkspaceMode] = useState<WorkbenchMode>(initialWorkbench.workspaceMode);
  const [idea, setIdea] = useState(initialWorkbench.idea);
  const [talkingScript, setTalkingScript] = useState(initialWorkbench.talkingScript);
  const [stylePreference, setStylePreference] = useState(initialWorkbench.stylePreference);
  const [characterPresets, setCharacterPresets] = useState<TalkingHeadCharacterPreset[]>(initialWorkbench.characterPresets);
  const [selectedCharacterId, setSelectedCharacterId] = useState(initialWorkbench.selectedCharacterId);
  const [projects, setProjects] = useState<ProjectRecord[]>(initialWorkbench.projects);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(initialWorkbench.activeProjectId);
  const [loading, setLoading] = useState(false);
  const [renderLoading, setRenderLoading] = useState(false);
  const [promptSettingsLoading, setPromptSettingsLoading] = useState<'style' | 'character' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const skipNextPersistence = useRef(false);
  const [api, contextHolder] = message.useMessage();

  const selectedCharacter = useMemo(
    () => characterPresets.find((item) => item.preset_id === selectedCharacterId) ?? characterPresets[0],
    [characterPresets, selectedCharacterId]
  );

  const activeRecord = useMemo(
    () => projects.find((item) => item.project.project_id === activeProjectId) ?? projects[0] ?? null,
    [activeProjectId, projects]
  );
  const activeHotpotProject = activeRecord?.mode === 'hotpot' ? activeRecord.project : null;
  const activeRenderPackage = activeRecord?.mode === 'hotpot' ? activeRecord.renderPackage : null;

  useEffect(() => {
    if (skipNextPersistence.current) {
      skipNextPersistence.current = false;
      return;
    }

    saveWorkbenchState({
      workspaceMode,
      idea,
      talkingScript,
      stylePreference,
      characterPresets,
      selectedCharacterId,
      projects,
      activeProjectId
    });
  }, [activeProjectId, characterPresets, idea, projects, selectedCharacterId, stylePreference, talkingScript, workspaceMode]);

  const characterColumns = useMemo<ColumnsType<CharacterProfile>>(
    () => [
      { title: 'ID', dataIndex: 'character_id', width: 88, fixed: 'left' },
      { title: '名称', dataIndex: 'name', width: 160 },
      { title: '角色', dataIndex: 'role', width: 170 },
      {
        title: '三视图工作流',
        width: 140,
        render: () => <Tag color="blue">展开三视图</Tag>
      },
      {
        title: '视觉锁定',
        render: (_, record) => (
          <Space size={[4, 4]} wrap className="lock-tags">
            <Tag>{record.appearance_lock.face}</Tag>
            <Tag>{record.appearance_lock.hair}</Tag>
            <Tag>{record.appearance_lock.clothing}</Tag>
            <Tag>{record.appearance_lock.body}</Tag>
          </Space>
        )
      }
    ],
    []
  );

  async function generate() {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch('/generate-hotpot-video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idea })
      });

      const payload = await response.json() as HotpotProject;
      if (!response.ok) throw new Error((payload as { error?: string }).error ?? '生成失败');
      setProjects((current) => [
        { mode: 'hotpot', project: payload, renderPackage: null },
        ...current.filter((item) => item.project.project_id !== payload.project_id)
      ]);
      setActiveProjectId(payload.project_id);
      api.success('短剧分镜已生成');
    } catch (caught) {
      const nextError = caught instanceof Error ? caught.message : '生成失败';
      setError(nextError);
    } finally {
      setLoading(false);
    }
  }

  async function generateTalkingHead() {
    if (!selectedCharacter) return;
    setLoading(true);
    setError(null);
    try {
      const response = await fetch('/generate-talking-head-storyboard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          script: talkingScript,
          characterName: selectedCharacter.name,
          characterDescription: selectedCharacter.character_description,
          stylePreference
        })
      });

      const payload = await response.json() as TalkingHeadProject;
      if (!response.ok) throw new Error((payload as { error?: string }).error ?? '口播分镜生成失败');
      setProjects((current) => [
        { mode: 'talking-head', project: payload },
        ...current.filter((item) => item.project.project_id !== payload.project_id)
      ]);
      setActiveProjectId(payload.project_id);
      api.success('口播分镜已生成');
    } catch (caught) {
      const nextError = caught instanceof Error ? caught.message : '口播分镜生成失败';
      setError(nextError);
    } finally {
      setLoading(false);
    }
  }

  async function generateTalkingHeadPromptSettings(target: 'style' | 'character') {
    setPromptSettingsLoading(target);
    setError(null);
    try {
      const response = await fetch('/generate-talking-head-prompt-settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          script: talkingScript,
          characterName: selectedCharacter?.name ?? '',
          characterDescription: selectedCharacter?.character_description ?? ''
        })
      });

      const payload = await readJsonResponse<TalkingHeadPromptSettings>(response, 'DeepSeek 生成接口没有返回内容，请确认 API 服务已重启');
      if (!response.ok) throw new Error(payload.error ?? 'DeepSeek 生成失败');
      if (target === 'style') {
        setStylePreference(payload.stylePreference);
        api.success('视频风格已生成');
      } else {
        updateSelectedCharacter('style_note', payload.characterStyleNote);
        api.success('角色风格备注已生成');
      }
    } catch (caught) {
      const nextError = caught instanceof Error ? caught.message : 'DeepSeek 生成失败';
      setError(nextError);
    } finally {
      setPromptSettingsLoading(null);
    }
  }

  async function generateRenderPackage() {
    if (!activeHotpotProject) return;
    setRenderLoading(true);
    setError(null);
    try {
      const response = await fetch(`/projects/${activeHotpotProject.project_id}/render-package`, {
        method: 'POST'
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error ?? '生成 HyperFrames 包失败');
      setProjects((current) =>
        current.map((item) =>
          item.mode === 'hotpot' && item.project.project_id === activeHotpotProject.project_id
            ? { ...item, renderPackage: payload }
            : item
        )
      );
      api.success('HyperFrames 包已生成');
    } catch (caught) {
      const nextError = caught instanceof Error ? caught.message : '生成 HyperFrames 包失败';
      setError(nextError);
    } finally {
      setRenderLoading(false);
    }
  }

  function downloadJson() {
    if (!activeRecord) return;
    const blob = new Blob([JSON.stringify(activeRecord.project, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${activeRecord.project.project_id}_storyboard.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  function deleteProject(projectId: string) {
    const nextActiveProjectId = projects.find((item) => item.project.project_id !== projectId)?.project.project_id ?? null;
    setProjects((current) => current.filter((item) => item.project.project_id !== projectId));
    if (activeProjectId === projectId) {
      setActiveProjectId(nextActiveProjectId);
    }
    api.success('项目已从项目库移除');
  }

  function resetWorkbench() {
    const nextState = cloneWorkbenchState(defaultWorkbenchState);
    skipNextPersistence.current = true;
    clearWorkbenchState();
    setWorkspaceMode(nextState.workspaceMode);
    setIdea(nextState.idea);
    setTalkingScript(nextState.talkingScript);
    setStylePreference(nextState.stylePreference);
    setCharacterPresets(nextState.characterPresets);
    setSelectedCharacterId(nextState.selectedCharacterId);
    setProjects(nextState.projects);
    setActiveProjectId(nextState.activeProjectId);
    setError(null);
    api.success('已开始新的工作台');
  }

  function updateSelectedCharacter(field: 'name' | 'character_description' | 'style_note', value: string) {
    setCharacterPresets((current) =>
      current.map((character) =>
        character.preset_id === selectedCharacterId ? { ...character, [field]: value } : character
      )
    );
  }

  function addCharacterPreset() {
    const nextId = `custom-character-${Date.now().toString(36)}`;
    const nextCharacter: TalkingHeadCharacterPreset = {
      preset_id: nextId,
      name: '新人物固定三视图',
      character_description: '',
      style_note: ''
    };

    setCharacterPresets((current) => [...current, nextCharacter]);
    setSelectedCharacterId(nextId);
  }

  function deleteSelectedCharacter() {
    setCharacterPresets((current) => {
      if (current.length <= 1) return current;
      const deleteIndex = current.findIndex((character) => character.preset_id === selectedCharacterId);
      const nextCharacters = current.filter((character) => character.preset_id !== selectedCharacterId);
      const nextSelected = nextCharacters[Math.max(0, Math.min(deleteIndex, nextCharacters.length - 1))];
      setSelectedCharacterId(nextSelected.preset_id);
      return nextCharacters;
    });
  }

  function applyCharacterLock(characterId: string, lockPrompt: string) {
    if (!activeHotpotProject) return;

    setProjects((current) =>
      current.map((item) => {
        if (item.mode !== 'hotpot' || item.project.project_id !== activeHotpotProject.project_id) return item;

        return {
          ...item,
          project: {
            ...item.project,
            character_system: item.project.character_system.map((character) => {
              if (character.character_id !== characterId) return character;
              return {
                ...character,
                appearance_lock: deriveAppearanceLockFromPrompt(lockPrompt, character.appearance_lock),
                three_view_lock_prompt: lockPrompt
              };
            })
          }
        };
      })
    );
    api.success('角色视觉锁定已更新');
  }

  return (
    <ConfigProvider
      theme={{
        token: {
          colorPrimary: '#1677ff',
          colorInfo: '#1677ff',
          colorSuccess: '#16a34a',
          colorWarning: '#d97706',
          colorError: '#dc2626',
          colorText: '#111827',
          colorTextSecondary: '#6b7280',
          colorBgLayout: '#f5f7fb',
          borderRadius: 8,
          fontFamily: 'Inter, "Plus Jakarta Sans", ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
        },
        components: {
          Button: { controlHeight: 38, borderRadius: 8 },
          Card: { borderRadiusLG: 8 },
          Input: { borderRadius: 8 },
          Table: { headerBg: '#f8fafc', headerColor: '#374151' }
        }
      }}
    >
      {contextHolder}
      <Layout className="app-shell">
        <Header className="topbar">
          <Space size={12} align="center">
            <span className="brand-mark" aria-hidden="true">
              <Flame size={20} />
            </span>
            <span>
              <Typography.Title level={4}>Hotpot AI Director</Typography.Title>
              <Typography.Text>AI video production workspace</Typography.Text>
            </span>
          </Space>
          <Space size={8} wrap>
            <Tag color="blue">Ant Workspace</Tag>
            <Tag color="orange">Short Drama + Talking Head</Tag>
          </Space>
        </Header>

        <Content className="workspace">
          <Row gutter={[16, 16]} align="top">
            <Col xs={24} lg={8} xl={7}>
              <Space direction="vertical" size={16} className="full-width sticky-panel">
                <Card className="tool-card mode-card">
                  <Segmented
                    block
                    value={workspaceMode}
                    onChange={(value) => setWorkspaceMode(value as WorkbenchMode)}
                    options={[
                      { label: '短剧模式', value: 'hotpot' },
                      { label: '口播模式', value: 'talking-head' }
                    ]}
                  />
                </Card>
                {workspaceMode === 'hotpot' ? (
                  <ProjectInputPanel
                    idea={idea}
                    loading={loading}
                    error={error}
                    onIdeaChange={setIdea}
                    onGenerate={generate}
                  />
                ) : (
                  <TalkingHeadInputPanel
                    script={talkingScript}
                    stylePreference={stylePreference}
                    loading={loading}
                    error={error}
                    characterPresets={characterPresets}
                    selectedCharacterId={selectedCharacterId}
                    selectedCharacter={selectedCharacter}
                    onScriptChange={setTalkingScript}
                    onStylePreferenceChange={setStylePreference}
                    onSelectCharacter={setSelectedCharacterId}
                    onUpdateCharacter={updateSelectedCharacter}
                    onAddCharacter={addCharacterPreset}
                    onDeleteCharacter={deleteSelectedCharacter}
                    promptSettingsLoading={promptSettingsLoading}
                    onGeneratePromptSettings={generateTalkingHeadPromptSettings}
                    onGenerate={generateTalkingHead}
                  />
                )}
                <ProjectLibraryPanel
                  projects={projects}
                  activeProjectId={activeRecord?.project.project_id ?? null}
                  onSelectProject={setActiveProjectId}
                  onDeleteProject={deleteProject}
                />
                <ProjectMetadataPanel
                  record={activeRecord}
                  renderPackage={activeRenderPackage}
                  renderLoading={renderLoading}
                  onDownload={downloadJson}
                  onGenerateRenderPackage={generateRenderPackage}
                  onResetWorkbench={resetWorkbench}
                />
              </Space>
            </Col>

            <Col xs={24} lg={16} xl={17}>
              {activeRecord?.mode === 'hotpot' ? (
                <ProjectResult
                  project={activeRecord.project}
                  characterColumns={characterColumns}
                  onApplyCharacterLock={applyCharacterLock}
                />
              ) : activeRecord?.mode === 'talking-head' ? (
                <TalkingHeadResult project={activeRecord.project} />
              ) : (
                <EmptyWorkbench />
              )}
            </Col>
          </Row>
        </Content>
      </Layout>
    </ConfigProvider>
  );
}

function ProjectInputPanel({
  idea,
  loading,
  error,
  onIdeaChange,
  onGenerate
}: {
  idea: string;
  loading: boolean;
  error: string | null;
  onIdeaChange: (value: string) => void;
  onGenerate: () => void;
}) {
  return (
    <Card
      className="tool-card input-card"
      title={
        <PanelTitle
          icon={<WandSparkles size={17} />}
          eyebrow="Step 1"
          title="Project Input"
          description="输入一个短剧创意，生成角色资产、镜头表和可生产 prompt。"
        />
      }
    >
      <Space direction="vertical" size={12} className="full-width">
        <TextArea
          value={idea}
          onChange={(event) => onIdeaChange(event.target.value)}
          rows={7}
          maxLength={240}
          showCount
          aria-label="短视频创意"
          placeholder="输入火锅食材主题短剧想法"
        />
        <Typography.Text type="secondary" className="helper-text">
          示例：火锅店里服务员发现一盘牛肉会自己移动
        </Typography.Text>
        <Button
          type="primary"
          icon={<WandSparkles size={16} />}
          loading={loading}
          onClick={onGenerate}
          block
          disabled={!idea.trim()}
        >
          Generate Storyboard
        </Button>
        {error && <Alert type="error" message={error} showIcon role="alert" />}
      </Space>
    </Card>
  );
}

function TalkingHeadInputPanel({
  script,
  stylePreference,
  loading,
  error,
  characterPresets,
  selectedCharacterId,
  selectedCharacter,
  promptSettingsLoading,
  onScriptChange,
  onStylePreferenceChange,
  onSelectCharacter,
  onUpdateCharacter,
  onAddCharacter,
  onDeleteCharacter,
  onGeneratePromptSettings,
  onGenerate
}: {
  script: string;
  stylePreference: string;
  loading: boolean;
  error: string | null;
  characterPresets: TalkingHeadCharacterPreset[];
  selectedCharacterId: string;
  selectedCharacter: TalkingHeadCharacterPreset | undefined;
  promptSettingsLoading: 'style' | 'character' | null;
  onScriptChange: (value: string) => void;
  onStylePreferenceChange: (value: string) => void;
  onSelectCharacter: (value: string) => void;
  onUpdateCharacter: (field: 'name' | 'character_description' | 'style_note', value: string) => void;
  onAddCharacter: () => void;
  onDeleteCharacter: () => void;
  onGeneratePromptSettings: (target: 'style' | 'character') => void;
  onGenerate: () => void;
}) {
  return (
    <Card
      className="tool-card input-card talking-head-card"
      title={
        <PanelTitle
          icon={<UserRound size={17} />}
          eyebrow="Talking Head"
          title="口播 AI 视频"
          description="选择固定三视图角色，输入口播文案，生成 30 秒分镜 prompt。"
        />
      }
    >
      <Space direction="vertical" size={14} className="full-width">
        <TextArea
          value={script}
          onChange={(event) => onScriptChange(event.target.value)}
          rows={6}
          maxLength={360}
          showCount
          aria-label="口播文案"
          placeholder="粘贴完整口播文案"
        />
        <Button
          icon={<WandSparkles size={16} />}
          loading={promptSettingsLoading === 'style'}
          onClick={() => onGeneratePromptSettings('style')}
          disabled={!script.trim() || promptSettingsLoading !== null}
          block
        >
          DeepSeek 生成视频风格
        </Button>
        <Input
          value={stylePreference}
          onChange={(event) => onStylePreferenceChange(event.target.value)}
          aria-label="视频生成工具偏好或风格"
          placeholder="写实电影感 / 3D 动画 / 赛博朋克 风格"
        />
        <Divider className="compact-divider" />
        <Space direction="vertical" size={10} className="full-width character-preset-editor">
          <Typography.Text strong>人物固定三视图栏目</Typography.Text>
          <div className="character-preset-controls">
            <Select
              className="character-preset-select"
              value={selectedCharacterId}
              onChange={onSelectCharacter}
              aria-label="选择人物固定三视图角色"
              options={characterPresets.map((character) => ({
                label: character.name,
                value: character.preset_id
              }))}
            />
            <Button icon={<Plus size={16} />} onClick={onAddCharacter} aria-label="新增人物固定三视图" />
            <Popconfirm
              title="删除当前人物？"
              description="只删除当前工作台里的这个人物三视图配置。"
              okText="删除"
              cancelText="取消"
              okButtonProps={{ danger: true }}
              onConfirm={onDeleteCharacter}
              disabled={characterPresets.length <= 1}
            >
              <Button
                danger
                icon={<Trash2 size={16} />}
                aria-label="删除当前人物固定三视图"
                disabled={characterPresets.length <= 1}
              />
            </Popconfirm>
          </div>
          {selectedCharacter && (
            <Space direction="vertical" size={8} className="full-width">
              <Input
                value={selectedCharacter.name}
                onChange={(event) => onUpdateCharacter('name', event.target.value)}
                aria-label="角色名称"
                placeholder="角色名称"
              />
              <TextArea
                value={selectedCharacter.character_description}
                onChange={(event) => onUpdateCharacter('character_description', event.target.value)}
                rows={5}
                aria-label="角色三视图特征描述"
                placeholder="写入人物固定三视图特征：年龄、脸型、发型、服装、配饰、体型、轮廓；这些特征会在每个视频 prompt 中重复锁定。"
              />
              <Button
                icon={<WandSparkles size={16} />}
                loading={promptSettingsLoading === 'character'}
                onClick={() => onGeneratePromptSettings('character')}
                disabled={!script.trim() || promptSettingsLoading !== null}
                block
              >
                DeepSeek 生成角色风格备注
              </Button>
              <Input
                value={selectedCharacter.style_note}
                onChange={(event) => onUpdateCharacter('style_note', event.target.value)}
                aria-label="角色风格备注"
                placeholder="角色风格备注"
              />
            </Space>
          )}
        </Space>
        <Button
          type="primary"
          icon={<WandSparkles size={16} />}
          loading={loading}
          onClick={onGenerate}
          block
          disabled={!script.trim() || !selectedCharacter?.character_description.trim()}
        >
          Generate Talking Head Storyboard
        </Button>
        {error && <Alert type="error" message={error} showIcon role="alert" />}
      </Space>
    </Card>
  );
}

function ProjectLibraryPanel({
  projects,
  activeProjectId,
  onSelectProject,
  onDeleteProject
}: {
  projects: ProjectRecord[];
  activeProjectId: string | null;
  onSelectProject: (projectId: string) => void;
  onDeleteProject: (projectId: string) => void;
}) {
  return (
    <Card
      className="tool-card project-library-card"
      title={
        <PanelTitle
          icon={<PackageOpen size={17} />}
          eyebrow="Project Library"
          title="Generated Projects"
          description={`点击项目栏切换右侧完整生产内容，刷新后保留 ${WORKBENCH_RETENTION_MINUTES} 分钟。`}
        />
      }
    >
      {projects.length > 0 ? (
        <div className="project-list" role="list" aria-label="已生成项目">
          {projects.map((record) => {
            const { project } = record;
            const isActive = project.project_id === activeProjectId;
            const shotCount = project.shot_list.length;
            const duration = project.total_duration;
            return (
              <div key={project.project_id} className={`project-list-item${isActive ? ' is-active' : ''}`} role="listitem">
                <button
                  type="button"
                  className="project-select-button"
                  onClick={() => onSelectProject(project.project_id)}
                  aria-pressed={isActive}
                >
                  <span className="project-list-main">
                    <Typography.Text strong>{project.title}</Typography.Text>
                    <Typography.Text type="secondary">{project.project_id}</Typography.Text>
                  </span>
                  <span className="project-list-meta">
                    <Tag color={record.mode === 'talking-head' ? 'green' : 'blue'}>
                      {record.mode === 'talking-head' ? 'talking head' : 'hotpot drama'}
                    </Tag>
                    <Tag>{shotCount} shots</Tag>
                    <Tag>{duration}s</Tag>
                    {record.mode === 'hotpot' && <Tag>{record.project.character_system.length} roles</Tag>}
                    {record.mode === 'hotpot' && record.renderPackage && <Tag color="green">render ready</Tag>}
                  </span>
                </button>
                <Popconfirm
                  title="从项目库移除？"
                  description="只移除当前列表项，不删除已保存的项目文件。"
                  okText="删除"
                  cancelText="取消"
                  okButtonProps={{ danger: true }}
                  onConfirm={() => onDeleteProject(project.project_id)}
                >
                  <Button
                    type="text"
                    danger
                    size="small"
                    icon={<Trash2 size={15} />}
                    aria-label={`删除项目 ${project.title}`}
                    className="project-delete-button"
                  />
                </Popconfirm>
              </div>
            );
          })}
        </div>
      ) : (
        <Alert
          type="info"
          showIcon
          message="还没有项目"
          description="生成第一个分镜后，它会出现在这里。"
        />
      )}
    </Card>
  );
}

function ProjectMetadataPanel({
  record,
  renderPackage,
  renderLoading,
  onDownload,
  onGenerateRenderPackage,
  onResetWorkbench
}: {
  record: ProjectRecord | null;
  renderPackage: HyperframesRenderPackage | null;
  renderLoading: boolean;
  onDownload: () => void;
  onGenerateRenderPackage: () => void;
  onResetWorkbench: () => void;
}) {
  const project = record?.project ?? null;
  return (
    <Card
      className="tool-card"
      title={
        <PanelTitle
          icon={<BadgeCheck size={17} />}
          title="Production Status"
          description={`导出结构化 JSON，内容自动保留 ${WORKBENCH_RETENTION_MINUTES} 分钟。`}
        />
      }
    >
      {project && record ? (
        <Space direction="vertical" size={14} className="full-width">
          <Descriptions size="small" column={1} className="metadata-list">
            <Descriptions.Item label="Project ID">{project.project_id}</Descriptions.Item>
            <Descriptions.Item label="Title">{project.title}</Descriptions.Item>
            <Descriptions.Item label="Mode">{record.mode === 'talking-head' ? 'talking head' : record.project.theme}</Descriptions.Item>
          </Descriptions>
          <Row gutter={[8, 8]}>
            <Col xs={8}>
              <Statistic title="Duration" value={project.total_duration} suffix="s" />
            </Col>
            <Col xs={8}>
              <Statistic title="Shots" value={project.shot_list.length} />
            </Col>
            <Col xs={8}>
              <Statistic title={record.mode === 'talking-head' ? 'Characters' : 'Roles'} value={record.mode === 'talking-head' ? 1 : record.project.character_system.length} />
            </Col>
          </Row>
          <Space direction="vertical" size={8} className="full-width">
            <Button icon={<Download size={16} />} onClick={onDownload} block>
              Export JSON
            </Button>
            {record.mode === 'hotpot' && (
              <Button icon={<PackageOpen size={16} />} loading={renderLoading} onClick={onGenerateRenderPackage} block>
                Generate HyperFrames Package
              </Button>
            )}
            <Popconfirm
              title="开始新的工作台？"
              description="会清空当前输入、项目列表和 30 分钟本地缓存。"
              okText="新开始"
              cancelText="取消"
              onConfirm={onResetWorkbench}
            >
              <Button icon={<RotateCcw size={16} />} block>
                新开始
              </Button>
            </Popconfirm>
          </Space>
          {renderPackage && <RenderPackageSummary renderPackage={renderPackage} />}
        </Space>
      ) : (
        <Space direction="vertical" size={12} className="full-width">
          <Alert
            type="info"
            showIcon
            message="等待生成项目"
            description={`生成后这里会显示项目状态；内容会在本机浏览器保留 ${WORKBENCH_RETENTION_MINUTES} 分钟。`}
          />
          <Popconfirm
            title="开始新的工作台？"
            description="会清空当前输入、项目列表和 30 分钟本地缓存。"
            okText="新开始"
            cancelText="取消"
            onConfirm={onResetWorkbench}
          >
            <Button icon={<RotateCcw size={16} />} block>
              新开始
            </Button>
          </Popconfirm>
        </Space>
      )}
    </Card>
  );
}

function RenderPackageSummary({ renderPackage }: { renderPackage: HyperframesRenderPackage }) {
  return (
    <Alert
      type="success"
      showIcon
      message="HyperFrames package ready"
      description={
        <Space direction="vertical" size={6} className="full-width render-summary">
          <Typography.Text>入口：{renderPackage.entry_file}</Typography.Text>
          <Typography.Text>目录：{renderPackage.package_dir}</Typography.Text>
          <Typography.Text copyable>{renderPackage.commands.preview}</Typography.Text>
        </Space>
      }
    />
  );
}

function PanelTitle({
  icon,
  eyebrow,
  title,
  description
}: {
  icon: React.ReactNode;
  eyebrow?: string;
  title: string;
  description: string;
}) {
  return (
    <Space size={10} align="start" className="panel-title">
      <span className="panel-title-icon" aria-hidden="true">{icon}</span>
      <span>
        {eyebrow && <Typography.Text className="eyebrow">{eyebrow}</Typography.Text>}
        <Typography.Title level={5}>{title}</Typography.Title>
        <Typography.Text type="secondary">{description}</Typography.Text>
      </span>
    </Space>
  );
}

function EmptyWorkbench() {
  return (
    <Card className="empty-panel">
      <Space direction="vertical" align="center" size={14}>
        <span className="empty-icon" aria-hidden="true">
          <Film size={36} />
        </span>
        <Typography.Title level={3}>Storyboard workspace ready</Typography.Title>
        <Typography.Text type="secondary">选择短剧模式或口播模式后，右侧会生成角色锁定、镜头时间线和 prompt。</Typography.Text>
      </Space>
    </Card>
  );
}

function ProjectResult({
  project,
  characterColumns,
  onApplyCharacterLock
}: {
  project: HotpotProject;
  characterColumns: ColumnsType<CharacterProfile>;
  onApplyCharacterLock: (characterId: string, lockPrompt: string) => void;
}) {
  return (
    <Space direction="vertical" size={16} className="full-width">
      <Card className="tool-card result-header">
        <Row gutter={[16, 12]} align="middle" justify="space-between">
          <Col xs={24} md={14}>
            <Space direction="vertical" size={4}>
              <Typography.Text className="eyebrow">Generated Project</Typography.Text>
              <Typography.Title level={3}>{project.title}</Typography.Title>
              <Typography.Text type="secondary">
                生成链路：角色视觉锁定 → 镜头语言 → 镜头时间线 → 渲染包
              </Typography.Text>
            </Space>
          </Col>
          <Col xs={24} md={10}>
            <div className="pipeline-strip" aria-label="生产步骤">
              <Tag color="blue">1 生成</Tag>
              <Tag color="purple">2 锁定</Tag>
              <Tag color="green">3 分镜</Tag>
              <Tag color="orange">4 渲染</Tag>
            </div>
          </Col>
        </Row>
      </Card>

      <Card
        title={<PanelTitle icon={<Sparkles size={17} />} eyebrow="Step 2" title="Cinematic System" description="统一镜头语言和风格锁定。" />}
        className="tool-card"
      >
        <Descriptions size="small" column={{ xs: 1, md: 3 }} className="cinematic-grid">
          <Descriptions.Item label="Camera">{project.cinematic_system.camera_style}</Descriptions.Item>
          <Descriptions.Item label="Shot">{project.cinematic_system.shot_type}</Descriptions.Item>
          <Descriptions.Item label="Lens">{project.cinematic_system.lens}</Descriptions.Item>
          <Descriptions.Item label="Lighting">{project.cinematic_system.lighting}</Descriptions.Item>
          <Descriptions.Item label="Color">{project.cinematic_system.color_grading}</Descriptions.Item>
          <Descriptions.Item label="Motion">{project.cinematic_system.motion_intensity}</Descriptions.Item>
        </Descriptions>
        <Divider />
        <Space size={[6, 6]} wrap>
          {project.cinematic_system.style_lock.map((item) => <Tag key={item} color="blue">{item}</Tag>)}
        </Space>
      </Card>

      <Card
        title={<PanelTitle icon={<UploadCloud size={17} />} eyebrow="Step 3" title="Character Vision System" description="展开角色行后上传三视图并应用视觉锁定。" />}
        className="tool-card"
      >
        <Table
          rowKey="character_id"
          size="small"
          columns={characterColumns}
          dataSource={project.character_system}
          pagination={false}
          scroll={{ x: 760 }}
          expandable={{
            expandedRowRender: (record) => (
              <CharacterThreeViewWorkflow character={record} onApplyCharacterLock={onApplyCharacterLock} />
            )
          }}
        />
      </Card>

      <Card
        title={<PanelTitle icon={<Film size={17} />} eyebrow="Step 4" title="Shot Timeline" description="按镜头推进查看画面、动作、运镜和最终 prompt。" />}
        className="tool-card"
      >
        <List
          itemLayout="vertical"
          dataSource={project.shot_list}
          renderItem={(shot) => <ShotItem shot={shot} />}
        />
      </Card>
    </Space>
  );
}

function TalkingHeadResult({ project }: { project: TalkingHeadProject }) {
  return (
    <Space direction="vertical" size={16} className="full-width">
      <Card className="tool-card result-header">
        <Row gutter={[16, 12]} align="middle" justify="space-between">
          <Col xs={24} md={15}>
            <Space direction="vertical" size={4}>
              <Typography.Text className="eyebrow">Talking Head Storyboard</Typography.Text>
              <Typography.Title level={3}>{project.title}</Typography.Title>
              <Typography.Text type="secondary">
                生成链路：口播文案 → 固定三视图角色 → 30 秒分镜 → 英文视频 prompt
              </Typography.Text>
            </Space>
          </Col>
          <Col xs={24} md={9}>
            <div className="pipeline-strip" aria-label="口播生产步骤">
              <Tag color="blue">1 文案</Tag>
              <Tag color="purple">2 角色</Tag>
              <Tag color="green">3 分镜</Tag>
            </div>
          </Col>
        </Row>
      </Card>

      <Card
        title={<PanelTitle icon={<UserRound size={17} />} eyebrow="Character" title="Fixed Turnaround Lock" description="本次口播使用的固定人物三视图特征。" />}
        className="tool-card"
      >
        <Descriptions size="small" column={1} className="metadata-list">
          <Descriptions.Item label="Name">{project.character.name}</Descriptions.Item>
          <Descriptions.Item label="Style">{project.style_preference}</Descriptions.Item>
          <Descriptions.Item label="Turnaround">{project.character.character_description}</Descriptions.Item>
        </Descriptions>
      </Card>

      <Card
        title={<PanelTitle icon={<Film size={17} />} eyebrow="30s" title="口播分镜脚本" description="每段包含本段口播和复制即用的英文画面视觉提示词。" />}
        className="tool-card"
      >
        <List
          itemLayout="vertical"
          dataSource={project.shot_list}
          renderItem={(shot) => <TalkingHeadShotItem shot={shot} />}
        />
      </Card>
    </Space>
  );
}

function CharacterThreeViewWorkflow({
  character,
  onApplyCharacterLock
}: {
  character: CharacterProfile;
  onApplyCharacterLock: (characterId: string, lockPrompt: string) => void;
}) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [uploadedName, setUploadedName] = useState<string | null>(null);
  const [lockPrompt, setLockPrompt] = useState(character.three_view_lock_prompt);

  return (
    <Space direction="vertical" size={12} className="full-width character-workflow">
      <Tabs
        size="small"
        items={[
          {
            key: 'three-view',
            label: '三视图生成提示词',
            children: <PromptText text={character.three_view_generation_prompt} />
          },
          { key: 'front', label: '正面', children: <PromptText text={character.three_view_prompt.front} /> },
          { key: 'side', label: '侧面', children: <PromptText text={character.three_view_prompt.side} /> },
          { key: 'back', label: '背面', children: <PromptText text={character.three_view_prompt.back} /> }
        ]}
      />

      <Row gutter={[16, 12]}>
        <Col xs={24} md={8}>
          <Space direction="vertical" size={8} className="full-width">
            <Upload
              accept="image/*"
              maxCount={1}
              showUploadList={false}
              beforeUpload={(file) => {
                if (previewUrl) URL.revokeObjectURL(previewUrl);
                setPreviewUrl(URL.createObjectURL(file));
                setUploadedName(file.name);
                return false;
              }}
            >
              <Button icon={<UploadCloud size={16} />} block>
                上传三视图图片
              </Button>
            </Upload>
            {uploadedName && <Typography.Text type="secondary">{uploadedName}</Typography.Text>}
            {previewUrl && (
              <div className="three-view-preview">
                <Image src={previewUrl} alt={`${character.name} three view reference`} />
              </div>
            )}
          </Space>
        </Col>
        <Col xs={24} md={16}>
          <Space direction="vertical" size={8} className="full-width">
            <Typography.Text strong>三视图总结提示词</Typography.Text>
            <TextArea
              value={lockPrompt}
              onChange={(event) => setLockPrompt(event.target.value)}
              rows={8}
              aria-label={`${character.name} 三视图总结提示词`}
              placeholder="粘贴或编辑你根据三视图总结出的角色视觉锁定提示词"
            />
            <Button
              icon={<ClipboardCheck size={16} />}
              onClick={() => onApplyCharacterLock(character.character_id, lockPrompt)}
            >
              应用为角色视觉锁定
            </Button>
          </Space>
        </Col>
      </Row>
    </Space>
  );
}

function ShotItem({ shot }: { shot: StoryboardShot }) {
  return (
    <List.Item className="shot-item">
      <div className="shot-timeline-marker" aria-hidden="true" />
      <Row gutter={[16, 12]} className="full-width">
        <Col xs={24} md={6}>
          <Space direction="vertical" size={8}>
            <Space size={[6, 6]} wrap>
              <Tag color="blue">Shot {shot.shot_id}</Tag>
              <Tag>{shot.duration}s</Tag>
              <Tag color="purple">{shot.emotion}</Tag>
            </Space>
            <Typography.Text strong>{shot.scene}</Typography.Text>
            <Typography.Text>{shot.action}</Typography.Text>
          </Space>
        </Col>
        <Col xs={24} md={5}>
          <Space direction="vertical" size={4} className="camera-stack">
            <Typography.Text type="secondary">Camera</Typography.Text>
            <Tag>{shot.camera.shot_type}</Tag>
            <Tag>{shot.camera.movement}</Tag>
            <Tag>{shot.camera.lens}</Tag>
          </Space>
        </Col>
        <Col xs={24} md={13}>
          <PromptText text={shot.prompt} />
        </Col>
      </Row>
    </List.Item>
  );
}

function TalkingHeadShotItem({ shot }: { shot: TalkingHeadStoryboardShot }) {
  return (
    <List.Item className="shot-item talking-head-shot-item">
      <div className="shot-timeline-marker" aria-hidden="true" />
      <Row gutter={[16, 12]} className="full-width">
        <Col xs={24} md={7}>
          <Space direction="vertical" size={8}>
            <Space size={[6, 6]} wrap>
              <Tag color="green">分镜 {shot.shot_id}</Tag>
              <Tag>{shot.duration}s</Tag>
            </Space>
            <Typography.Text strong>本段口播</Typography.Text>
            <Typography.Text>{shot.narration}</Typography.Text>
          </Space>
        </Col>
        <Col xs={24} md={17}>
          <Typography.Text type="secondary">画面视觉提示词 (复制即用)</Typography.Text>
          <PromptText text={shot.visual_prompt} />
        </Col>
      </Row>
    </List.Item>
  );
}

function PromptText({ text }: { text: string }) {
  return <Typography.Paragraph className="prompt-text" copyable>{text}</Typography.Paragraph>;
}

function deriveAppearanceLockFromPrompt(
  prompt: string,
  fallback: CharacterProfile['appearance_lock']
): CharacterProfile['appearance_lock'] {
  const lines = prompt.split(/\n+/).map((line) => line.trim()).filter(Boolean);

  return {
    face: pickLockValue(lines, ['FACE_LOCK', 'FACE'], fallback.face),
    hair: pickLockValue(lines, ['HAIR_OR_HEAD_LOCK', 'HAIR_LOCK', 'HEAD_LOCK', 'HAIR'], fallback.hair),
    clothing: pickLockValue(lines, ['CLOTHING_LOCK', 'OUTFIT_LOCK', 'CLOTHING'], fallback.clothing),
    body: pickLockValue(lines, ['BODY_SHAPE_LOCK', 'BODY_LOCK', 'SILHOUETTE_LOCK', 'BODY'], fallback.body)
  };
}

function pickLockValue(lines: string[], labels: string[], fallback: string): string {
  for (const line of lines) {
    for (const label of labels) {
      const pattern = new RegExp(`^${label}\s*[:：]\s*(.+)$`, 'i');
      const match = line.match(pattern);
      if (match?.[1]) return match[1].trim();
    }
  }
  return fallback;
}
