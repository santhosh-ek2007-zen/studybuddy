import { useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import Navbar from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { Upload as UploadIcon, FileText, X, Loader2 } from "lucide-react";
import * as pdfjsLib from "pdfjs-dist";
import JSZip from "jszip";

// Set worker
pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`;

export default function Upload() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [extracting, setExtracting] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const extractPdfText = async (file: File): Promise<string> => {
    const arrayBuffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    let fullText = "";
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      const pageText = content.items.map((item: any) => item.str).join(" ");
      fullText += pageText + "\n\n";
    }
    return fullText;
  };

  const extractPptxText = async (file: File): Promise<string> => {
    const arrayBuffer = await file.arrayBuffer();
    const zip = await JSZip.loadAsync(arrayBuffer);
    let fullText = "";
    const slideFiles = Object.keys(zip.files)
      .filter((name) => /^ppt\/slides\/slide\d+\.xml$/.test(name))
      .sort((a, b) => {
        const numA = parseInt(a.match(/slide(\d+)/)?.[1] || "0");
        const numB = parseInt(b.match(/slide(\d+)/)?.[1] || "0");
        return numA - numB;
      });

    for (const slidePath of slideFiles) {
      const xml = await zip.files[slidePath].async("string");
      const texts = xml.match(/<a:t>([\s\S]*?)<\/a:t>/g);
      if (texts) {
        const slideText = texts.map((t) => t.replace(/<\/?a:t>/g, "")).join(" ");
        fullText += slideText + "\n\n";
      }
    }
    return fullText;
  };

  const handleFileChange = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files || []);
    if (selected.length === 0) return;
    setFiles(selected);
    setExtracting(true);

    try {
      let combinedText = text;
      for (const file of selected) {
        if (file.type === "application/pdf") {
          const pdfText = await extractPdfText(file);
          combinedText += (combinedText ? "\n\n---\n\n" : "") + pdfText;
        } else if (
          file.name.endsWith(".pptx") ||
          file.name.endsWith(".ppt") ||
          file.type === "application/vnd.openxmlformats-officedocument.presentationml.presentation" ||
          file.type === "application/vnd.ms-powerpoint"
        ) {
          const pptText = await extractPptxText(file);
          combinedText += (combinedText ? "\n\n---\n\n" : "") + pptText;
        } else {
          const fileText = await file.text();
          combinedText += (combinedText ? "\n\n---\n\n" : "") + fileText;
        }
      }
      setText(combinedText);
      if (!title && selected.length > 0) {
        setTitle(selected[0].name.replace(/\.[^/.]+$/, ""));
      }
    } catch (err) {
      toast({ title: "Error reading file", description: "Could not extract text from the file.", variant: "destructive" });
    } finally {
      setExtracting(false);
    }
  }, [text, title, toast]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) {
      toast({ title: "No content", description: "Please add some text or upload a file.", variant: "destructive" });
      return;
    }
    if (!user) return;
    setSubmitting(true);

    try {
      // Insert note
      const { data: note, error: insertError } = await supabase
        .from("notes")
        .insert({ title: title || "Untitled Notes", raw_text: text, user_id: user.id })
        .select()
        .single();

      if (insertError) throw insertError;

      // Call AI edge function
      const { error: fnError } = await supabase.functions.invoke("process-notes", {
        body: { noteId: note.id, text },
      });

      if (fnError) throw fnError;

      toast({ title: "Notes submitted!", description: "AI is processing your notes. Check back shortly." });
      navigate("/dashboard");
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="container mx-auto px-4 py-10 max-w-2xl">
        <h1 className="font-display text-3xl text-foreground mb-2">Upload Notes</h1>
        <p className="text-muted-foreground mb-8">Paste your notes or upload PDF/PPT/text files</p>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <Label htmlFor="title">Title</Label>
            <Input
              id="title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Organic Chemistry Chapter 5"
            />
          </div>

          {/* File upload zone */}
          <div>
            <Label>Upload Files</Label>
            <label className="mt-2 flex flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-border bg-card p-8 cursor-pointer hover:bg-secondary/50 transition-colors">
              <UploadIcon className="h-8 w-8 text-muted-foreground" />
              <span className="text-sm text-muted-foreground">
                {extracting ? "Extracting text..." : "Click to upload PDF, PPT, or text files"}
              </span>
              <input
                type="file"
                className="hidden"
                accept=".pdf,.txt,.md,.pptx,.ppt"
                multiple
                onChange={handleFileChange}
              />
            </label>
            {files.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {files.map((f, i) => (
                  <span key={i} className="inline-flex items-center gap-1.5 rounded-md bg-secondary px-3 py-1 text-sm text-secondary-foreground">
                    <FileText className="h-3.5 w-3.5" />
                    {f.name}
                    <button type="button" onClick={() => setFiles(files.filter((_, j) => j !== i))}>
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          <div>
            <Label htmlFor="notes">Notes Content</Label>
            <Textarea
              id="notes"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Paste your notes here..."
              className="min-h-[200px] font-mono text-sm"
            />
            <p className="text-xs text-muted-foreground mt-1">
              {text.length} characters
            </p>
          </div>

          <Button type="submit" className="w-full" disabled={submitting || !text.trim()}>
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Processing...
              </>
            ) : (
              "Generate Study Material"
            )}
          </Button>
        </form>
      </div>
    </div>
  );
}
