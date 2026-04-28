import { useState, useEffect, useCallback } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { supabase } from '@/integrations/supabase/client'
import { useAuth } from '@/hooks/useAuth'
import { Header } from '@/components/Header'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { toast } from 'sonner'
import {
  ArrowLeft, AlertCircle, Clock, Users, FileText,
  Sparkles, Calendar, Loader2, CheckCircle2, ExternalLink,
  Copy, RefreshCw, Trash2,
} from 'lucide-react'
import { formatDistanceToNow } from 'date-fns'

type Analysis = {
  id: string
  youtube_url: string
  youtube_id: string | null
  title: string | null
  channel: string | null
  thumbnail_url: string | null
  status: string
  summary: string | null
  polished_transcript: string | null
  expanded_notes: string | null
  likely_production_date: string | null
  production_date_reasoning: string | null
  sentiment: Record<string, unknown> | null
  error_message: string | null
  created_at: string
  updated_at: string
}

type Utterance = {
  id: string
  diarization_label: string | null
  start_seconds: number | null
  end_seconds: number | null
  text: string
}

const STATUS_STEPS = ['pending', 'extracting', 'transcribing', 'processing', 'complete']

function formatSeconds(s: number | null): string {
  if (s == null) return ''
  const m = Math.floor(s / 60)
  const sec = Math.floor(s % 60)
  return `${m}:${sec.toString().padStart(2, '0')}`
}

function StatusBar({ status, error }: { status: string; error: string | null }) {
  if (status === 'complete') return (
    <div className="flex items-center gap-2 text-sm text-emerald-600 dark:text-emerald-400">
      <CheckCircle2 className="h-4 w-4" />Analysis complete
    </div>
  )
  if (status === 'failed') return (
    <div className="flex items-center gap-2 text-sm text-destructive">
      <AlertCircle className="h-4 w-4" />
      Failed: {error ?? 'Unknown error'}
    </div>
  )
  const idx = STATUS_STEPS.indexOf(status)
  const pct = idx < 0 ? 0 : Math.round((idx / (STATUS_STEPS.length - 1)) * 100)
  const labels: Record<string, string> = {
    pending: 'Queued — waiting for worker…',
    extracting: 'Downloading audio…',
    transcribing: 'Transcribing with Azure Speech…',
    processing: 'Analyzing with Azure OpenAI…',
  }
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin text-primary" />
        {labels[status] ?? status}
      </div>
      <Progress value={pct} className="h-1.5" />
    </div>
  )
}

export default function Analysis() {
  const { id } = useParams<{ id: string }>()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [analysis, setAnalysis] = useState<Analysis | null>(null)
  const [utterances, setUtterances] = useState<Utterance[]>([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState('summary')

  const loadData = useCallback(async () => {
    if (!id || !user) return
    const [{ data: a, error: ae }, { data: u }] = await Promise.all([
      supabase.from('analyses').select('*').eq('id', id).single(),
      supabase.from('speaker_utterances').select('id, diarization_label, start_seconds, end_seconds, text').eq('analysis_id', id).order('start_seconds'),
    ])
    if (ae) { toast.error(ae.message); setLoading(false); return }
    setAnalysis(a as Analysis)
    setUtterances((u ?? []) as Utterance[])
    setLoading(false)
  }, [id, user])

  useEffect(() => { loadData() }, [loadData])

  // Realtime updates
  useEffect(() => {
    if (!id) return
    const channel = supabase
      .channel(`analysis-${id}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'analyses', filter: `id=eq.${id}` },
        async (payload) => {
          setAnalysis(prev => prev ? { ...prev, ...payload.new as Analysis } : payload.new as Analysis)
          // Reload utterances when complete
          if ((payload.new as Analysis).status === 'complete') {
            const { data } = await supabase.from('speaker_utterances').select('id, diarization_label, start_seconds, end_seconds, text').eq('analysis_id', id).order('start_seconds')
            if (data) setUtterances(data as Utterance[])
          }
        })
      .subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [id])

  async function onDelete() {
    if (!analysis) return
    if (!confirm('Delete this analysis? This cannot be undone.')) return
    const { error } = await supabase.from('analyses').delete().eq('id', analysis.id)
    if (error) toast.error(error.message)
    else navigate('/dashboard')
  }

  function copyText(text: string) {
    navigator.clipboard.writeText(text)
    toast.success('Copied!')
  }

  if (loading) return (
    <div className="min-h-screen">
      <Header />
      <main className="mx-auto max-w-5xl px-6 py-10 space-y-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-48 w-full rounded-xl" />
        <Skeleton className="h-96 w-full rounded-xl" />
      </main>
    </div>
  )

  if (!analysis) return (
    <div className="min-h-screen">
      <Header />
      <main className="mx-auto max-w-5xl px-6 py-10 text-center">
        <AlertCircle className="h-12 w-12 text-destructive mx-auto mb-4" />
        <h2 className="text-xl font-semibold">Analysis not found</h2>
        <Button asChild variant="outline" className="mt-6"><Link to="/dashboard"><ArrowLeft className="h-4 w-4 mr-1" />Back to dashboard</Link></Button>
      </main>
    </div>
  )

  const isProcessing = !['complete', 'failed'].includes(analysis.status)

  return (
    <div className="min-h-screen">
      <Header />
      <main className="mx-auto max-w-5xl px-6 py-10">
        {/* Back + actions */}
        <div className="flex items-center justify-between mb-6">
          <Button variant="ghost" size="sm" asChild>
            <Link to="/dashboard"><ArrowLeft className="h-4 w-4 mr-1" />Library</Link>
          </Button>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={loadData}>
              <RefreshCw className="h-3.5 w-3.5 mr-1" />Refresh
            </Button>
            <Button variant="outline" size="sm" asChild>
              <a href={analysis.youtube_url} target="_blank" rel="noopener noreferrer">
                <ExternalLink className="h-3.5 w-3.5 mr-1" />YouTube
              </a>
            </Button>
            <Button variant="destructive" size="sm" onClick={onDelete}>
              <Trash2 className="h-3.5 w-3.5 mr-1" />Delete
            </Button>
          </div>
        </div>

        {/* Hero card */}
        <div className="rounded-xl border border-border bg-card overflow-hidden mb-6">
          <div className="flex flex-col md:flex-row gap-0">
            {analysis.thumbnail_url && (
              <div className="md:w-72 shrink-0">
                <img src={analysis.thumbnail_url} alt={analysis.title ?? ''} className="w-full h-full object-cover max-h-48 md:max-h-full" />
              </div>
            )}
            <div className="p-6 flex flex-col justify-between gap-4 flex-1">
              <div>
                <h1 className="text-xl font-semibold leading-snug">{analysis.title ?? analysis.youtube_url}</h1>
                {analysis.channel && <p className="text-sm text-muted-foreground mt-1">{analysis.channel}</p>}
                <div className="flex flex-wrap items-center gap-3 mt-3 text-xs text-muted-foreground">
                  {analysis.likely_production_date && (
                    <span className="flex items-center gap-1"><Calendar className="h-3 w-3" />{analysis.likely_production_date}</span>
                  )}
                  <span className="flex items-center gap-1"><Clock className="h-3 w-3" />{formatDistanceToNow(new Date(analysis.created_at), { addSuffix: true })}</span>
                  <span className="flex items-center gap-1"><Users className="h-3 w-3" />{new Set(utterances.map(u => u.diarization_label)).size} speakers</span>
                </div>
              </div>
              <StatusBar status={analysis.status} error={analysis.error_message} />
            </div>
          </div>
        </div>

        {/* Content tabs */}
        {!isProcessing && analysis.status !== 'failed' && (
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList className="mb-4">
              <TabsTrigger value="summary"><Sparkles className="h-3.5 w-3.5 mr-1.5" />Summary</TabsTrigger>
              <TabsTrigger value="transcript"><FileText className="h-3.5 w-3.5 mr-1.5" />Transcript</TabsTrigger>
              <TabsTrigger value="utterances"><Users className="h-3.5 w-3.5 mr-1.5" />Speaker View</TabsTrigger>
              {analysis.expanded_notes && <TabsTrigger value="notes"><Sparkles className="h-3.5 w-3.5 mr-1.5" />Deep Notes</TabsTrigger>}
            </TabsList>

            <TabsContent value="summary">
              <div className="rounded-xl border border-border bg-card p-6 space-y-6">
                {/* Sentiment */}
                {analysis.sentiment && (
                  <div>
                    <h3 className="text-sm font-semibold mb-3 flex items-center gap-1.5"><Sparkles className="h-4 w-4 text-primary" />Sentiment</h3>
                    <div className="flex flex-wrap gap-2">
                      {Object.entries(analysis.sentiment as Record<string, string>).map(([k, v]) => (
                        <Badge key={k} variant="secondary" className="text-xs">{k}: {v}</Badge>
                      ))}
                    </div>
                  </div>
                )}

                {/* Production date reasoning */}
                {analysis.production_date_reasoning && (
                  <>
                    <Separator />
                    <div>
                      <h3 className="text-sm font-semibold mb-2 flex items-center gap-1.5"><Calendar className="h-4 w-4 text-primary" />Date Reasoning</h3>
                      <p className="text-sm text-muted-foreground leading-relaxed">{analysis.production_date_reasoning}</p>
                    </div>
                  </>
                )}

                <Separator />

                {/* Summary */}
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-sm font-semibold flex items-center gap-1.5"><FileText className="h-4 w-4 text-primary" />AI Summary</h3>
                    {analysis.summary && (
                      <Button variant="ghost" size="sm" onClick={() => copyText(analysis.summary!)}>
                        <Copy className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                  {analysis.summary
                    ? <p className="text-sm leading-relaxed whitespace-pre-wrap">{analysis.summary}</p>
                    : <p className="text-sm text-muted-foreground italic">No summary available.</p>}
                </div>
              </div>
            </TabsContent>

            <TabsContent value="transcript">
              <div className="rounded-xl border border-border bg-card p-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-semibold">Polished Transcript</h3>
                  {analysis.polished_transcript && (
                    <Button variant="ghost" size="sm" onClick={() => copyText(analysis.polished_transcript!)}>
                      <Copy className="h-3.5 w-3.5 mr-1" />Copy
                    </Button>
                  )}
                </div>
                <ScrollArea className="h-[500px] pr-4">
                  {analysis.polished_transcript
                    ? <p className="text-sm leading-relaxed whitespace-pre-wrap">{analysis.polished_transcript}</p>
                    : <p className="text-sm text-muted-foreground italic">Transcript not yet available.</p>}
                </ScrollArea>
              </div>
            </TabsContent>

            <TabsContent value="utterances">
              <div className="rounded-xl border border-border bg-card p-6">
                <h3 className="text-sm font-semibold mb-4">Speaker Diarization</h3>
                {utterances.length === 0
                  ? <p className="text-sm text-muted-foreground italic">No utterances available.</p>
                  : (
                    <ScrollArea className="h-[500px] pr-4">
                      <div className="space-y-3">
                        {utterances.map((u) => (
                          <div key={u.id} className="flex gap-3">
                            <div className="shrink-0 w-20 text-right">
                              <span className="text-xs font-mono text-muted-foreground">{formatSeconds(u.start_seconds)}</span>
                            </div>
                            <div className="flex-1">
                              <span className="text-xs font-semibold text-primary mr-2">{u.diarization_label ?? 'Speaker'}</span>
                              <span className="text-sm leading-relaxed">{u.text}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </ScrollArea>
                  )}
              </div>
            </TabsContent>

            {analysis.expanded_notes && (
              <TabsContent value="notes">
                <div className="rounded-xl border border-border bg-card p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-sm font-semibold">Deep Notes</h3>
                    <Button variant="ghost" size="sm" onClick={() => copyText(analysis.expanded_notes!)}>
                      <Copy className="h-3.5 w-3.5 mr-1" />Copy
                    </Button>
                  </div>
                  <ScrollArea className="h-[500px] pr-4">
                    <p className="text-sm leading-relaxed whitespace-pre-wrap">{analysis.expanded_notes}</p>
                  </ScrollArea>
                </div>
              </TabsContent>
            )}
          </Tabs>
        )}

        {analysis.status === 'failed' && (
          <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-6 flex items-start gap-3">
            <AlertCircle className="h-5 w-5 text-destructive shrink-0 mt-0.5" />
            <div>
              <p className="font-medium text-destructive">Analysis failed</p>
              <p className="text-sm text-muted-foreground mt-1">{analysis.error_message ?? 'An unknown error occurred. Please try again.'}</p>
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
