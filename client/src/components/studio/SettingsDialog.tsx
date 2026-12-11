import { useEffect, useState } from 'react'
import { GitBranch, KeyRound, Loader2, X } from 'lucide-react'
import { Dialog, DialogClose, DialogPopup, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { SegmentedControl } from '@/components/ui/segmented-control'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { toast } from '@/lib/toast'
import { studioApi, type StudioSettings } from './studio-api'

type Pane = 'model' | 'github'

export function SettingsDialog({ open, onOpenChange, settings, onChanged }: {
  open: boolean
  onOpenChange: (open: boolean) => void
  settings: StudioSettings | null
  onChanged: (settings: StudioSettings) => void
}) {
  const [pane, setPane] = useState<Pane>('model')
  const [baseUrl, setBaseUrl] = useState('')
  const [model, setModel] = useState('')
  const [apiKey, setApiKey] = useState('')
  const [saving, setSaving] = useState(false)
  const [token, setToken] = useState('')
  const [connecting, setConnecting] = useState(false)

  useEffect(() => {
    // The fields are seeded from the saved settings every time the dialog opens,
    // which is exactly what an effect on `open` is for.
    if (!open || !settings) return
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setBaseUrl(settings.llm.baseUrl)
    setModel(settings.llm.model)
    setApiKey('')
    setToken('')
  }, [open, settings])

  const saveModel = async () => {
    setSaving(true)
    try {
      const next = await studioApi.saveLlm({
        baseUrl,
        model,
        ...(apiKey.trim() ? { apiKey: apiKey.trim() } : {}),
      })
      onChanged(next)
      setApiKey('')
      toast.success('Model settings saved')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : String(error))
    } finally {
      setSaving(false)
    }
  }

  const connectGitHub = async () => {
    setConnecting(true)
    try {
      const github = await studioApi.saveGitHub(token.trim())
      onChanged({ llm: settings!.llm, github })
      setToken('')
      toast.success(`Connected to GitHub as ${github.login}`)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : String(error))
    } finally {
      setConnecting(false)
    }
  }

  const disconnectGitHub = async () => {
    try {
      const github = await studioApi.clearGitHub()
      onChanged({ llm: settings!.llm, github })
      toast.success('GitHub disconnected')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : String(error))
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogPopup maxWidth="max-w-2xl">
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <DialogTitle>Studio settings</DialogTitle>
            <DialogDescription>Pick the model that writes code, and the account that publishes it.</DialogDescription>
          </div>
          <DialogClose aria-label="Close" className="-mr-1 rounded-lg p-1 text-muted-foreground/70 transition-colors hover:text-foreground">
            <X className="size-4" />
          </DialogClose>
        </div>

        <SegmentedControl
          value={pane}
          onValueChange={setPane}
          options={[{ value: 'model', label: 'Model' }, { value: 'github', label: 'GitHub' }]}
          ariaLabel="Studio settings sections"
          className="mb-5"
        />

        {pane === 'model' ? (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="studio-base-url">OpenAI-compatible base URL</Label>
              <Input
                id="studio-base-url"
                value={baseUrl}
                onChange={event => setBaseUrl(event.target.value)}
                placeholder="https://api.openai.com/v1"
                spellCheck={false}
              />
              <p className="text-xs text-muted-foreground">
                Defaults to this install&apos;s own <code className="font-mono">/v1</code> router, so the Studio runs on the free provider keys you already added.
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="studio-model">Model</Label>
              <Input
                id="studio-model"
                value={model}
                onChange={event => setModel(event.target.value)}
                placeholder="gpt-6-luna"
                spellCheck={false}
              />
              <p className="text-xs text-muted-foreground">
                Use any model id your endpoint serves. Coding models produce better apps; fast models are cheaper for prototypes.
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="studio-api-key">API key</Label>
              <Input
                id="studio-api-key"
                type="password"
                value={apiKey}
                onChange={event => setApiKey(event.target.value)}
                placeholder={settings?.llm.hasApiKey ? `Saved key ${settings.llm.apiKeyPreview ?? ''} — leave blank to keep` : 'sk-…'}
                autoComplete="off"
              />
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <KeyRound className="size-3" />
                {settings?.llm.source === 'local-router'
                  ? 'Using this install\u2019s unified key and /v1 router.'
                  : settings?.llm.source === 'env'
                    ? 'Using the server\u2019s STUDIO_LLM_* environment variables.'
                    : 'Using a key saved here, encrypted in the local database.'}
              </p>
            </div>

            <div className="flex justify-end pt-1">
              <Button onClick={saveModel} disabled={saving}>
                {saving && <Loader2 className="size-3.5 animate-spin" />}
                Save model settings
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {settings?.github.connected ? (
              <div className="flex items-center gap-3 rounded-xl border p-3">
                {settings.github.avatarUrl
                  ? <img src={settings.github.avatarUrl} alt="" className="size-9 rounded-full" />
                  : <div className="flex size-9 items-center justify-center rounded-full bg-muted"><GitBranch className="size-4" /></div>}
                <div className="min-w-0">
                  <p className="text-sm font-medium">@{settings.github.login}</p>
                  <p className="text-xs text-muted-foreground">New repositories will be created under this account.</p>
                </div>
                <Button variant="outline" size="sm" className="ml-auto" onClick={disconnectGitHub}>Disconnect</Button>
              </div>
            ) : (
              <>
                <div className="space-y-1.5">
                  <Label htmlFor="studio-github-token">Personal access token</Label>
                  <Input
                    id="studio-github-token"
                    type="password"
                    value={token}
                    onChange={event => setToken(event.target.value)}
                    placeholder="ghp_… or github_pat_…"
                    autoComplete="off"
                    spellCheck={false}
                  />
                  <p className="text-xs text-muted-foreground">
                    Needs the <code className="font-mono">repo</code> scope to create repositories and push commits. The token is encrypted before it is stored.
                  </p>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <a
                    href="https://github.com/settings/tokens/new?scopes=repo&description=FreeLLMAPI%20Studio"
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                  >
                    Create a token on GitHub →
                  </a>
                  <Button onClick={connectGitHub} disabled={connecting || token.trim().length < 8}>
                    {connecting && <Loader2 className="size-3.5 animate-spin" />}
                    Connect GitHub
                  </Button>
                </div>
              </>
            )}
          </div>
        )}
      </DialogPopup>
    </Dialog>
  )
}
