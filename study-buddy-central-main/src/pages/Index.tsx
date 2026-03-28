import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { BookOpen, Sparkles, Layers, Zap } from "lucide-react";
import Navbar from "@/components/Navbar";

const features = [
  {
    icon: Sparkles,
    title: "AI-Powered Summaries",
    description: "Transform messy notes into clean, structured summaries organized by topic.",
  },
  {
    icon: Layers,
    title: "Instant Flashcards",
    description: "Auto-generate flashcards from your notes for effective spaced repetition.",
  },
  {
    icon: Zap,
    title: "Upload Anything",
    description: "Paste text or upload PDFs — we extract and process everything for you.",
  },
];

export default function Index() {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-background">
      <Navbar />

      {/* Hero */}
      <section className="container mx-auto px-4 pt-20 pb-24 text-center">
        <div className="flex justify-center mb-6">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-4 py-1.5 text-sm font-medium text-secondary-foreground">
            <BookOpen className="h-4 w-4" />
            Built for students
          </span>
        </div>
        <h1 className="font-display text-5xl md:text-7xl leading-tight text-foreground max-w-3xl mx-auto">
          Turn messy notes into <em className="text-accent">study gold</em>
        </h1>
        <p className="mt-6 text-lg text-muted-foreground max-w-xl mx-auto leading-relaxed">
          Upload your notes, and our AI will organize them into structured summaries, flashcards, and more — so you can study smarter.
        </p>
        <div className="mt-10 flex items-center justify-center gap-4">
          <Button size="lg" asChild className="text-base px-8">
            <Link to={user ? "/dashboard" : "/auth"}>
              {user ? "Go to Dashboard" : "Start for free"}
            </Link>
          </Button>
        </div>
      </section>

      {/* Features */}
      <section className="container mx-auto px-4 pb-24">
        <div className="grid md:grid-cols-3 gap-6">
          {features.map((f) => (
            <div key={f.title} className="rounded-lg border border-border bg-card p-8 animate-fade-up">
              <f.icon className="h-8 w-8 text-accent mb-4" />
              <h3 className="font-display text-xl text-card-foreground mb-2">{f.title}</h3>
              <p className="text-muted-foreground leading-relaxed">{f.description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border py-8 text-center text-sm text-muted-foreground">
        © {new Date().getFullYear()} StudyForge. Study smarter, not harder.
      </footer>
    </div>
  );
}
