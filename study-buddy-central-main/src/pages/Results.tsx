import { useEffect, useState, useMemo } from "react";
import { useParams, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import Navbar from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import { ArrowLeft, RotateCw, BookOpen, Brain, AlertTriangle } from "lucide-react";
import ReactMarkdown from "react-markdown";
import type { Json } from "@/integrations/supabase/types";

interface Flashcard {
  question: string;
  answer: string;
  difficulty?: string;
}

// Apply highlight classes based on emoji markers in the markdown
function HighlightedMarkdown({ content }: { content: string }) {
  // Process the markdown to wrap emoji-marked lines with highlight spans
  const processed = content
    .replace(/🔑\s*\*\*/g, '<span class="highlight-yellow">🔑 **')
    .replace(/📐\s*`/g, '<span class="highlight-blue">📐 `')
    .replace(/⚠️\s*\*\*/g, '<span class="highlight-pink">⚠️ **')
    .replace(/📖\s*\*\*/g, '<span class="highlight-green">📖 **');

  return (
    <div className="notebook-page rounded-xl border border-border bg-card p-8 shadow-sm min-h-[400px]">
      <div className="handwriting prose prose-neutral dark:prose-invert max-w-none
        prose-headings:font-handwriting prose-headings:text-foreground
        prose-h2:text-2xl prose-h2:mt-8 prose-h2:mb-3 prose-h2:border-b prose-h2:border-border prose-h2:pb-2
        prose-h3:text-xl prose-h3:mt-6 prose-h3:mb-2
        prose-strong:text-accent
        prose-code:bg-secondary prose-code:px-2 prose-code:py-0.5 prose-code:rounded prose-code:text-accent prose-code:font-mono prose-code:text-sm
        prose-li:marker:text-accent
        prose-p:leading-[2rem]
      ">
        <ReactMarkdown>{content}</ReactMarkdown>
      </div>
    </div>
  );
}

function DifficultyBadge({ difficulty }: { difficulty?: string }) {
  const colors = {
    easy: "bg-success/20 text-success",
    medium: "bg-accent/20 text-accent",
    hard: "bg-destructive/20 text-destructive",
  };
  const d = (difficulty || "medium").toLowerCase();
  return (
    <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${colors[d as keyof typeof colors] || colors.medium}`}>
      {d}
    </span>
  );
}

export default function Results() {
  const { id } = useParams<{ id: string }>();
  const [note, setNote] = useState<{
    title: string;
    summary: string | null;
    flashcards: Json | null;
    status: string;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"summary" | "flashcards" | "weak_areas">("summary");
  const [flippedCards, setFlippedCards] = useState<Set<number>>(new Set());

  const fetchNote = async () => {
    if (!id) return;
    const { data } = await supabase
      .from("notes")
      .select("title, summary, flashcards, status")
      .eq("id", id)
      .single();
    setNote(data);
    setLoading(false);
  };

  useEffect(() => {
    fetchNote();
  }, [id]);

  useEffect(() => {
    if (!note || note.status === "completed" || note.status === "failed") return;
    const interval = setInterval(fetchNote, 3000);
    return () => clearInterval(interval);
  }, [note?.status]);

  const toggleCard = (i: number) => {
    setFlippedCards((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });
  };

  const flashcards: Flashcard[] = Array.isArray(note?.flashcards)
    ? (note.flashcards as unknown as Flashcard[])
    : [];

  const tabs = [
    { id: "summary" as const, label: "Summary", icon: BookOpen },
    { id: "flashcards" as const, label: `Flashcards (${flashcards.length})`, icon: Brain },
  ];

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="flex justify-center py-20">
          <div className="animate-spin rounded-full h-8 w-8 border-2 border-primary border-t-transparent" />
        </div>
      </div>
    );
  }

  if (!note) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="container mx-auto px-4 py-20 text-center">
          <h1 className="font-display text-2xl text-foreground mb-4">Note not found</h1>
          <Button asChild variant="outline" className="dark:btn-glass">
            <Link to="/dashboard">Back to Dashboard</Link>
          </Button>
        </div>
      </div>
    );
  }

  if (note.status !== "completed") {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="container mx-auto px-4 py-20 text-center">
          <RotateCw className="h-10 w-10 text-accent mx-auto mb-4 animate-spin" />
          <h1 className="font-display text-2xl text-foreground mb-2">
            {note.status === "failed" ? "Processing failed" : "Processing your notes..."}
          </h1>
          <p className="text-muted-foreground mb-6">
            {note.status === "failed"
              ? "Something went wrong. Try uploading again."
              : "Our AI is analyzing, structuring, and enriching your notes. This page refreshes automatically."}
          </p>
          <Button asChild variant="outline" className="dark:btn-glass">
            <Link to="/dashboard">Back to Dashboard</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="container mx-auto px-4 py-10 max-w-4xl">
        <Button variant="ghost" size="sm" asChild className="mb-6">
          <Link to="/dashboard">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back
          </Link>
        </Button>

        <h1 className="font-display text-3xl text-foreground mb-6">{note.title}</h1>

        {/* Tabs */}
        <div className="flex gap-1 rounded-lg bg-secondary p-1 mb-8">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex-1 inline-flex items-center justify-center gap-2 rounded-md px-4 py-2.5 text-sm font-medium transition-all ${
                activeTab === tab.id
                  ? "bg-background text-foreground shadow-sm dark:btn-glass"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <tab.icon className="h-4 w-4" />
              {tab.label}
            </button>
          ))}
        </div>

        {activeTab === "summary" && (
          <HighlightedMarkdown content={note.summary || "No summary available."} />
        )}

        {activeTab === "flashcards" && (
          <div className="grid gap-4">
            {flashcards.length === 0 ? (
              <p className="text-muted-foreground text-center py-10">No flashcards generated.</p>
            ) : (
              flashcards.map((card, i) => (
                <button
                  key={i}
                  onClick={() => toggleCard(i)}
                  className="w-full text-left rounded-xl border border-border bg-card p-6 hover:shadow-md transition-all group dark:hover:btn-glass"
                >
                  <div className="flex items-center justify-between mb-3">
                    <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                      {flippedCards.has(i) ? "Answer" : "Question"}
                    </p>
                    <DifficultyBadge difficulty={card.difficulty} />
                  </div>
                  <p className="text-card-foreground text-lg leading-relaxed font-handwriting text-xl">
                    {flippedCards.has(i) ? card.answer : card.question}
                  </p>
                  <p className="text-xs text-muted-foreground mt-3 opacity-0 group-hover:opacity-100 transition-opacity">
                    Click to flip
                  </p>
                </button>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
