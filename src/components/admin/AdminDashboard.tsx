'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import toast, { Toaster } from 'react-hot-toast'
import {
  User,
  FolderGit2,
  Briefcase,
  Cpu,
  Mail,
  Settings2,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Github,
  Upload,
  Download,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  Star,
  ArrowLeft,
  LogOut,
  FileJson,
  BookOpen,
  RotateCcw,
} from 'lucide-react'
import {
  portfolioContent,
  type PortfolioContent,
  type Project,
  type Experience,
  type Skill,
  type SkillCategory,
  type ProjectCategory,
} from '@/lib/portfolio-content'
import {
  DEFAULT_GITHUB_CONFIG,
  clearGitHubConfig,
  commitPortfolioToGitHub,
  fetchPortfolioFromGitHub,
  loadSavedGitHubConfig,
  saveGitHubConfig,
  verifyGitHubConnection,
  type GitHubConfig,
} from '@/lib/github-cms'
import {
  AssetInput,
  CollapsibleItem,
  DateRangePicker,
  Field,
  MonthYearPicker,
  SectionCard,
  TagEditor,
  inputClass,
  labelClass,
  textareaClass,
} from './AdminFields'

type TabKey = 'hero' | 'projects' | 'experience' | 'skills' | 'contact' | 'settings'

const SKILL_CATEGORIES: SkillCategory[] = [
  'ai',
  'design',
  'frontend',
  'backend',
  'database',
  'devops',
  'other',
]

function cloneContent(data: PortfolioContent): PortfolioContent {
  return JSON.parse(JSON.stringify(data)) as PortfolioContent
}

function moveItem<T>(list: T[], index: number, direction: -1 | 1): T[] {
  const target = index + direction
  if (target < 0 || target >= list.length) return list
  const next = [...list]
  const [item] = next.splice(index, 1)
  next.splice(target, 0, item)
  return next
}

function emptyProject(): Project {
  return {
    title: '',
    image: '',
    description: '',
    date: '',
    problem: '',
    approach: '',
    infra: '',
    challenge: '',
    outcome: '',
    github: '',
    live: '',
    tags: [],
    category: 'fullstack',
    featured: false,
  }
}

function emptyExperience(nextId: number): Experience {
  return {
    id: nextId,
    role: '',
    company: '',
    location: '',
    date: '',
    logo: '',
    description: '',
    achievements: [''],
    tags: [],
  }
}

function emptySkill(): Skill {
  return {
    skill_name: '',
    Image: '',
    width: 80,
    height: 80,
    category: 'ai',
  }
}

export default function AdminDashboard() {
  const [activeTab, setActiveTab] = useState<TabKey>('hero')
  const [draft, setDraft] = useState<PortfolioContent>(() => cloneContent(portfolioContent))
  const [baseline, setBaseline] = useState<string>(() => JSON.stringify(portfolioContent))
  const [remoteSha, setRemoteSha] = useState<string | null>(null)

  const [githubConfig, setGithubConfig] = useState<GitHubConfig | null>(null)
  const [ownerInput, setOwnerInput] = useState(DEFAULT_GITHUB_CONFIG.owner)
  const [repoInput, setRepoInput] = useState(DEFAULT_GITHUB_CONFIG.repo)
  const [branchInput, setBranchInput] = useState(DEFAULT_GITHUB_CONFIG.branch)
  const [pathInput, setPathInput] = useState(DEFAULT_GITHUB_CONFIG.path)
  const [tokenInput, setTokenInput] = useState('')
  const [showToken, setShowToken] = useState(false)
  const [rememberToken, setRememberToken] = useState(true)
  const [showAdvancedRepo, setShowAdvancedRepo] = useState(false)
  const [showSetupGuide, setShowSetupGuide] = useState(false)

  const [isConnecting, setIsConnecting] = useState(false)
  const [isPulling, setIsPulling] = useState(false)
  const [isPublishing, setIsPublishing] = useState(false)
  const [commitMessage, setCommitMessage] = useState('chore(content): update portfolio via /admin')
  const [lastCommitUrl, setLastCommitUrl] = useState<string | null>(null)
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null)

  const [openProjectIndex, setOpenProjectIndex] = useState<number | null>(0)
  const [openExpIndex, setOpenExpIndex] = useState<number | null>(0)
  const [skillFilter, setSkillFilter] = useState<'all' | SkillCategory>('all')
  const [showRawJson, setShowRawJson] = useState(false)
  const [rawJsonText, setRawJsonText] = useState('')
  const [rawJsonError, setRawJsonError] = useState<string | null>(null)

  const importInputRef = useRef<HTMLInputElement | null>(null)

  const isDirty = useMemo(() => JSON.stringify(draft) !== baseline, [draft, baseline])

  // Restore saved GitHub config on mount and fetch latest content silently
  useEffect(() => {
    const saved = loadSavedGitHubConfig()
    if (!saved) return
    const { config, remembered } = saved
    setGithubConfig(config)
    setOwnerInput(config.owner)
    setRepoInput(config.repo)
    setBranchInput(config.branch)
    setPathInput(config.path)
    setTokenInput(config.token)
    setRememberToken(remembered)

    // Silently fetch latest SHA & content from GitHub
    fetchPortfolioFromGitHub(config)
      .then((result) => {
        if (!result) return
        setDraft(cloneContent(result.content))
        setBaseline(JSON.stringify(result.content))
        setRemoteSha(result.sha)
        setLastSyncedAt(new Date().toLocaleTimeString())
      })
      .catch(() => {
        // Keep bundled local JSON if offline or token expired
      })
  }, [])

  // Warn before leaving with unsaved changes
  useEffect(() => {
    if (!isDirty) return
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', handler)
    return () => window.removeEventListener('beforeunload', handler)
  }, [isDirty])

  useEffect(() => {
    if (showRawJson) {
      setRawJsonText(JSON.stringify(draft, null, 2))
      setRawJsonError(null)
    }
  }, [showRawJson, draft])

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!tokenInput.trim()) {
      toast.error('Please enter your GitHub Personal Access Token.')
      return
    }
    const config: GitHubConfig = {
      owner: ownerInput.trim() || DEFAULT_GITHUB_CONFIG.owner,
      repo: repoInput.trim() || DEFAULT_GITHUB_CONFIG.repo,
      branch: branchInput.trim() || DEFAULT_GITHUB_CONFIG.branch,
      path: pathInput.trim() || DEFAULT_GITHUB_CONFIG.path,
      token: tokenInput.trim(),
    }

    setIsConnecting(true)
    try {
      const repoInfo = await verifyGitHubConnection(config)
      if (!repoInfo.canPush) {
        toast.error('Connected, but this token does not have write (push) access.')
      }
      const remote = await fetchPortfolioFromGitHub(config)
      setGithubConfig(config)
      saveGitHubConfig(config, rememberToken)
      if (remote) {
        setDraft(cloneContent(remote.content))
        setBaseline(JSON.stringify(remote.content))
        setRemoteSha(remote.sha)
        setLastSyncedAt(new Date().toLocaleTimeString())
        toast.success(`Connected to ${repoInfo.fullName} (${config.branch})`)
      } else {
        setRemoteSha(null)
        toast.success(
          `Connected to ${repoInfo.fullName}! ${config.path} is not on GitHub yet — click Publish to create it.`
        )
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to connect to GitHub')
    } finally {
      setIsConnecting(false)
    }
  }

  const handleDisconnect = () => {
    clearGitHubConfig()
    setGithubConfig(null)
    setRemoteSha(null)
    setTokenInput('')
    setLastCommitUrl(null)
    toast.success('Disconnected GitHub token from this browser.')
  }

  const handlePullLatest = async () => {
    if (!githubConfig) {
      setActiveTab('settings')
      toast('Connect GitHub first to pull latest content.')
      return
    }
    if (isDirty && !window.confirm('Discard your unsaved changes and load the latest file from GitHub?')) {
      return
    }
    setIsPulling(true)
    try {
      const remote = await fetchPortfolioFromGitHub(githubConfig)
      if (!remote) {
        toast(`${githubConfig.path} not found on GitHub yet — click Publish to create it.`)
        return
      }
      setDraft(cloneContent(remote.content))
      setBaseline(JSON.stringify(remote.content))
      setRemoteSha(remote.sha)
      setLastSyncedAt(new Date().toLocaleTimeString())
      toast.success('Synced latest content from GitHub.')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to pull latest')
    } finally {
      setIsPulling(false)
    }
  }

  const handlePublish = async () => {
    if (!githubConfig) {
      setActiveTab('settings')
      toast('Connect your GitHub token in Settings to publish changes.')
      return
    }
    setIsPublishing(true)
    try {
      const result = await commitPortfolioToGitHub(
        githubConfig,
        draft,
        commitMessage,
        remoteSha
      )
      setRemoteSha(result.sha || null)
      setBaseline(JSON.stringify(draft))
      setLastCommitUrl(result.commitUrl ?? null)
      setLastSyncedAt(new Date().toLocaleTimeString())
      toast.success('Published to GitHub! Auto-deploy will update your site in ~30–60s.')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to publish')
    } finally {
      setIsPublishing(false)
    }
  }

  const handleExportJson = () => {
    const blob = new Blob([`${JSON.stringify(draft, null, 2)}\n`], {
      type: 'application/json',
    })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'portfolio.json'
    a.click()
    URL.revokeObjectURL(url)
    toast.success('Downloaded portfolio.json')
  }

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      const text = await file.text()
      const parsed = JSON.parse(text) as PortfolioContent
      if (!parsed.hero || !Array.isArray(parsed.projects) || !Array.isArray(parsed.experience)) {
        throw new Error('JSON is missing required portfolio sections (hero, projects, experience).')
      }
      setDraft(cloneContent(parsed))
      toast.success('Imported portfolio JSON. Review and publish when ready.')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Invalid JSON file')
    }
  }

  const handleReset = () => {
    if (!isDirty) return
    if (!window.confirm('Revert all unsaved edits?')) return
    setDraft(JSON.parse(baseline) as PortfolioContent)
    toast.success('Reverted unsaved changes.')
  }

  const handleApplyRawJson = () => {
    try {
      const parsed = JSON.parse(rawJsonText) as PortfolioContent
      if (!parsed.hero || !Array.isArray(parsed.projects) || !Array.isArray(parsed.experience)) {
        setRawJsonError('JSON must contain hero, projects, and experience fields.')
        return
      }
      setDraft(cloneContent(parsed))
      setRawJsonError(null)
      toast.success('Applied raw JSON changes.')
    } catch (err) {
      setRawJsonError(err instanceof Error ? err.message : 'Invalid JSON syntax')
    }
  }

  const tabs: { key: TabKey; label: string; icon: React.ReactNode; count?: number }[] = [
    { key: 'hero', label: 'Hero', icon: <User className="w-3.5 h-3.5" /> },
    {
      key: 'projects',
      label: 'Projects',
      icon: <FolderGit2 className="w-3.5 h-3.5" />,
      count: draft.projects.length,
    },
    {
      key: 'experience',
      label: 'Experience',
      icon: <Briefcase className="w-3.5 h-3.5" />,
      count: draft.experience.length,
    },
    {
      key: 'skills',
      label: 'Skills',
      icon: <Cpu className="w-3.5 h-3.5" />,
      count: draft.skills.length,
    },
    { key: 'contact', label: 'Contact', icon: <Mail className="w-3.5 h-3.5" /> },
    { key: 'settings', label: 'GitHub', icon: <Settings2 className="w-3.5 h-3.5" /> },
  ]

  const filteredSkills = draft.skills
    .map((skill, index) => ({ skill, index }))
    .filter(({ skill }) => skillFilter === 'all' || skill.category === skillFilter)

  const techStackPreviewUrl =
    draft.techStack.length > 0
      ? `https://skillicons.dev/icons?i=${draft.techStack.join(',')}&perline=12`
      : ''

  return (
    <main className="w-full pt-14 min-h-screen bg-background pb-28 min-[880px]:pb-14">
      <Toaster position="bottom-right" />

      <div className="max-w-[1120px] mx-auto px-3 sm:px-6 pt-5 sm:pt-8">
        {/* Top Admin Header */}
        <div className="border border-border rounded-lg bg-card/50 p-4 sm:p-5 mb-4 sm:mb-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="min-w-0">
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-widest text-muted-foreground hover:text-foreground transition-colors mb-2"
              >
                <ArrowLeft className="w-3 h-3" />
                <span>Back to Portfolio</span>
              </Link>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                  Portfolio Admin
                </h1>
                {githubConfig ? (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-mono uppercase tracking-wider bg-emerald-500/10 text-emerald-500 border border-emerald-500/25">
                    <CheckCircle2 className="w-3 h-3" />
                    Connected
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => setActiveTab('settings')}
                    className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-mono uppercase tracking-wider bg-amber-500/10 text-amber-500 border border-amber-500/25 hover:bg-amber-500/20 transition-colors cursor-pointer"
                  >
                    <AlertCircle className="w-3 h-3" />
                    Connect GitHub
                  </button>
                )}
                {isDirty && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-mono uppercase tracking-wider bg-brand-blue/10 text-brand-blue border border-brand-blue/25">
                    <span className="w-1.5 h-1.5 rounded-full bg-brand-blue animate-pulse" />
                    Unsaved
                  </span>
                )}
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                Edit sections below and publish straight to GitHub — zero backend required.
                {lastSyncedAt && (
                  <span className="ml-2 font-mono text-[10px] text-muted-foreground/70">
                    Synced {lastSyncedAt}
                  </span>
                )}
              </p>
            </div>

            {/* Desktop Action Buttons */}
            <div className="hidden sm:flex items-center gap-2 shrink-0">
              {isDirty && (
                <button
                  type="button"
                  onClick={handleReset}
                  className="min-h-[40px] px-3 rounded-md border border-border text-xs font-mono uppercase tracking-wider text-muted-foreground hover:text-foreground hover:bg-muted/40 flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
              )}
              <button
                type="button"
                onClick={handlePullLatest}
                disabled={isPulling || !githubConfig}
                className="min-h-[40px] px-3 rounded-md border border-border text-xs font-mono uppercase tracking-wider text-foreground hover:bg-muted/40 disabled:opacity-40 flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isPulling ? 'animate-spin' : ''}`} />
                <span>Pull</span>
              </button>
              <button
                type="button"
                onClick={handlePublish}
                disabled={isPublishing}
                className="min-h-[40px] px-4 rounded-md bg-foreground text-background hover:bg-foreground/90 disabled:opacity-50 text-xs font-mono font-semibold uppercase tracking-wider flex items-center gap-2 transition-colors cursor-pointer"
              >
                {isPublishing ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Github className="w-3.5 h-3.5" />
                )}
                <span>{isPublishing ? 'Publishing…' : 'Publish'}</span>
              </button>
            </div>
          </div>

          {lastCommitUrl && (
            <div className="mt-4 p-3 rounded-md border border-emerald-500/25 bg-emerald-500/5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-emerald-500 font-medium">
                Published! Your host will auto-rebuild and deploy in ~30–60s.
              </span>
              <a
                href={lastCommitUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-mono text-[11px] uppercase tracking-wider text-emerald-500 underline underline-offset-4"
              >
                <span>View Commit</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          )}
        </div>

        {/* Mobile Horizontal Tabs */}
        <div className="min-[880px]:hidden mb-4 -mx-3 px-3 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <div className="flex items-center gap-1.5 w-max pb-1">
            {tabs.map((tab) => {
              const active = activeTab === tab.key
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={`min-h-[38px] px-3.5 rounded-full font-mono text-[11px] font-semibold uppercase tracking-wider flex items-center gap-1.5 border transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-foreground text-background border-foreground'
                      : 'bg-card text-muted-foreground border-border hover:text-foreground'
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                  {typeof tab.count === 'number' && (
                    <span
                      className={`text-[10px] ${
                        active ? 'text-background/70' : 'text-muted-foreground/60'
                      }`}
                    >
                      {tab.count}
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        </div>

        {/* Main Grid: Desktop Sidebar + Editor Panel */}
        <div className="grid grid-cols-1 min-[880px]:grid-cols-[230px_1fr] gap-6 items-start">
          {/* Desktop Sidebar */}
          <aside className="hidden min-[880px]:flex flex-col gap-3 sticky top-20">
            <nav className="border border-border rounded-lg bg-card/40 p-2 space-y-1">
              {tabs.map((tab) => {
                const active = activeTab === tab.key
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setActiveTab(tab.key)}
                    className={`w-full px-3 py-2.5 rounded-md font-mono text-[11px] font-semibold uppercase tracking-wider flex items-center justify-between transition-colors cursor-pointer ${
                      active
                        ? 'bg-foreground text-background'
                        : 'text-muted-foreground hover:text-foreground hover:bg-muted/40'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      {tab.icon}
                      <span>{tab.label}</span>
                    </span>
                    {typeof tab.count === 'number' && (
                      <span
                        className={`text-[10px] ${
                          active ? 'text-background/70' : 'text-muted-foreground/60'
                        }`}
                      >
                        {tab.count}
                      </span>
                    )}
                  </button>
                )
              })}
            </nav>

            {/* Quick Commit Box */}
            <div className="border border-border rounded-lg bg-card/40 p-3 space-y-2.5">
              <label className={labelClass}>Commit Message</label>
              <input
                type="text"
                value={commitMessage}
                onChange={(e) => setCommitMessage(e.target.value)}
                placeholder="Update portfolio content"
                className={`${inputClass} min-h-[36px] text-xs`}
              />
              <button
                type="button"
                onClick={handlePublish}
                disabled={isPublishing}
                className="w-full min-h-[38px] rounded-md bg-brand-blue text-white hover:opacity-90 disabled:opacity-50 text-[11px] font-mono font-semibold uppercase tracking-wider flex items-center justify-center gap-1.5 transition-opacity cursor-pointer"
              >
                {isPublishing ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Github className="w-3.5 h-3.5" />
                )}
                <span>{isPublishing ? 'Publishing…' : 'Publish to Git'}</span>
              </button>
              <p className="text-[10px] text-muted-foreground leading-snug">
                Target:{' '}
                <span className="font-mono text-foreground/80">
                  {githubConfig
                    ? `${githubConfig.owner}/${githubConfig.repo}@${githubConfig.branch}`
                    : `${DEFAULT_GITHUB_CONFIG.owner}/${DEFAULT_GITHUB_CONFIG.repo}@${DEFAULT_GITHUB_CONFIG.branch}`}
                </span>
              </p>
            </div>
          </aside>

          {/* Active Section Editor */}
          <div className="min-w-0 space-y-5">
            {!githubConfig && activeTab !== 'settings' && (
              <div className="border border-amber-500/30 bg-amber-500/5 rounded-lg p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-xs text-foreground/85 leading-relaxed">
                  <strong>Preview Mode:</strong> You can edit everything now and export{' '}
                  <code className="font-mono text-[11px] px-1 py-0.5 rounded bg-muted">
                    portfolio.json
                  </code>
                  , or connect a GitHub token to publish directly from this page.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('settings')}
                  className="shrink-0 min-h-[36px] px-3 rounded-md border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 font-mono text-[10px] font-semibold uppercase tracking-wider text-amber-500 transition-colors cursor-pointer"
                >
                  Connect GitHub →
                </button>
              </div>
            )}

            {/* ─── HERO & RESUME ─── */}
            {activeTab === 'hero' && (
              <>
                <SectionCard
                  title="Hero & Profile"
                  subtitle="Main headline, intro bio, avatar, and button labels displayed at the top of your site."
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Field label="Full Name">
                      <input
                        type="text"
                        value={draft.hero.name}
                        onChange={(e) =>
                          setDraft({ ...draft, hero: { ...draft.hero, name: e.target.value } })
                        }
                        className={inputClass}
                      />
                    </Field>
                    <Field label="Role / Title">
                      <input
                        type="text"
                        value={draft.hero.title}
                        onChange={(e) =>
                          setDraft({ ...draft, hero: { ...draft.hero, title: e.target.value } })
                        }
                        className={inputClass}
                      />
                    </Field>
                  </div>

                  <Field label="Bio Description">
                    <textarea
                      rows={3}
                      value={draft.hero.description}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          hero: { ...draft.hero, description: e.target.value },
                        })
                      }
                      className={textareaClass}
                    />
                  </Field>

                  <AssetInput
                    label="Profile Avatar"
                    value={draft.hero.avatar}
                    onChange={(next) =>
                      setDraft({ ...draft, hero: { ...draft.hero, avatar: next } })
                    }
                    githubConfig={githubConfig}
                    placeholder="/kishan.jpg or https://..."
                    hint="Uploads to public/"
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Field label="Primary CTA Label">
                      <input
                        type="text"
                        value={draft.hero.ctaTouch}
                        onChange={(e) =>
                          setDraft({ ...draft, hero: { ...draft.hero, ctaTouch: e.target.value } })
                        }
                        className={inputClass}
                      />
                    </Field>
                    <Field label="Resume CTA Label">
                      <input
                        type="text"
                        value={draft.hero.ctaResume}
                        onChange={(e) =>
                          setDraft({ ...draft, hero: { ...draft.hero, ctaResume: e.target.value } })
                        }
                        className={inputClass}
                      />
                    </Field>
                    <Field label="Power Switch (ON)">
                      <input
                        type="text"
                        value={draft.hero.powerOn}
                        onChange={(e) =>
                          setDraft({ ...draft, hero: { ...draft.hero, powerOn: e.target.value } })
                        }
                        className={inputClass}
                      />
                    </Field>
                    <Field label="Power Switch (OFF)">
                      <input
                        type="text"
                        value={draft.hero.powerOff}
                        onChange={(e) =>
                          setDraft({ ...draft, hero: { ...draft.hero, powerOff: e.target.value } })
                        }
                        className={inputClass}
                      />
                    </Field>
                  </div>
                </SectionCard>

                <SectionCard
                  title="Resume PDF"
                  subtitle="Replace your resume PDF or point to an external URL."
                >
                  <AssetInput
                    label="Resume File Path / URL"
                    value={draft.hero.resumeUrl}
                    onChange={(next) =>
                      setDraft({ ...draft, hero: { ...draft.hero, resumeUrl: next } })
                    }
                    githubConfig={githubConfig}
                    accept="application/pdf"
                    isImage={false}
                    placeholder="/resume.pdf"
                    fixedFilename="resume.pdf"
                    hint="Uploads replace public/resume.pdf"
                  />
                  <Field label="Download Filename">
                    <input
                      type="text"
                      value={draft.hero.resumeFilename}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          hero: { ...draft.hero, resumeFilename: e.target.value },
                        })
                      }
                      placeholder="Kishan_Vishwakarma_Resume.pdf"
                      className={inputClass}
                    />
                  </Field>
                </SectionCard>
              </>
            )}

            {/* ─── PROJECTS ─── */}
            {activeTab === 'projects' && (
              <SectionCard
                title={`Projects (${draft.projects.length})`}
                subtitle="Starred projects appear in Featured Projects on the homepage. All projects appear on /projects."
                action={
                  <button
                    type="button"
                    onClick={() => {
                      const next = [emptyProject(), ...draft.projects]
                      setDraft({ ...draft, projects: next })
                      setOpenProjectIndex(0)
                    }}
                    className="min-h-[36px] px-3 rounded-md bg-foreground text-background hover:bg-foreground/90 font-mono text-[10px] font-semibold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Project</span>
                  </button>
                }
              >
                <div className="space-y-3">
                  {draft.projects.map((project, idx) => {
                    const updateProject = (patch: Partial<Project>) => {
                      const next = draft.projects.map((p, i) =>
                        i === idx ? { ...p, ...patch } : p
                      )
                      setDraft({ ...draft, projects: next })
                    }
                    return (
                      <CollapsibleItem
                        key={idx}
                        title={project.title || 'Untitled Project'}
                        meta={`${project.date || 'No date'} · ${project.category === 'frontend' ? 'Frontend' : 'Full Stack'}`}
                        isOpen={openProjectIndex === idx}
                        onToggle={() =>
                          setOpenProjectIndex(openProjectIndex === idx ? null : idx)
                        }
                        badges={
                          project.featured ? (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-brand-blue/10 border border-brand-blue/25 font-mono text-[9px] uppercase text-brand-blue">
                              <Star className="w-2.5 h-2.5 fill-current" />
                              Featured
                            </span>
                          ) : null
                        }
                        controls={
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                const next = moveItem(draft.projects, idx, -1)
                                setDraft({ ...draft, projects: next })
                                if (openProjectIndex === idx && idx > 0) setOpenProjectIndex(idx - 1)
                              }}
                              disabled={idx === 0}
                              aria-label="Move up"
                              className="p-2 rounded hover:bg-muted disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const next = moveItem(draft.projects, idx, 1)
                                setDraft({ ...draft, projects: next })
                                if (openProjectIndex === idx && idx < draft.projects.length - 1)
                                  setOpenProjectIndex(idx + 1)
                              }}
                              disabled={idx === draft.projects.length - 1}
                              aria-label="Move down"
                              className="p-2 rounded hover:bg-muted disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (!window.confirm(`Delete "${project.title}"?`)) return
                                setDraft({
                                  ...draft,
                                  projects: draft.projects.filter((_, i) => i !== idx),
                                })
                                setOpenProjectIndex(null)
                              }}
                              aria-label="Delete project"
                              className="p-2 rounded text-muted-foreground hover:text-destructive hover:bg-destructive/10 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        }
                      >
                        <div className="flex flex-wrap items-center gap-3 pb-2 border-b border-border/60">
                          <label className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider cursor-pointer select-none">
                            <input
                              type="checkbox"
                              checked={Boolean(project.featured)}
                              onChange={(e) => updateProject({ featured: e.target.checked })}
                              className="accent-brand-blue size-4"
                            />
                            <span>Featured on Homepage</span>
                          </label>
                          <div className="flex items-center gap-2 ml-auto">
                            <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                              Category:
                            </span>
                            <select
                              value={project.category ?? 'fullstack'}
                              onChange={(e) =>
                                updateProject({ category: e.target.value as ProjectCategory })
                              }
                              className="min-h-[34px] px-2.5 rounded-md border border-border bg-background text-xs font-mono"
                            >
                              <option value="fullstack">Full Stack</option>
                              <option value="frontend">Frontend</option>
                            </select>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                          <div className="sm:col-span-2">
                            <Field label="Title">
                              <input
                                type="text"
                                value={project.title}
                                onChange={(e) => updateProject({ title: e.target.value })}
                                placeholder="e.g. Distributed URL Shortener"
                                className={inputClass}
                              />
                            </Field>
                          </div>
                          <MonthYearPicker
                            label="Date"
                            value={project.date}
                            onChange={(date) => updateProject({ date })}
                            hint={project.date || 'MM.YYYY'}
                          />
                        </div>

                        <AssetInput
                          label="Project Image / Thumbnail"
                          value={project.image}
                          onChange={(next) => updateProject({ image: next })}
                          githubConfig={githubConfig}
                          placeholder="/my-project.png"
                        />

                        <Field label="Short Description">
                          <textarea
                            rows={2}
                            value={project.description}
                            onChange={(e) => updateProject({ description: e.target.value })}
                            className={textareaClass}
                          />
                        </Field>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <Field label="The Problem">
                            <textarea
                              rows={3}
                              value={project.problem}
                              onChange={(e) => updateProject({ problem: e.target.value })}
                              className={textareaClass}
                            />
                          </Field>
                          <Field label="The Approach">
                            <textarea
                              rows={3}
                              value={project.approach}
                              onChange={(e) => updateProject({ approach: e.target.value })}
                              className={textareaClass}
                            />
                          </Field>
                          <Field label="Challenge">
                            <textarea
                              rows={2}
                              value={project.challenge}
                              onChange={(e) => updateProject({ challenge: e.target.value })}
                              className={textareaClass}
                            />
                          </Field>
                          <Field label="Outcome">
                            <textarea
                              rows={2}
                              value={project.outcome}
                              onChange={(e) => updateProject({ outcome: e.target.value })}
                              className={textareaClass}
                            />
                          </Field>
                        </div>

                        <Field label="Infrastructure & Stack" hint="Separate with ·">
                          <input
                            type="text"
                            value={project.infra}
                            onChange={(e) => updateProject({ infra: e.target.value })}
                            placeholder="Next.js · TypeScript · PostgreSQL · Redis"
                            className={inputClass}
                          />
                        </Field>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <Field label="GitHub URL" hint="Optional">
                            <input
                              type="url"
                              value={project.github}
                              onChange={(e) => updateProject({ github: e.target.value })}
                              placeholder="https://github.com/..."
                              className={inputClass}
                            />
                          </Field>
                          <Field label="Live URL" hint="Optional">
                            <input
                              type="url"
                              value={project.live}
                              onChange={(e) => updateProject({ live: e.target.value })}
                              placeholder="https://..."
                              className={inputClass}
                            />
                          </Field>
                        </div>

                        <TagEditor
                          label="Tags"
                          tags={project.tags}
                          onChange={(tags) => updateProject({ tags })}
                          placeholder="Add tag (e.g. Next.js, Redis)..."
                        />
                      </CollapsibleItem>
                    )
                  })}
                  {draft.projects.length === 0 && (
                    <p className="text-center py-8 text-xs font-mono text-muted-foreground">
                      No projects yet. Click &ldquo;Add Project&rdquo; to create one.
                    </p>
                  )}
                </div>
              </SectionCard>
            )}

            {/* ─── EXPERIENCE ─── */}
            {activeTab === 'experience' && (
              <SectionCard
                title={`Work Experience (${draft.experience.length})`}
                subtitle="Roles listed in your timeline section from top to bottom."
                action={
                  <button
                    type="button"
                    onClick={() => {
                      const nextId =
                        draft.experience.reduce((max, e) => Math.max(max, e.id), -1) + 1
                      const next = [emptyExperience(nextId), ...draft.experience]
                      setDraft({ ...draft, experience: next })
                      setOpenExpIndex(0)
                    }}
                    className="min-h-[36px] px-3 rounded-md bg-foreground text-background hover:bg-foreground/90 font-mono text-[10px] font-semibold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Role</span>
                  </button>
                }
              >
                <div className="space-y-3">
                  {draft.experience.map((exp, idx) => {
                    const updateExp = (patch: Partial<Experience>) => {
                      const next = draft.experience.map((item, i) =>
                        i === idx ? { ...item, ...patch } : item
                      )
                      setDraft({ ...draft, experience: next })
                    }

                    return (
                      <CollapsibleItem
                        key={exp.id}
                        title={exp.role || 'Untitled Role'}
                        meta={`${exp.company || 'No company'} · ${exp.date || 'No date'}`}
                        isOpen={openExpIndex === idx}
                        onToggle={() => setOpenExpIndex(openExpIndex === idx ? null : idx)}
                        controls={
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setDraft({
                                  ...draft,
                                  experience: moveItem(draft.experience, idx, -1),
                                })
                                if (openExpIndex === idx && idx > 0) setOpenExpIndex(idx - 1)
                              }}
                              disabled={idx === 0}
                              aria-label="Move up"
                              className="p-2 rounded hover:bg-muted disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setDraft({
                                  ...draft,
                                  experience: moveItem(draft.experience, idx, 1),
                                })
                                if (openExpIndex === idx && idx < draft.experience.length - 1)
                                  setOpenExpIndex(idx + 1)
                              }}
                              disabled={idx === draft.experience.length - 1}
                              aria-label="Move down"
                              className="p-2 rounded hover:bg-muted disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (!window.confirm(`Delete "${exp.role} at ${exp.company}"?`))
                                  return
                                setDraft({
                                  ...draft,
                                  experience: draft.experience.filter((_, i) => i !== idx),
                                })
                                setOpenExpIndex(null)
                              }}
                              aria-label="Delete role"
                              className="p-2 rounded text-muted-foreground hover:text-destructive hover:bg-destructive/10 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        }
                      >
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <Field label="Role / Position">
                            <input
                              type="text"
                              value={exp.role}
                              onChange={(e) => updateExp({ role: e.target.value })}
                              placeholder="e.g. Backend Developer Intern"
                              className={inputClass}
                            />
                          </Field>
                          <Field label="Company">
                            <input
                              type="text"
                              value={exp.company}
                              onChange={(e) => updateExp({ company: e.target.value })}
                              placeholder="e.g. CodesStudios"
                              className={inputClass}
                            />
                          </Field>
                        </div>

                        <Field label="Location">
                          <input
                            type="text"
                            value={exp.location}
                            onChange={(e) => updateExp({ location: e.target.value })}
                            placeholder="Remote / Onsite - City"
                            className={inputClass}
                          />
                        </Field>

                        <DateRangePicker
                          label="Date Range"
                          value={exp.date}
                          onChange={(date) => updateExp({ date })}
                        />

                        <AssetInput
                          label="Company Logo"
                          value={exp.logo ?? ''}
                          onChange={(next) => updateExp({ logo: next })}
                          githubConfig={githubConfig}
                          placeholder="/company_logo.png (optional)"
                        />

                        <Field label="Summary Description">
                          <textarea
                            rows={3}
                            value={exp.description}
                            onChange={(e) => updateExp({ description: e.target.value })}
                            className={textareaClass}
                          />
                        </Field>

                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <label className={labelClass}>Achievements / Bullets</label>
                            <button
                              type="button"
                              onClick={() =>
                                updateExp({ achievements: [...exp.achievements, ''] })
                              }
                              className="font-mono text-[10px] uppercase tracking-wider text-brand-blue hover:underline flex items-center gap-1 cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                              Add Bullet
                            </button>
                          </div>
                          <div className="space-y-2">
                            {exp.achievements.map((bullet, bIdx) => (
                              <div key={bIdx} className="flex gap-2 items-start">
                                <textarea
                                  rows={2}
                                  value={bullet}
                                  onChange={(e) => {
                                    const next = [...exp.achievements]
                                    next[bIdx] = e.target.value
                                    updateExp({ achievements: next })
                                  }}
                                  placeholder={`Achievement #${bIdx + 1}`}
                                  className={`${textareaClass} flex-1 min-w-0`}
                                />
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateExp({
                                      achievements: exp.achievements.filter((_, i) => i !== bIdx),
                                    })
                                  }
                                  aria-label="Remove achievement"
                                  className="shrink-0 p-2.5 mt-1 rounded border border-border text-muted-foreground hover:text-destructive hover:border-destructive/40 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>

                        <TagEditor
                          label="Tech Tags"
                          tags={exp.tags}
                          onChange={(tags) => updateExp({ tags })}
                          placeholder="Add tech (e.g. Node.js, Redis)..."
                        />
                      </CollapsibleItem>
                    )
                  })}
                </div>
              </SectionCard>
            )}

            {/* ─── SKILLS ─── */}
            {activeTab === 'skills' && (
              <>
                <SectionCard
                  title="Tech Stack Strip"
                  subtitle="Icon slugs powered by skillicons.dev (e.g. ts, react, nextjs, docker, redis)."
                >
                  <TagEditor
                    label="Tech Stack Icon Slugs"
                    tags={draft.techStack}
                    onChange={(techStack) => setDraft({ ...draft, techStack })}
                    placeholder="Add icon slug (e.g. go, rust, aws)..."
                  />
                  {techStackPreviewUrl && (
                    <div className="p-3 rounded-md border border-border bg-muted/15 overflow-x-auto">
                      <span className="block font-mono text-[9px] uppercase tracking-widest text-muted-foreground mb-2">
                        Live Preview
                      </span>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={techStackPreviewUrl}
                        alt="Tech stack preview"
                        className="max-w-full h-auto"
                      />
                    </div>
                  )}
                </SectionCard>

                <SectionCard
                  title={`AI & Tool Skills (${draft.skills.length})`}
                  subtitle="Entries in AI, Design, plus gsap/threejs appear in the AI's Skill icon grid on your homepage."
                  action={
                    <button
                      type="button"
                      onClick={() =>
                        setDraft({ ...draft, skills: [emptySkill(), ...draft.skills] })
                      }
                      className="min-h-[36px] px-3 rounded-md bg-foreground text-background hover:bg-foreground/90 font-mono text-[10px] font-semibold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Skill</span>
                    </button>
                  }
                >
                  <div className="flex flex-wrap gap-1.5">
                    {(['all', ...SKILL_CATEGORIES] as const).map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setSkillFilter(cat)}
                        className={`px-2.5 py-1 rounded-full font-mono text-[10px] uppercase tracking-wider border transition-colors cursor-pointer ${
                          skillFilter === cat
                            ? 'bg-foreground text-background border-foreground'
                            : 'border-border text-muted-foreground hover:text-foreground'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>

                  <div className="space-y-3">
                    {filteredSkills.map(({ skill, index }) => {
                      const updateSkill = (patch: Partial<Skill>) => {
                        setDraft({
                          ...draft,
                          skills: draft.skills.map((s, i) => (i === index ? { ...s, ...patch } : s)),
                        })
                      }
                      return (
                        <div
                          key={index}
                          className="p-3 rounded-lg border border-border bg-background space-y-3"
                        >
                          <div className="flex items-center gap-3">
                            <div className="size-10 shrink-0 rounded-md border border-border bg-[#242938] flex items-center justify-center overflow-hidden">
                              {skill.Image ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={skill.Image}
                                  alt={skill.skill_name}
                                  className="w-6 h-6 object-contain"
                                />
                              ) : (
                                <Cpu className="w-4 h-4 text-muted-foreground" />
                              )}
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 flex-1 min-w-0">
                              <input
                                type="text"
                                value={skill.skill_name}
                                onChange={(e) => updateSkill({ skill_name: e.target.value })}
                                placeholder="Skill name"
                                className={`${inputClass} min-h-[38px]`}
                              />
                              <select
                                value={skill.category}
                                onChange={(e) =>
                                  updateSkill({ category: e.target.value as SkillCategory })
                                }
                                className={`${inputClass} min-h-[38px] font-mono text-xs`}
                              >
                                {SKILL_CATEGORIES.map((cat) => (
                                  <option key={cat} value={cat}>
                                    {cat}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                setDraft({
                                  ...draft,
                                  skills: draft.skills.filter((_, i) => i !== index),
                                })
                              }
                              aria-label="Remove skill"
                              className="shrink-0 p-2 rounded text-muted-foreground hover:text-destructive hover:bg-destructive/10 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                          <input
                            type="text"
                            value={skill.Image}
                            onChange={(e) => updateSkill({ Image: e.target.value })}
                            placeholder="/icon.png or https://cdn.simpleicons.org/..."
                            className={`${inputClass} min-h-[38px] text-xs font-mono`}
                          />
                        </div>
                      )
                    })}
                  </div>
                </SectionCard>
              </>
            )}

            {/* ─── CONTACT & SOCIALS ─── */}
            {activeTab === 'contact' && (
              <>
                <SectionCard
                  title="Contact Section"
                  subtitle="Details displayed beside your contact form."
                >
                  <div className="flex flex-col sm:flex-row sm:items-center gap-3 pb-3 border-b border-border/60">
                    <label className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={draft.contact.available}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            contact: { ...draft.contact, available: e.target.checked },
                          })
                        }
                        className="accent-emerald-500 size-4"
                      />
                      <span>Show Availability Badge</span>
                    </label>
                    <input
                      type="text"
                      value={draft.contact.availabilityText}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          contact: { ...draft.contact, availabilityText: e.target.value },
                        })
                      }
                      className={`${inputClass} sm:flex-1`}
                      placeholder="Currently available for new opportunities"
                    />
                  </div>

                  <Field label="Heading">
                    <input
                      type="text"
                      value={draft.contact.heading}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          contact: { ...draft.contact, heading: e.target.value },
                        })
                      }
                      className={inputClass}
                    />
                  </Field>

                  <Field label="Subtitle">
                    <textarea
                      rows={2}
                      value={draft.contact.subtitle}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          contact: { ...draft.contact, subtitle: e.target.value },
                        })
                      }
                      className={textareaClass}
                    />
                  </Field>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Field label="Email Address">
                      <input
                        type="email"
                        value={draft.contact.email}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            contact: { ...draft.contact, email: e.target.value },
                          })
                        }
                        className={inputClass}
                      />
                    </Field>
                    <Field label="Email Note">
                      <input
                        type="text"
                        value={draft.contact.emailNote}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            contact: { ...draft.contact, emailNote: e.target.value },
                          })
                        }
                        className={inputClass}
                      />
                    </Field>
                    <Field label="Phone">
                      <input
                        type="text"
                        value={draft.contact.phone}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            contact: { ...draft.contact, phone: e.target.value },
                          })
                        }
                        className={inputClass}
                      />
                    </Field>
                    <Field label="Phone Note">
                      <input
                        type="text"
                        value={draft.contact.phoneNote}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            contact: { ...draft.contact, phoneNote: e.target.value },
                          })
                        }
                        className={inputClass}
                      />
                    </Field>
                    <Field label="Location">
                      <input
                        type="text"
                        value={draft.contact.location}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            contact: { ...draft.contact, location: e.target.value },
                          })
                        }
                        className={inputClass}
                      />
                    </Field>
                    <Field label="Location Note">
                      <input
                        type="text"
                        value={draft.contact.locationNote}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            contact: { ...draft.contact, locationNote: e.target.value },
                          })
                        }
                        className={inputClass}
                      />
                    </Field>
                  </div>
                </SectionCard>

                <SectionCard
                  title="Footer Social Links"
                  subtitle="Supports GitHub, LinkedIn, Instagram, Twitter/X, or any custom URL."
                  action={
                    <button
                      type="button"
                      onClick={() =>
                        setDraft({
                          ...draft,
                          socialLinks: [
                            ...draft.socialLinks,
                            { name: '', label: '', href: '' },
                          ],
                        })
                      }
                      className="min-h-[36px] px-3 rounded-md bg-foreground text-background hover:bg-foreground/90 font-mono text-[10px] font-semibold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Link</span>
                    </button>
                  }
                >
                  <div className="space-y-3">
                    {draft.socialLinks.map((link, idx) => (
                      <div
                        key={idx}
                        className="p-3 rounded-lg border border-border bg-background flex flex-col sm:flex-row gap-2.5 sm:items-center"
                      >
                        <input
                          type="text"
                          value={link.name}
                          onChange={(e) => {
                            const next = draft.socialLinks.map((item, i) =>
                              i === idx
                                ? { ...item, name: e.target.value, label: e.target.value }
                                : item
                            )
                            setDraft({ ...draft, socialLinks: next })
                          }}
                          placeholder="Platform (GitHub)"
                          className={`${inputClass} sm:w-36`}
                        />
                        <input
                          type="url"
                          value={link.href}
                          onChange={(e) => {
                            const next = draft.socialLinks.map((item, i) =>
                              i === idx ? { ...item, href: e.target.value } : item
                            )
                            setDraft({ ...draft, socialLinks: next })
                          }}
                          placeholder="https://..."
                          className={`${inputClass} sm:flex-1`}
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setDraft({
                              ...draft,
                              socialLinks: draft.socialLinks.filter((_, i) => i !== idx),
                            })
                          }
                          aria-label="Remove social link"
                          className="self-end sm:self-center p-2.5 rounded border border-border text-muted-foreground hover:text-destructive hover:border-destructive/40 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </SectionCard>
              </>
            )}

            {/* ─── GITHUB & BACKUP SETTINGS ─── */}
            {activeTab === 'settings' && (
              <>
                <SectionCard
                  title="GitHub Publishing (Zero Backend)"
                  subtitle="Your token stays strictly inside this browser and commits directly to your repo via the GitHub API."
                  action={
                    <button
                      type="button"
                      onClick={() => setShowSetupGuide(!showSetupGuide)}
                      className="min-h-[34px] px-2.5 rounded-md border border-border text-[10px] font-mono uppercase tracking-wider text-muted-foreground hover:text-foreground flex items-center gap-1.5 cursor-pointer"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>{showSetupGuide ? 'Hide Guide' : 'Setup Guide'}</span>
                    </button>
                  }
                >
                  {showSetupGuide && (
                    <ol className="text-xs text-muted-foreground space-y-2 p-3.5 rounded-md border border-border bg-muted/20 list-decimal list-inside leading-relaxed">
                      <li>
                        Go to{' '}
                        <a
                          href="https://github.com/settings/personal-access-tokens/new"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-brand-blue underline underline-offset-2"
                        >
                          GitHub → Settings → Fine-grained tokens
                        </a>
                        .
                      </li>
                      <li>
                        Under <strong>Repository access</strong>, select{' '}
                        <strong>Only select repositories</strong> → choose{' '}
                        <code className="font-mono text-foreground">{ownerInput}/{repoInput}</code>.
                      </li>
                      <li>
                        Under <strong>Permissions → Repository permissions → Contents</strong>, set
                        it to <strong>Read and write</strong>.
                      </li>
                      <li>
                        Click <strong>Generate token</strong>, copy it, and paste it below.
                      </li>
                    </ol>
                  )}

                  <form onSubmit={handleConnect} className="space-y-4">
                    <Field label="GitHub Fine-Grained Token">
                      <div className="flex gap-2">
                        <input
                          type={showToken ? 'text' : 'password'}
                          value={tokenInput}
                          onChange={(e) => setTokenInput(e.target.value)}
                          placeholder="github_pat_..."
                          autoComplete="off"
                          className={`${inputClass} flex-1 min-w-0 font-mono text-xs`}
                        />
                        <button
                          type="button"
                          onClick={() => setShowToken(!showToken)}
                          aria-label={showToken ? 'Hide token' : 'Show token'}
                          className="shrink-0 min-h-[42px] px-3 rounded-md border border-border bg-muted/20 hover:bg-muted/50 cursor-pointer"
                        >
                          {showToken ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </Field>

                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <label className="inline-flex items-center gap-2 text-xs text-muted-foreground cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={rememberToken}
                          onChange={(e) => setRememberToken(e.target.checked)}
                          className="accent-brand-blue size-4"
                        />
                        <span>Remember token on this device</span>
                      </label>

                      <button
                        type="button"
                        onClick={() => setShowAdvancedRepo(!showAdvancedRepo)}
                        className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground hover:text-foreground cursor-pointer"
                      >
                        {showAdvancedRepo ? 'Hide Repo Settings' : 'Edit Repo / Branch / Path'}
                      </button>
                    </div>

                    {showAdvancedRepo && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-md border border-border bg-muted/15">
                        <Field label="Owner">
                          <input
                            type="text"
                            value={ownerInput}
                            onChange={(e) => setOwnerInput(e.target.value)}
                            className={inputClass}
                          />
                        </Field>
                        <Field label="Repository">
                          <input
                            type="text"
                            value={repoInput}
                            onChange={(e) => setRepoInput(e.target.value)}
                            className={inputClass}
                          />
                        </Field>
                        <Field label="Branch">
                          <input
                            type="text"
                            value={branchInput}
                            onChange={(e) => setBranchInput(e.target.value)}
                            className={inputClass}
                          />
                        </Field>
                        <Field label="Content File Path">
                          <input
                            type="text"
                            value={pathInput}
                            onChange={(e) => setPathInput(e.target.value)}
                            className={inputClass}
                          />
                        </Field>
                      </div>
                    )}

                    <div className="flex flex-wrap gap-2.5 pt-1">
                      <button
                        type="submit"
                        disabled={isConnecting}
                        className="min-h-[42px] px-4 rounded-md bg-foreground text-background hover:bg-foreground/90 disabled:opacity-50 font-mono text-xs font-semibold uppercase tracking-wider flex items-center gap-2 cursor-pointer"
                      >
                        {isConnecting ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Github className="w-4 h-4" />
                        )}
                        <span>
                          {isConnecting
                            ? 'Connecting…'
                            : githubConfig
                              ? 'Reconnect & Sync'
                              : 'Connect GitHub'}
                        </span>
                      </button>

                      {githubConfig && (
                        <button
                          type="button"
                          onClick={handleDisconnect}
                          className="min-h-[42px] px-4 rounded-md border border-border text-destructive hover:bg-destructive/10 font-mono text-xs uppercase tracking-wider flex items-center gap-2 cursor-pointer"
                        >
                          <LogOut className="w-4 h-4" />
                          <span>Disconnect</span>
                        </button>
                      )}
                    </div>
                  </form>

                  <div className="pt-3 border-t border-border/60 space-y-2">
                    <Field label="Commit Message">
                      <input
                        type="text"
                        value={commitMessage}
                        onChange={(e) => setCommitMessage(e.target.value)}
                        className={inputClass}
                      />
                    </Field>
                  </div>
                </SectionCard>

                <SectionCard
                  title="Backup & Raw JSON"
                  subtitle="Download or import your entire portfolio JSON anytime."
                >
                  <div className="flex flex-wrap gap-2.5">
                    <button
                      type="button"
                      onClick={handleExportJson}
                      className="min-h-[40px] px-3.5 rounded-md border border-border bg-muted/20 hover:bg-muted/50 font-mono text-xs uppercase tracking-wider flex items-center gap-2 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Export JSON</span>
                    </button>

                    <input
                      ref={importInputRef}
                      type="file"
                      accept="application/json"
                      onChange={handleImportJson}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => importInputRef.current?.click()}
                      className="min-h-[40px] px-3.5 rounded-md border border-border bg-muted/20 hover:bg-muted/50 font-mono text-xs uppercase tracking-wider flex items-center gap-2 cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>Import JSON</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowRawJson(!showRawJson)}
                      className="min-h-[40px] px-3.5 rounded-md border border-border bg-muted/20 hover:bg-muted/50 font-mono text-xs uppercase tracking-wider flex items-center gap-2 cursor-pointer"
                    >
                      <FileJson className="w-3.5 h-3.5" />
                      <span>{showRawJson ? 'Hide Raw JSON' : 'Edit Raw JSON'}</span>
                    </button>
                  </div>

                  {showRawJson && (
                    <div className="space-y-2.5 pt-2">
                      <textarea
                        rows={16}
                        value={rawJsonText}
                        onChange={(e) => setRawJsonText(e.target.value)}
                        spellCheck={false}
                        className={`${textareaClass} font-mono text-xs`}
                      />
                      {rawJsonError && (
                        <p className="text-xs text-destructive font-mono">{rawJsonError}</p>
                      )}
                      <button
                        type="button"
                        onClick={handleApplyRawJson}
                        className="min-h-[40px] px-4 rounded-md bg-brand-blue text-white font-mono text-xs font-semibold uppercase tracking-wider cursor-pointer"
                      >
                        Apply Raw JSON
                      </button>
                    </div>
                  )}
                </SectionCard>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Sticky Bottom Action Bar */}
      <div className="min-[880px]:hidden fixed bottom-0 inset-x-0 z-40 border-t border-border bg-background/95 backdrop-blur-xl px-3 pt-2.5 pb-[max(0.65rem,env(safe-area-inset-bottom))]">
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`size-2 rounded-full shrink-0 ${
                isDirty
                  ? 'bg-brand-blue animate-pulse'
                  : githubConfig
                    ? 'bg-emerald-500'
                    : 'bg-amber-500'
              }`}
            />
            <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground truncate">
              {isDirty ? 'Unsaved edits' : githubConfig ? 'Synced' : 'Local preview'}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {isDirty && (
              <button
                type="button"
                onClick={handleReset}
                aria-label="Reset unsaved edits"
                className="min-h-[40px] px-3 rounded-md border border-border text-muted-foreground flex items-center justify-center cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={handlePublish}
              disabled={isPublishing}
              className="min-h-[40px] px-4 rounded-md bg-foreground text-background disabled:opacity-50 font-mono text-[11px] font-semibold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
            >
              {isPublishing ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Github className="w-3.5 h-3.5" />
              )}
              <span>{isPublishing ? 'Saving…' : githubConfig ? 'Publish' : 'Connect'}</span>
            </button>
          </div>
        </div>
      </div>
    </main>
  )
}
