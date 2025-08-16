"use client"

import type React from "react"

import { useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Badge } from "@/components/ui/badge"
import { Loader2, FileText, Sparkles, Mail, Upload, Edit3, Save, X, Send } from "lucide-react"
import { useToast } from "@/hooks/use-toast"

export default function MeetingNotesApp() {
  const [transcript, setTranscript] = useState("")
  const [customPrompt, setCustomPrompt] = useState("")
  const [summary, setSummary] = useState("")
  const [isGenerating, setIsGenerating] = useState(false)
  const [isSending, setIsSending] = useState(false)
  const [emailRecipients, setEmailRecipients] = useState("")
  const [selectedProvider, setSelectedProvider] = useState<"groq" | "gemini">("groq")
  const [activeTab, setActiveTab] = useState("input")
  const [isEditing, setIsEditing] = useState(false)
  const [editedSummary, setEditedSummary] = useState("")
  const [isProcessingFile, setIsProcessingFile] = useState(false)
  const { toast } = useToast()

  const predefinedPrompts = [
    "Summarize in bullet points for executives",
    "Highlight only action items and deadlines",
    "Create a detailed technical summary",
    "Extract key decisions and next steps",
    "Generate meeting minutes format",
  ]

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return

    const allowedTypes = [
      "text/plain",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    ]

    if (!allowedTypes.includes(file.type)) {
      let errorMessage = "Please upload a TXT, DOC, or DOCX file"
      
      if (file.type === "application/pdf") {
        errorMessage = "PDF support is temporarily unavailable. Please convert to DOCX or copy/paste the text directly."
      }
      
      toast({
        title: "File type not supported",
        description: errorMessage,
        variant: "destructive",
      })
      return
    }

    try {
      let extractedText = ""

      if (file.type === "text/plain") {
        // Handle text files
        const reader = new FileReader()
        reader.onload = (e) => {
          setTranscript(e.target?.result as string)
          toast({
            title: "File loaded successfully!",
            description: `Loaded ${file.name}`,
          })
        }
        reader.readAsText(file)
        return
      } else {
        // Handle PDF and DOC files by sending to server for processing
        setIsProcessingFile(true)
        const formData = new FormData()
        formData.append('file', file)

        toast({
          title: "Processing document...",
          description: "Extracting text from your document, please wait",
        })

        const response = await fetch('/api/extract-text', {
          method: 'POST',
          body: formData,
        })

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({ error: 'Unknown server error' }))
          throw new Error(errorData.error || `Server error: ${response.status} ${response.statusText}`)
        }

        const result = await response.json()
        extractedText = result.text

        if (!extractedText || !extractedText.trim()) {
          throw new Error('No text could be extracted from the file. The document might be empty, image-only, or corrupted.')
        }

        setTranscript(extractedText)
        toast({
          title: "File processed successfully!",
          description: `Extracted ${extractedText.length} characters from ${file.name}`,
        })
      }
    } catch (error) {
      console.error('File processing error:', error)
      toast({
        title: "File processing failed",
        description: error instanceof Error ? error.message : "Could not process the file",
        variant: "destructive",
      })
    } finally {
      setIsProcessingFile(false)
    }
  }

  const generateSummary = async () => {
    if (!transcript.trim()) {
      toast({
        title: "Missing transcript",
        description: "Please provide a transcript to summarize",
        variant: "destructive",
      })
      return
    }

    setIsGenerating(true)
    console.log("[v0] Starting summary generation with:", {
      provider: selectedProvider,
      transcriptLength: transcript.length,
    })

    try {
      const response = await fetch("/api/generate-summary", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          transcript,
          prompt: customPrompt || "Summarize this meeting transcript in a clear and organized way",
          provider: selectedProvider,
        }),
      })

      console.log("[v0] API response status:", response.status)

      if (!response.ok) {
        const errorData = await response.json()
        console.log("[v0] API error:", errorData)
        throw new Error(errorData.error || "Failed to generate summary")
      }

      const data = await response.json()
      console.log("[v0] Summary received, length:", data.summary?.length)
      setSummary(data.summary)
      setEditedSummary(data.summary)
      setActiveTab("summary") // Auto-navigate to Summary tab
      toast({
        title: "Summary generated!",
        description: `Successfully generated using ${selectedProvider.toUpperCase()}`,
      })
    } catch (error) {
      console.error("[v0] Generation error:", error)
      toast({
        title: "Generation failed",
        description: error instanceof Error ? error.message : "Failed to generate summary. Please try again.",
        variant: "destructive",
      })
    } finally {
      setIsGenerating(false)
    }
  }

  const sendEmail = async () => {
    if (!summary.trim() || !emailRecipients.trim()) {
      toast({
        title: "Missing information",
        description: "Please provide both summary and email recipients",
        variant: "destructive",
      })
      return
    }

    setIsSending(true)

    const recipients = emailRecipients
      .split(",")
      .map((email) => email.trim())
      .filter((email) => email && email.includes("@"))

    if (recipients.length === 0) {
      toast({
        title: "Invalid email addresses",
        description: "Please provide valid email addresses separated by commas",
        variant: "destructive",
      })
      setIsSending(false)
      return
    }

    console.log("[v0] Starting Gmail SMTP email send with:", {
      summaryLength: summary.length,
      recipients: recipients,
      recipientCount: recipients.length,
    })

    try {
      const response = await fetch("/api/send-email-gmail", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          summary,
          recipients,
          subject: `Meeting Summary - ${new Date().toLocaleDateString()}`,
        }),
      })

      console.log("[v0] Email API response status:", response.status)

      if (!response.ok) {
        const errorData = await response.json()
        console.log("[v0] Email API error:", errorData)
        throw new Error(errorData.error || "Failed to send email")
      }

      const data = await response.json()
      console.log("[v0] Email sent successfully:", data)

      toast({
        title: "Emails sent successfully!",
        description: `Summary sent to ${recipients.length} recipient(s) via Gmail`,
      })

      setEmailRecipients("")
    } catch (error) {
      console.error("[v0] Gmail SMTP error details:", error)
      
      let errorMessage = "Failed to send email. Please check your Gmail configuration."
      
      if (error instanceof Error) {
        errorMessage = error.message
      }
      
      toast({
        title: "Email failed",
        description: errorMessage,
        variant: "destructive",
      })
    } finally {
      setIsSending(false)
    }
  }

  const handleEdit = () => {
    setIsEditing(true)
    setEditedSummary(summary)
  }

  const handleSave = () => {
    setSummary(editedSummary)
    setIsEditing(false)
    toast({
      title: "Summary saved!",
      description: "Your changes have been saved successfully.",
    })
  }

  const handleCancelEdit = () => {
    setEditedSummary(summary)
    setIsEditing(false)
  }

  const handleShare = () => {
    setActiveTab("share")
  }

  return (
    <div className="container mx-auto p-6 max-w-4xl">
      <div className="mb-8 text-center">
        <h1 className="text-3xl font-bold mb-2">AI Meeting Notes Summarizer</h1>
        <p className="text-muted-foreground">Upload transcripts, customize prompts, and share AI-generated summaries</p>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="input" className="flex items-center gap-2">
            <Upload className="w-4 h-4" />
            Input
          </TabsTrigger>
          <TabsTrigger value="summary" className="flex items-center gap-2">
            <Sparkles className="w-4 h-4" />
            Summary
          </TabsTrigger>
          <TabsTrigger value="share" className="flex items-center gap-2">
            <Mail className="w-4 h-4" />
            Share
          </TabsTrigger>
        </TabsList>

        <TabsContent value="input" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="w-5 h-5" />
                Meeting Transcript
              </CardTitle>
              <CardDescription>Upload a document or paste your meeting transcript below</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="file-upload">Upload Transcript File</Label>
                <div className="relative">
                  <Input 
                    id="file-upload" 
                    type="file" 
                    accept=".txt,.doc,.docx,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document" 
                    onChange={handleFileUpload} 
                    className="mt-1" 
                    disabled={isProcessingFile}
                  />
                  {isProcessingFile && (
                    <div className="absolute right-3 top-1/2 transform -translate-y-1/2 mt-1">
                      <Loader2 className="w-4 h-4 animate-spin" />
                    </div>
                  )}
                </div>
                <p className="text-sm text-muted-foreground mt-1">
                  {isProcessingFile 
                    ? "Processing document, please wait..." 
                    : "Supports: TXT, DOC, DOCX files (max 10MB). PDF support coming soon!"
                  }
                </p>
              </div>

              <div>
                <Label htmlFor="transcript">Or Paste Transcript</Label>
                <Textarea
                  id="transcript"
                  placeholder={transcript ? "Meeting transcript loaded from file" : "Paste your meeting transcript here..."}
                  value={transcript}
                  onChange={(e) => setTranscript(e.target.value)}
                  className="min-h-[200px] mt-1"
                  disabled={isProcessingFile}
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>AI Provider & Custom Instructions</CardTitle>
              <CardDescription>Choose your AI provider and customize the summarization prompt</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label>AI Provider</Label>
                <div className="flex gap-2 mt-1">
                  <Button
                    variant={selectedProvider === "groq" ? "default" : "outline"}
                    onClick={() => setSelectedProvider("groq")}
                    size="sm"
                  >
                    GROQ
                  </Button>
                  <Button
                    variant={selectedProvider === "gemini" ? "default" : "outline"}
                    onClick={() => setSelectedProvider("gemini")}
                    size="sm"
                  >
                    Gemini
                  </Button>
                </div>
              </div>

              <div>
                <Label>Quick Prompts</Label>
                <div className="flex flex-wrap gap-2 mt-1">
                  {predefinedPrompts.map((prompt, index) => (
                    <Badge
                      key={index}
                      variant="outline"
                      className="cursor-pointer hover:bg-accent"
                      onClick={() => setCustomPrompt(prompt)}
                    >
                      {prompt}
                    </Badge>
                  ))}
                </div>
              </div>

              <div>
                <Label htmlFor="custom-prompt">Custom Prompt</Label>
                <Textarea
                  id="custom-prompt"
                  placeholder="Enter custom instructions for the AI (e.g., 'Summarize in bullet points for executives')"
                  value={customPrompt}
                  onChange={(e) => setCustomPrompt(e.target.value)}
                  className="mt-1"
                />
              </div>

              <Button onClick={generateSummary} disabled={isGenerating || isProcessingFile || !transcript.trim()} className="w-full">
                {isGenerating ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Generating Summary...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 mr-2" />
                    Generate Summary
                  </>
                )}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="summary">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <Sparkles className="w-5 h-5" />
                  Generated Summary
                </span>
                {summary && !isEditing && (
                  <div className="flex gap-2">
                    <Button onClick={handleEdit} variant="outline" size="sm">
                      <Edit3 className="w-4 h-4 mr-2" />
                      Edit
                    </Button>
                    <Button onClick={handleShare} size="sm">
                      <Send className="w-4 h-4 mr-2" />
                      Share
                    </Button>
                  </div>
                )}
                {isEditing && (
                  <div className="flex gap-2">
                    <Button onClick={handleSave} size="sm">
                      <Save className="w-4 h-4 mr-2" />
                      Save
                    </Button>
                    <Button onClick={handleCancelEdit} variant="outline" size="sm">
                      <X className="w-4 h-4 mr-2" />
                      Cancel
                    </Button>
                  </div>
                )}
              </CardTitle>
              <CardDescription>
                {isEditing 
                  ? "Edit your summary and save changes" 
                  : "Review your AI-generated summary and share when ready"
                }
              </CardDescription>
            </CardHeader>
            <CardContent>
              {summary ? (
                <div className="space-y-4">
                  <Textarea
                    value={isEditing ? editedSummary : summary}
                    onChange={(e) => setEditedSummary(e.target.value)}
                    className="min-h-[300px]"
                    placeholder="Your generated summary will appear here..."
                    readOnly={!isEditing}
                  />
                  {!isEditing && (
                    <div className="flex justify-end">
                      <Button onClick={handleShare} className="w-full sm:w-auto">
                        <Send className="w-4 h-4 mr-2" />
                        Share via Email
                      </Button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-center py-12 text-muted-foreground">
                  <Sparkles className="w-12 h-12 mx-auto mb-4 opacity-50" />
                  <p>No summary generated yet. Go to the Input tab to create one.</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="share">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Mail className="w-5 h-5" />
                Share Summary
              </CardTitle>
              <CardDescription>Send the summary via email to recipients</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="recipients">Email Recipients</Label>
                <Input
                  id="recipients"
                  placeholder="Enter email addresses separated by commas"
                  value={emailRecipients}
                  onChange={(e) => setEmailRecipients(e.target.value)}
                  className="mt-1"
                />
              </div>

              <div>
                <Label>Summary Preview</Label>
                <div className="mt-1 p-3 bg-muted rounded-md max-h-32 overflow-y-auto">
                  {summary ? (
                    <p className="text-sm whitespace-pre-wrap">{summary}</p>
                  ) : (
                    <p className="text-sm text-muted-foreground">No summary to share yet</p>
                  )}
                </div>
              </div>

              <Button
                onClick={sendEmail}
                disabled={isSending || !summary.trim() || !emailRecipients.trim()}
                className="w-full"
              >
                {isSending ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Sending Email...
                  </>
                ) : (
                  <>
                    <Mail className="w-4 h-4 mr-2" />
                    Send Email
                  </>
                )}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
