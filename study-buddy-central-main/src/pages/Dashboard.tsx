import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import Navbar from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import { Plus, FileText, Clock, CheckCircle, AlertCircle } from "lucide-react";

interface Note {
  id: string;
  title: string;
  status: string;
  created_at: string;
}

const statusConfig: Record<string, { icon: typeof Clock; label: string; className: string }> = {
  pending: { icon: Clock, label: "Pending", className: "text-muted-foreground" },
  processing: { icon: Clock, label: "Processing", className: "text-accent" },
  completed: { icon: CheckCircle, label: "Ready", className: "text-success" },
  failed: { icon: AlertCircle, label: "Failed", className: "text-destructive" },
};

export default function Dashboard() {
  const { user } = useAuth();
  const [notes, setNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    supabase
      .from("notes")
      .select("id, title, status, created_at")
      .order("created_at", { ascending: false })
      .then(({ data }) => {
        setNotes(data || []);
        setLoading(false);
      });
  }, [user]);

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="container mx-auto px-4 py-10">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="font-display text-3xl text-foreground">Your Notes</h1>
            <p className="text-muted-foreground mt-1">Upload notes and generate study material</p>
          </div>
          <Button asChild>
            <Link to="/upload">
              <Plus className="h-4 w-4 mr-2" />
              Upload Notes
            </Link>
          </Button>
        </div>

        {loading ? (
          <div className="flex justify-center py-20">
            <div className="animate-spin rounded-full h-8 w-8 border-2 border-primary border-t-transparent" />
          </div>
        ) : notes.length === 0 ? (
          <div className="text-center py-20 border border-dashed border-border rounded-lg">
            <FileText className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <h2 className="font-display text-xl text-foreground mb-2">No notes yet</h2>
            <p className="text-muted-foreground mb-6">Upload your first set of notes to get started</p>
            <Button asChild>
              <Link to="/upload">Upload Notes</Link>
            </Button>
          </div>
        ) : (
          <div className="grid gap-4">
            {notes.map((note) => {
              const status = statusConfig[note.status] || statusConfig.pending;
              const StatusIcon = status.icon;
              return (
                <Link
                  key={note.id}
                  to={note.status === "completed" ? `/results/${note.id}` : "#"}
                  className="flex items-center justify-between p-5 rounded-lg border border-border bg-card hover:bg-secondary/50 transition-colors"
                >
                  <div className="flex items-center gap-4">
                    <FileText className="h-5 w-5 text-muted-foreground" />
                    <div>
                      <h3 className="font-medium text-card-foreground">{note.title}</h3>
                      <p className="text-sm text-muted-foreground">
                        {new Date(note.created_at).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                  <span className={`flex items-center gap-1.5 text-sm ${status.className}`}>
                    <StatusIcon className="h-4 w-4" />
                    {status.label}
                  </span>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
