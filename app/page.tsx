'use client'

import { useState, useRef, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Textarea } from '@/components/ui/textarea'
import { ScrollArea } from '@/components/ui/scroll-area'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog'
import { Menu, X, Plus, Upload, Trash2, FileText, Clock, CheckCircle, AlertCircle, Search, ChevronDown } from 'lucide-react'

interface Document {
  id: string
  name: string
  uploadDate: string
  status: 'processing' | 'ready' | 'error'
  size: string
}

interface Citation {
  document_name: string
  section: string
  excerpt: string
  relevance_score: number
}

interface SearchResult {
  result: {
    answer: string
    citations: Citation[]
    sources_count: number
    follow_up_suggestions: string[]
  }
  status: string
  confidence: number
  metadata: {
    processing_time: string
    chunks_searched: number
    chunks_used: number
    timestamp: string
  }
}

interface ChatMessage {
  id: string
  type: 'question' | 'answer'
  content: string
  citations?: Citation[]
  suggestions?: string[]
}

// Sample demo documents
const DEMO_DOCUMENTS: Document[] = [
  {
    id: '1',
    name: 'Q3_Financial_Report.pdf',
    uploadDate: '2024-12-01',
    status: 'ready',
    size: '2.4 MB',
  },
  {
    id: '2',
    name: 'Product_Documentation.pdf',
    uploadDate: '2024-11-28',
    status: 'ready',
    size: '5.1 MB',
  },
  {
    id: '3',
    name: 'Company_Policies.pdf',
    uploadDate: '2024-11-25',
    status: 'ready',
    size: '1.8 MB',
  },
]

// Sample demo chat history
const DEMO_CHAT: ChatMessage[] = [
  {
    id: '1',
    type: 'question',
    content: 'What were the key revenue findings in Q3?',
  },
  {
    id: '2',
    type: 'answer',
    content:
      'According to the Q3 Financial Report, the company achieved a 23% year-over-year revenue growth, reaching $156.8 million [Q3_Financial_Report.pdf, Page 12]. This growth was primarily driven by enterprise clients, which contributed 67% of total revenue [Q3_Financial_Report.pdf, Page 15]. The cloud services segment showed the strongest performance with a 45% increase compared to Q3 of the previous year [Q3_Financial_Report.pdf, Page 18].',
    citations: [
      {
        document_name: 'Q3_Financial_Report.pdf',
        section: 'Page 12',
        excerpt: '...achieved a 23% year-over-year revenue growth, reaching $156.8 million...',
        relevance_score: 0.98,
      },
      {
        document_name: 'Q3_Financial_Report.pdf',
        section: 'Page 15',
        excerpt: '...enterprise clients contributed 67% of total revenue...',
        relevance_score: 0.96,
      },
    ],
    suggestions: [
      'What was the profit margin in Q3?',
      'How did operating expenses change?',
      'What is the sales forecast for Q4?',
    ],
  },
]

export default function HomePage() {
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [documents, setDocuments] = useState<Document[]>(DEMO_DOCUMENTS)
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>(DEMO_CHAT)
  const [searchQuery, setSearchQuery] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [expandedCitations, setExpandedCitations] = useState<Set<string>>(new Set())
  const [showUploadModal, setShowUploadModal] = useState(false)
  const [uploadedFiles, setUploadedFiles] = useState<File[]>([])
  const fileInputRef = useRef<HTMLInputElement>(null)
  const scrollAreaRef = useRef<HTMLDivElement>(null)
  const dragCountRef = useRef(0)

  useEffect(() => {
    if (scrollAreaRef.current) {
      setTimeout(() => {
        const scrollContainer = scrollAreaRef.current?.querySelector('[data-radix-scroll-area-viewport]')
        if (scrollContainer) {
          scrollContainer.scrollTop = scrollContainer.scrollHeight
        }
      }, 100)
    }
  }, [chatHistory])

  const handleSearch = async () => {
    if (!searchQuery.trim()) return

    const userMessage: ChatMessage = {
      id: `msg-${Date.now()}`,
      type: 'question',
      content: searchQuery,
    }

    setChatHistory([...chatHistory, userMessage])
    setSearchQuery('')
    setIsLoading(true)

    try {
      const response = await fetch('/api/agent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: searchQuery,
          agent_id: '69306e7b76a9e921f9488b05',
        }),
      })

      const data = await response.json()

      let answerText = ''
      let citations: Citation[] = []
      let suggestions: string[] = []

      if (data.success && data.response) {
        const parsedResponse = typeof data.response === 'string' ? JSON.parse(data.response) : data.response

        answerText =
          parsedResponse?.result?.answer ||
          (typeof parsedResponse === 'string' ? parsedResponse : JSON.stringify(parsedResponse))
        citations = parsedResponse?.result?.citations || []
        suggestions = parsedResponse?.result?.follow_up_suggestions || []
      }

      const assistantMessage: ChatMessage = {
        id: `msg-${Date.now()}-answer`,
        type: 'answer',
        content: answerText,
        citations: citations,
        suggestions: suggestions,
      }

      setChatHistory((prev) => [...prev, assistantMessage])
    } catch (error) {
      console.error('Search error:', error)
      const errorMessage: ChatMessage = {
        id: `msg-${Date.now()}-error`,
        type: 'answer',
        content: 'An error occurred while searching. Please try again.',
      }
      setChatHistory((prev) => [...prev, errorMessage])
    } finally {
      setIsLoading(false)
    }
  }

  const toggleCitation = (citationIndex: number) => {
    setExpandedCitations((prev) => {
      const newSet = new Set(prev)
      const key = `citation-${citationIndex}`
      if (newSet.has(key)) {
        newSet.delete(key)
      } else {
        newSet.add(key)
      }
      return newSet
    })
  }

  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault()
    dragCountRef.current++
  }

  const handleDragLeave = (e: React.DragEvent) => {
    dragCountRef.current--
  }

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    dragCountRef.current = 0
    const files = Array.from(e.dataTransfer.files).filter((file) => file.type === 'application/pdf')
    setUploadedFiles((prev) => [...prev, ...files])
  }

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || [])
    setUploadedFiles((prev) => [...prev, ...files])
  }

  const removeFile = (index: number) => {
    setUploadedFiles((prev) => prev.filter((_, i) => i !== index))
  }

  const handleUpload = async () => {
    if (uploadedFiles.length === 0) return

    const newDocuments = uploadedFiles.map((file) => ({
      id: `doc-${Date.now()}-${Math.random()}`,
      name: file.name,
      uploadDate: new Date().toISOString().split('T')[0],
      status: 'processing' as const,
      size: `${(file.size / 1024 / 1024).toFixed(1)} MB`,
    }))

    setDocuments((prev) => [...prev, ...newDocuments])
    setUploadedFiles([])
    setShowUploadModal(false)

    setTimeout(() => {
      setDocuments((prev) =>
        prev.map((doc) => (newDocuments.some((nd) => nd.id === doc.id) ? { ...doc, status: 'ready' } : doc))
      )
    }, 2000)
  }

  const handleRemoveDocument = (docId: string) => {
    setDocuments((prev) => prev.filter((doc) => doc.id !== docId))
  }

  const handleClearChat = () => {
    setChatHistory([])
  }

  const handleSuggestedQuestion = (suggestion: string) => {
    setSearchQuery(suggestion)
  }

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'ready':
        return <CheckCircle className="w-4 h-4 text-green-500" />
      case 'processing':
        return <Clock className="w-4 h-4 text-yellow-500 animate-spin" />
      case 'error':
        return <AlertCircle className="w-4 h-4 text-red-500" />
      default:
        return null
    }
  }

  return (
    <div className="flex h-screen bg-white" style={{ backgroundColor: '#f9fafb' }}>
      {/* Sidebar */}
      <div
        className={`${
          sidebarOpen ? 'w-72' : 'w-0'
        } transition-all duration-300 overflow-hidden border-r border-gray-200 bg-white flex flex-col`}
      >
        {/* Sidebar Header */}
        <div className="p-4 border-b border-gray-200">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-gray-900">Documents</h2>
            <Dialog open={showUploadModal} onOpenChange={setShowUploadModal}>
              <DialogTrigger asChild>
                <Button size="sm" variant="ghost" className="h-8 w-8 p-0">
                  <Plus className="w-4 h-4" />
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-md">
                <DialogHeader>
                  <DialogTitle>Upload Documents</DialogTitle>
                  <DialogDescription>Add PDF files to your knowledge base. Max 50MB per file.</DialogDescription>
                </DialogHeader>

                <div className="space-y-4">
                  <div
                    onDragEnter={handleDragEnter}
                    onDragLeave={handleDragLeave}
                    onDragOver={handleDragOver}
                    onDrop={handleDrop}
                    className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center cursor-pointer hover:border-purple-500 hover:bg-purple-50 transition-colors"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Upload className="w-8 h-8 text-gray-400 mx-auto mb-2" />
                    <p className="text-sm font-medium text-gray-700">Drag and drop PDFs here</p>
                    <p className="text-xs text-gray-500 mt-1">or click to browse</p>
                  </div>

                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    accept=".pdf"
                    onChange={handleFileSelect}
                    className="hidden"
                  />

                  {uploadedFiles.length > 0 && (
                    <div className="space-y-2 max-h-48 overflow-y-auto">
                      {uploadedFiles.map((file, idx) => (
                        <div key={idx} className="flex items-center justify-between bg-gray-50 p-2 rounded text-sm">
                          <div className="flex items-center gap-2 flex-1 min-w-0">
                            <FileText className="w-4 h-4 text-gray-500 flex-shrink-0" />
                            <span className="text-gray-700 truncate">{file.name}</span>
                          </div>
                          <button
                            onClick={() => removeFile(idx)}
                            className="text-gray-500 hover:text-red-500 flex-shrink-0"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex gap-2">
                    <Button variant="outline" onClick={() => setShowUploadModal(false)} className="flex-1">
                      Cancel
                    </Button>
                    <Button
                      onClick={handleUpload}
                      disabled={uploadedFiles.length === 0}
                      className="flex-1 bg-purple-600 hover:bg-purple-700 text-white"
                    >
                      Upload & Process
                    </Button>
                  </div>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </div>

        {/* Document List */}
        <ScrollArea className="flex-1">
          <div className="p-4 space-y-2">
            {documents.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                <FileText className="w-8 h-8 mx-auto mb-2 opacity-50" />
                <p className="text-sm">No documents yet</p>
              </div>
            ) : (
              documents.map((doc) => (
                <div key={doc.id} className="group flex items-start gap-3 p-3 rounded-lg hover:bg-gray-50 transition-colors">
                  <FileText className="w-4 h-4 text-gray-600 mt-1 flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 truncate">{doc.name}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <p className="text-xs text-gray-500">{doc.uploadDate}</p>
                      {getStatusIcon(doc.status)}
                    </div>
                    <p className="text-xs text-gray-400 mt-1">{doc.size}</p>
                  </div>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <button className="opacity-0 group-hover:opacity-100 text-gray-500 hover:text-red-500 transition-all flex-shrink-0">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogTitle>Remove Document</AlertDialogTitle>
                      <AlertDialogDescription>
                        Are you sure you want to remove "{doc.name}"? This action cannot be undone.
                      </AlertDialogDescription>
                      <div className="flex gap-2 justify-end">
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction onClick={() => handleRemoveDocument(doc.id)} className="bg-red-600 hover:bg-red-700">
                          Remove
                        </AlertDialogAction>
                      </div>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              ))
            )}
          </div>
        </ScrollArea>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col bg-white">
        {/* Header */}
        <div className="border-b border-gray-200 bg-white px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
            >
              {sidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <h1 className="text-2xl font-bold text-gray-900">Document Search Assistant</h1>
          </div>
        </div>

        {/* Chat Area */}
        {chatHistory.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center p-6">
            <Search className="w-12 h-12 text-gray-300 mb-4" />
            <h2 className="text-xl font-semibold text-gray-900 mb-2">Ask anything about your documents</h2>
            <p className="text-gray-500 text-center mb-8 max-w-md">
              Upload documents to get started, then use natural language to search and explore your knowledge base.
            </p>
            {documents.length === 0 && (
              <Dialog open={showUploadModal} onOpenChange={setShowUploadModal}>
                <DialogTrigger asChild>
                  <Button className="bg-purple-600 hover:bg-purple-700 text-white">
                    <Upload className="w-4 h-4 mr-2" />
                    Upload Your First Document
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-md">
                  <DialogHeader>
                    <DialogTitle>Upload Documents</DialogTitle>
                    <DialogDescription>Add PDF files to your knowledge base. Max 50MB per file.</DialogDescription>
                  </DialogHeader>

                  <div className="space-y-4">
                    <div
                      onDragEnter={handleDragEnter}
                      onDragLeave={handleDragLeave}
                      onDragOver={handleDragOver}
                      onDrop={handleDrop}
                      className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center cursor-pointer hover:border-purple-500 hover:bg-purple-50 transition-colors"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <Upload className="w-8 h-8 text-gray-400 mx-auto mb-2" />
                      <p className="text-sm font-medium text-gray-700">Drag and drop PDFs here</p>
                      <p className="text-xs text-gray-500 mt-1">or click to browse</p>
                    </div>

                    <input
                      ref={fileInputRef}
                      type="file"
                      multiple
                      accept=".pdf"
                      onChange={handleFileSelect}
                      className="hidden"
                    />

                    {uploadedFiles.length > 0 && (
                      <div className="space-y-2 max-h-48 overflow-y-auto">
                        {uploadedFiles.map((file, idx) => (
                          <div key={idx} className="flex items-center justify-between bg-gray-50 p-2 rounded text-sm">
                            <div className="flex items-center gap-2 flex-1 min-w-0">
                              <FileText className="w-4 h-4 text-gray-500 flex-shrink-0" />
                              <span className="text-gray-700 truncate">{file.name}</span>
                            </div>
                            <button
                              onClick={() => removeFile(idx)}
                              className="text-gray-500 hover:text-red-500 flex-shrink-0"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="flex gap-2">
                      <Button variant="outline" onClick={() => setShowUploadModal(false)} className="flex-1">
                        Cancel
                      </Button>
                      <Button
                        onClick={handleUpload}
                        disabled={uploadedFiles.length === 0}
                        className="flex-1 bg-purple-600 hover:bg-purple-700 text-white"
                      >
                        Upload & Process
                      </Button>
                    </div>
                  </div>
                </DialogContent>
              </Dialog>
            )}
          </div>
        ) : (
          <ScrollArea ref={scrollAreaRef} className="flex-1 p-6">
            <div className="max-w-3xl mx-auto space-y-4">
              {chatHistory.map((message) => (
                <div key={message.id}>
                  {message.type === 'question' ? (
                    <div className="flex justify-end">
                      <div className="bg-purple-600 text-white rounded-lg p-4 max-w-xs lg:max-w-md">
                        <p className="text-sm">{message.content}</p>
                      </div>
                    </div>
                  ) : (
                    <div className="flex justify-start">
                      <div className="bg-gray-100 text-gray-900 rounded-lg p-4 max-w-2xl space-y-3">
                        <p className="text-sm leading-relaxed">{message.content}</p>

                        {message.citations && message.citations.length > 0 && (
                          <div className="space-y-2 pt-2 border-t border-gray-200">
                            <p className="text-xs font-semibold text-gray-600">Sources:</p>
                            <div className="flex flex-wrap gap-2">
                              {message.citations.map((citation, idx) => (
                                <div key={idx}>
                                  <button
                                    onClick={() => toggleCitation(idx)}
                                    className="inline-flex items-center gap-1 bg-white border border-gray-300 rounded px-2 py-1 text-xs text-gray-700 hover:bg-gray-50 transition-colors"
                                  >
                                    <FileText className="w-3 h-3" />
                                    <span>{citation.document_name}</span>
                                    <ChevronDown
                                      className={`w-3 h-3 transition-transform ${
                                        expandedCitations.has(`citation-${idx}`) ? 'rotate-180' : ''
                                      }`}
                                    />
                                  </button>

                                  {expandedCitations.has(`citation-${idx}`) && (
                                    <div className="mt-2 bg-white border border-gray-200 rounded p-2 text-xs text-gray-600">
                                      <p className="font-medium text-gray-700 mb-1">{citation.section}</p>
                                      <p className="italic">"{citation.excerpt}"</p>
                                      <p className="text-gray-500 mt-1">
                                        Relevance: {(citation.relevance_score * 100).toFixed(0)}%
                                      </p>
                                    </div>
                                  )}
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {message.suggestions && message.suggestions.length > 0 && (
                          <div className="space-y-2 pt-2 border-t border-gray-200">
                            <p className="text-xs font-semibold text-gray-600">Follow-up questions:</p>
                            <div className="space-y-1">
                              {message.suggestions.map((suggestion, idx) => (
                                <button
                                  key={idx}
                                  onClick={() => handleSuggestedQuestion(suggestion)}
                                  className="block w-full text-left text-xs text-purple-600 hover:text-purple-700 hover:underline transition-colors py-1"
                                >
                                  {suggestion}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              ))}

              {isLoading && (
                <div className="flex justify-start">
                  <div className="bg-gray-100 rounded-lg p-4">
                    <div className="flex gap-2">
                      <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></div>
                      <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                      <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.4s' }}></div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </ScrollArea>
        )}

        {/* Search Input */}
        <div className="border-t border-gray-200 bg-white p-6">
          <div className="max-w-3xl mx-auto space-y-3">
            <div className="flex gap-3">
              <Textarea
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey && !isLoading) {
                    e.preventDefault()
                    handleSearch()
                  }
                }}
                placeholder="Ask anything about your documents..."
                className="resize-none min-h-[44px]"
                disabled={documents.length === 0}
              />
              <Button
                onClick={handleSearch}
                disabled={!searchQuery.trim() || isLoading || documents.length === 0}
                className="bg-purple-600 hover:bg-purple-700 text-white h-[44px]"
              >
                <Search className="w-4 h-4" />
              </Button>
            </div>

            {documents.length > 0 && chatHistory.length > 0 && (
              <div className="flex justify-between items-center">
                <p className="text-xs text-gray-500">{documents.length} document(s) in knowledge base</p>
                <Button
                  onClick={handleClearChat}
                  variant="outline"
                  size="sm"
                  className="text-xs text-gray-600 hover:text-gray-900"
                >
                  Clear Chat
                </Button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
