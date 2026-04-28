import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '@/integrations/supabase/client'
import { useAuth } from '@/hooks/useAuth'
import { Header } from '@/components/Header'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { extractYouTubeId, fetchYouTubeOEmbed } from '@/lib/youtube'
import { toast } from 'sonner'
import { Plus, Loader2, Play, Clock, CheckCircle2, XCircle, Zap } from 'lucide-react'
import { formatDistanceToNow } from 'date-fns'

type Analysis = {
  id: string
  youtube_url: string
  title: string | null
  channel: string | null
  thumbnail_url: string | null
  status: string
  created_at: string
}

const STATUS_CONFIG: Record<string, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline'; icon: React.ElementType }> = {
  pending:      { label: 'Queued',       variant: 'secondary',   icon: Clock },
  extracting:   { label: 'Downloading',  variant: 'secondary',   icon: Loader2 },
  transcribing: { label: 'Transcribing', variant: 'default',     icon: Loader2 },
  processing:   { label: 'Analyzing',    variant: 'default',     icon: Loader2 },
  complete:     { label: 'Complete',     variant: 'outline',     icon: CheckCircle2 },
  failed:       { label: 'Failed',       variant: 'destructive', icon: XCircle },
}

export default function Dashboard() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [url, setUrl] = useState('')
  const [creating, setCreating] = useState(false)
  const [analyses, setAnalyses] = useState<Analysis[]>([])
  const [listLoading, setListLoading] = useState(true)

  // Load analyses
  useEffect(() => {
    if (!user) return
    let mounted = true
    async function load() {
      const { data, error } = await supabase
        .from('analyses')
        .select('id, youtube_url, title, channel, thumbnail_url, status, created_at')
        .order('created_at', { ascending: false })
      if (!mounted) return
      if (error) toast.error(error.message)
      else setAnalyses((data ?? []) as Analysis[])
      setListLoading(false)
    }
    load()

    // Realtime subscription for status updates
    const channel = supabase
      .channel('analyses-dashboard')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'analyses', filter: `user_id=eq.${user.id}` },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            setAnalyses(prev => [payload.new as Analysis, ...prev])
          } else if (payload.eventType === 'UPDATE') {
            setAnalyses(prev => prev.map(a => a.id === (payload.new as Analysis).id ? { ...a, ...payload.new as Analysis } : a))
          } else if (payload.eventType === 'DELETE') {
            setAnalyses(prev => prev.filter(a => a.id !== payload.old.id))
          }
        })
      .subscribe()

    return () => { mounted = false; supabase.removeChannel(channel) }
  }, [user])

  async function onCreate(e: React.FormEvent) {
    e.preventDefault()
    if (!user) return
    const ytId = extractYouTubeId(url)
    if (!ytId) return toast.error("That doesn't look like a valid YouTube URL")
    setCreating(true)
    try {
      const oembed = await fetchYouTubeOEmbed(url).catch(() => null)
      const { data, error } = await supabase
        .from('analyses')
        .insert({
          user_id: user.id,
          youtube_url: url.trim(),
          youtube_id: ytId,
          title: oembed?.title ?? null,
          channel: oembed?.author_name ?? null,
          thumbnail_url: oembed?.thumbnail_url ?? `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`,
          status: 'pending',
        })
        .select('id')
        .single()
      if (error) throw error
      setUrl('')
      toast.success('Analysis queued!')
      navigate(`/analysis/${data.id}`)
    } catch (err: any) {
      toast.error(err.message ?? 'Could not create analysis')
    } finally {
      setCreating(false)
    }
  }

  async function onDelete(id: string, e: React.MouseEvent) {
    e.preventDefault()
    e.stopPropagation()
    const { error } = await supabase.from('analyses').delete().eq('id', id)
    if (error) toast.error(error.message)
    else setAnalyses(prev => prev.filter(a => a.id !== id))
  }

  return (
    <div className="min-h-screen">
      <Header />
      <main className="mx-auto max-w-5xl px-6 py-10">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight">Your Library</h1>
            <p className="mt-1 text-muted-foreground text-sm">Paste a YouTube URL to start a new analysis.</p>
          </div>
          <div className="flex items-center gap-1 text-xs text-muted-foreground">
            <Zap className="h-3 w-3 text-primary" />
            {analyses.length} video{analyses.length !== 1 ? 's' : ''} analyzed
          </div>
        </div>

        <form onSubmit={onCreate} className="flex gap-2 mb-10">
          <Input
            value={url}
            onChange={e => setUrl(e.target.value)}
            placeholder="https://www.youtube.com/watch?v=..."
            className="h-11 text-base"
          />
          <Button type="submit" size="lg" disabled={creating || !url.trim()}>
            {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            Analyze
          </Button>
        </form>

        {listLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="rounded-xl border border-border overflow-hidden">
                <Skeleton className="aspect-video w-full" />
                <div className="p-4 space-y-2">
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-3 w-1/2" />
                </div>
              </div>
            ))}
          </div>
        ) : analyses.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border bg-muted/20 p-16 text-center">
            <Play className="h-10 w-10 text-muted-foreground/40 mx-auto mb-4" />
            <p className="font-medium text-muted-foreground">No analyses yet</p>
            <p className="text-sm text-muted-foreground/60 mt-1">Paste a YouTube URL above to begin.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {analyses.map((a) => {
              const cfg = STATUS_CONFIG[a.status] ?? STATUS_CONFIG.pending
              const StatusIcon = cfg.icon
              return (
                <Link
                  key={a.id}
                  to={`/analysis/${a.id}`}
                  className="group rounded-xl overflow-hidden border border-border bg-card hover:border-primary/40 hover:shadow-md transition-all"
                >
                  <div className="aspect-video relative bg-muted overflow-hidden">
                    {a.thumbnail_url && (
                      <img src={a.thumbnail_url} alt={a.title ?? ''} className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300" />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
                    <div className="absolute top-2 right-2">
                      <Badge variant={cfg.variant} className="flex items-center gap-1 text-[10px]">
                        <StatusIcon className={`h-2.5 w-2.5 ${['extracting','transcribing','processing'].includes(a.status) ? 'animate-spin' : ''}`} />
                        {cfg.label}
                      </Badge>
                    </div>
                    <Play className="absolute inset-0 m-auto h-10 w-10 text-white/0 group-hover:text-white/90 transition-colors drop-shadow-lg" />
                  </div>
                  <div className="p-4">
                    <h3 className="font-medium line-clamp-2 leading-snug text-sm">{a.title ?? a.youtube_url}</h3>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {a.channel && <span>{a.channel} · </span>}
                      {formatDistanceToNow(new Date(a.created_at), { addSuffix: true })}
                    </p>
                  </div>
                </Link>
              )
            })}
          </div>
        )}
      </main>
    </div>
  )
}
