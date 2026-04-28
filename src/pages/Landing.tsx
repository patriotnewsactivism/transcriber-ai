import { Link } from 'react-router-dom'
import { Header } from '@/components/Header'
import { Button } from '@/components/ui/button'
import { ArrowRight, Mic, FileText, Users, Sparkles, Clock, Search, GitCompare, Quote } from 'lucide-react'

const FEATURES = [
  { icon: Mic, title: 'Diarized Transcripts', body: 'Azure Speech identifies each speaker with timestamps — automatically polished for readability.' },
  { icon: FileText, title: 'AI Summary & Sentiment', body: 'Concise summary plus section-level sentiment analysis you can skim in seconds.' },
  { icon: Users, title: 'Speaker Memory', body: 'Voice profiles remember speakers across videos. Never re-label the same person twice.' },
  { icon: Clock, title: 'Event Timeline', body: 'Sort all analyzed videos by event date into a visual chronological timeline.' },
  { icon: Search, title: 'Cross-Video Search', body: 'Search any name, place, or phrase across all transcripts and notes at once.' },
  { icon: GitCompare, title: 'Contradiction Detector', body: 'AI flags where accounts from different videos diverge or contradict each other.' },
  { icon: Quote, title: 'Quote Extractor', body: 'Pull citation-ready quotes by speaker or topic across any or all videos.' },
  { icon: Sparkles, title: 'Expand on Demand', body: 'Generate deeper notes, study guides, or briefings from any section, anytime.' },
]

export default function Landing() {
  return (
    <div className="min-h-screen">
      <Header />
      <main className="mx-auto max-w-6xl px-6">
        <section className="py-24 md:py-32 text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-border bg-muted/60 px-3 py-1 text-xs text-muted-foreground mb-8">
            <Sparkles className="h-3 w-3 text-primary" />
            Powered by Azure AI Speech + Azure OpenAI
          </div>
          <h1 className="text-5xl md:text-7xl font-semibold leading-[1.05] tracking-tight">
            Reconstruct Events.<br />
            <span className="text-primary">Write the Book.</span>
          </h1>
          <p className="mx-auto mt-6 max-w-xl text-lg text-muted-foreground">
            Analyze YouTube videos — extract transcripts, identify speakers, find contradictions, pull quotes, and build a chronological timeline. Everything you need for investigative non-fiction.
          </p>
          <div className="mt-10 flex items-center justify-center gap-3">
            <Button asChild size="lg" className="text-base">
              <Link to="/auth">Start analyzing <ArrowRight className="ml-1 h-4 w-4" /></Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="text-base">
              <Link to="/dashboard">View dashboard</Link>
            </Button>
          </div>
        </section>

        <section className="pb-24 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {FEATURES.map((f) => (
            <div key={f.title} className="rounded-xl border border-border bg-card p-6 hover:border-primary/40 transition-colors">
              <div className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                <f.icon className="h-5 w-5 text-primary" />
              </div>
              <h3 className="font-semibold mb-1">{f.title}</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">{f.body}</p>
            </div>
          ))}
        </section>
      </main>
    </div>
  )
}
