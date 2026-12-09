"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import MarkdownMessage from "@/components/MarkdownMessage";
import FlashcardDeckModal from "@/components/FlashcardDeckModal";
import {
  getBackendUrl,
  v1DeleteConversation,
  v1GetConversation,
  v1GetMe,
  v1GetUsage,
  v1ListConversations,
  v1Login,
  v1Register,
  v1RenameConversation,
  v1SendFeedback,
  type V1Usage,
  type V1User,
} from "@/lib/api-client";
import {
  ArrowLeft,
  ArrowUp,
  Bookmark,
  Bot,
  Check,
  Copy,
  Cpu,
  Download,
  KeyRound,
  Layers,
  LogIn,
  LogOut,
  Menu,
  MessageSquarePlus,
  Mic,
  MicOff,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  Paperclip,
  Pencil,
  Plus,
  Printer,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Square,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  User,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";

type ProviderId =
  | "groq"
  | "gemini"
  | "cerebras"
  | "openrouter"
  | "mistral"
  | "nvidia"
  | "huggingface"
  | "cohere"
  | "zhipu"
  | "opencode"
  | "requesty"
  | "sealion"
  | "navyai"
  | "longcat"
  | "orcarouter"
  | "cloudflare"
  | "openai"
  | "deepseek"
  | "xai"
  | "together"
  | "custom";
type RightTab = "skills" | "params" | "keys" | "models" | "bookmarks";

interface StoredKey {
  id: string;
  provider: ProviderId;
  apiKey: string;
  label: string;
  baseUrl?: string;
  model?: string;
  groupLabel?: string;
  enabled?: boolean;
}

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  meta?: string;
}

interface Conversation {
  id: string;
  title: string;
  messages: Message[];
  updatedAt: number;
}

interface SavedBookmark {
  id: string;
  title: string;
  content: string;
  savedAt: number;
}

const KEYS_STORAGE = "chatrix_key_pool_v1";
const CHATS_STORAGE = "chatrix_chats_v1";
const BOOKMARKS_STORAGE = "chatrix_bookmarks_v1";
const AUTH_TOKEN_STORAGE = "chatrix_auth_token_v1";

const QUICK_CHIPS = [
  {
    label: "Explain Concept",
    task: "study",
    prompt: "Explain Deadlock in Operating Systems with the 4 Coffman conditions and a simple real-world example for a 5-mark exam answer.",
  },
  {
    label: "YouTube & Courses",
    task: "study",
    prompt: "Recommend the best free YouTube playlists and courses for Data Structures & Algorithms with topic order.",
  },
  {
    label: "Exam Flashcards",
    task: "study",
    prompt: "Create 6 active-recall flashcards (Question -> Concise Answer) on DBMS Normalization (1NF, 2NF, 3NF, BCNF).",
  },
  {
    label: "Student ID Perks",
    task: "auto",
    prompt: "List the top free developer tools, cloud credits, and software I can unlock with my college Student ID / .edu email.",
  },
  {
    label: "Debug Lab Code",
    task: "code",
    prompt: "Help me debug a C/Python lab program: paste your code and error message and I will fix it step by step.",
  },
];

const STUDY_SKILLS = [
  {
    id: "tutor",
    name: "Study Concept Tutor",
    desc: "2-mark, 5-mark, and 10-mark exam answers with examples.",
    instruction: "Act as a university tutor. Structure answers with Definition, Key Points, Example, and Exam Summary.",
    starter: "Teach me Dijkstra's shortest path algorithm with a step-by-step dry run.",
  },
  {
    id: "flashcards",
    name: "Exam Quiz & Flashcards",
    desc: "Active recall Q&A cards and MCQs from any topic.",
    instruction: "Generate concise active-recall flashcards and MCQs with answers hidden below.",
    starter: "Generate 5 university-level MCQs on Computer Networks TCP vs UDP with explanations.",
  },
  {
    id: "debugger",
    name: "Code & Lab Debugger",
    desc: "Find bugs, fix syntax/logic, and explain complexity.",
    instruction: "Act as a lab instructor. Identify root cause, provide corrected code, and state time/space complexity.",
    starter: "Explain why binary search fails on unsorted arrays and show an iterative Python template.",
  },
  {
    id: "paper",
    name: "Research Paper Reader",
    desc: "Summarize abstract, method, results, and limitations.",
    instruction: "Break down academic papers into Problem, Methodology, Key Findings, and Limitations.",
    starter: "Summarize the key idea of the 'Attention Is All You Need' Transformer paper for an undergrad.",
  },
  {
    id: "youtube",
    name: "YouTube & Course Finder",
    desc: "Curated free playlists and structured study roadmaps.",
    instruction: "Recommend specific free YouTube channels, playlists, and MOOCs with a week-by-week order.",
    starter: "Give me a 4-week free YouTube + course roadmap to master SQL & DBMS.",
  },
  {
    id: "perks",
    name: "Student ID Perks",
    desc: "Free GitHub Pro, JetBrains, Figma, and cloud credits.",
    instruction: "Provide verified student discount and free developer pack eligibility steps.",
    starter: "How do I claim the GitHub Student Developer Pack and JetBrains Education license?",
  },
  {
    id: "pyq",
    name: "Syllabus & PYQ Analyzer",
    desc: "Spot high-weightage exam units and repeated questions.",
    instruction: "Analyze syllabus units or past questions to prioritize high-weightage exam topics.",
    starter: "List the highest-weightage topics in Operating Systems semester exams.",
  },
];

const STUDENT_PERKS_BUILT_IN = `### Top Free Student ID & .edu Perks (Verified Guide)

1. **GitHub Student Developer Pack** — Free GitHub Pro, Copilot Pro, Namecheap/Name.com domain, DigitalOcean \$200 credit, MongoDB Atlas credits, and JetBrains IDEs.
2. **JetBrains Education** — Free IntelliJ IDEA Ultimate, PyCharm Pro, CLion, and WebStorm with your university email or student ID card.
3. **Figma Education** — Free Figma Professional plan for UI/UX design & FigJam boards.
4. **Notion Education (Plus)** — Unlimited blocks and team collaboration for class notes & lab records.
5. **Cloud Credits** — Microsoft Azure for Students (\$100 credit, no card required), AWS Educate, and Google Cloud Skills Boost.
6. **Canva for Education / Perplexity / Cursor** — Check student verification portals using your official college ID card.

*Tip: Open the **API Key Pool** tab on the right to add a free Groq or Gemini key for unlimited custom Q&A.*`;

const PROVIDER_LINKS: Record<
  ProviderId,
  { name: string; url: string; placeholder: string; context: string; models: string }
> = {
  groq: {
    name: "Groq (Fastest Free)",
    url: "https://console.groq.com/keys",
    placeholder: "gsk_...",
    context: "128k",
    models: "llama-3.3-70b-versatile · llama-3.1-8b-instant",
  },
  gemini: {
    name: "Google Gemini",
    url: "https://aistudio.google.com/apikey",
    placeholder: "AIza...",
    context: "1M",
    models: "gemini-2.5-flash · gemini-2.5-pro",
  },
  cerebras: {
    name: "Cerebras",
    url: "https://cloud.cerebras.ai/",
    placeholder: "csk-...",
    context: "128k",
    models: "llama-3.3-70b · llama3.1-8b",
  },
  openrouter: {
    name: "OpenRouter (Free Models)",
    url: "https://openrouter.ai/keys",
    placeholder: "sk-or-...",
    context: "128k",
    models: "deepseek-r1:free · llama-3.3-70b:free · qwen-2.5-coder:free",
  },
  mistral: {
    name: "Mistral",
    url: "https://console.mistral.ai/api-keys/",
    placeholder: "...",
    context: "128k",
    models: "mistral-small-latest · codestral-latest",
  },
  nvidia: {
    name: "NVIDIA NIM",
    url: "https://build.nvidia.com/",
    placeholder: "nvapi-...",
    context: "128k",
    models: "nemotron-3.5-super-vl-120b · nemotron-3.5-lightning-30b",
  },
  huggingface: {
    name: "HuggingFace Router",
    url: "https://huggingface.co/settings/tokens",
    placeholder: "hf_...",
    context: "32k",
    models: "Qwen/Qwen2.5-72B-Instruct · DeepSeek-R1",
  },
  cohere: {
    name: "Cohere",
    url: "https://dashboard.cohere.com/api-keys",
    placeholder: "...",
    context: "128k",
    models: "command-a-03-2025 · command-r-08-2024",
  },
  zhipu: {
    name: "Z.ai (Zhipu)",
    url: "https://open.bigmodel.cn/",
    placeholder: "...",
    context: "128k",
    models: "glm-4.5-flash",
  },
  opencode: {
    name: "OpenCode Zen",
    url: "https://opencode.ai/zen",
    placeholder: "...",
    context: "128k",
    models: "grok-code",
  },
  requesty: {
    name: "Requesty (200 req/day)",
    url: "https://app.requesty.ai/",
    placeholder: "rq-...",
    context: "128k",
    models: "gemini-2.5-flash · deepseek-r1 · qwen-2.5-coder",
  },
  sealion: {
    name: "SEA-LION (AI Singapore)",
    url: "https://playground.sea-lion.ai/",
    placeholder: "...",
    context: "128k",
    models: "Gemma-SEA-LION-v3-9B-IT",
  },
  navyai: {
    name: "NavyAI (150K tok/day)",
    url: "https://api.navy/",
    placeholder: "...",
    context: "128k",
    models: "llama-3.3-70b-instruct · llama-3.1-8b-instruct",
  },
  longcat: {
    name: "LongCat (Daily Free)",
    url: "https://longcat.chat/",
    placeholder: "...",
    context: "128k",
    models: "LongCat-Flash-Chat · LongCat-Flash-Thinking",
  },
  orcarouter: {
    name: "OrcaRouter (:free)",
    url: "https://orcarouter.ai/",
    placeholder: "...",
    context: "128k",
    models: "llama-3.3-70b:free · deepseek-r1:free",
  },
  cloudflare: {
    name: "Cloudflare Workers AI",
    url: "https://dash.cloudflare.com/",
    placeholder: "cfut_...",
    context: "128k",
    models: "@cf/meta/llama-3.3-70b-instruct-fp8-fast · deepseek-r1",
  },
  openai: {
    name: "OpenAI (Paid BYOK)",
    url: "https://platform.openai.com/api-keys",
    placeholder: "sk-proj-...",
    context: "128k",
    models: "gpt-4o-mini · gpt-4.1 · o3-mini",
  },
  deepseek: {
    name: "DeepSeek (Paid BYOK)",
    url: "https://platform.deepseek.com/api_keys",
    placeholder: "sk-...",
    context: "128k",
    models: "deepseek-chat · deepseek-reasoner",
  },
  xai: {
    name: "xAI Grok (Paid BYOK)",
    url: "https://console.x.ai/",
    placeholder: "xai-...",
    context: "128k",
    models: "grok-3-mini · grok-3",
  },
  together: {
    name: "Together AI (BYOK)",
    url: "https://api.together.xyz/settings/api-keys",
    placeholder: "tgp_v1_...",
    context: "128k",
    models: "Llama-3.3-70B-Turbo · Qwen2.5-Coder-32B",
  },
  custom: {
    name: "Custom (OpenAI-Compatible)",
    url: "/docs",
    placeholder: "sk-...",
    context: "Custom",
    models: "Any /v1/chat/completions endpoint",
  },
};

export default function ChatWorkspace() {
  const [keys, setKeys] = useState<StoredKey[]>([]);
  const [chats, setChats] = useState<Conversation[]>([]);
  const [bookmarks, setBookmarks] = useState<SavedBookmark[]>([]);
  const [activeId, setActiveId] = useState<string>("new");
  const [input, setInput] = useState("");
  const [attachedText, setAttachedText] = useState<{ name: string; content: string } | null>(null);
  const [task, setTask] = useState<"auto" | "study" | "code" | "reasoning" | "fast">("auto");
  const [compressPrompt, setCompressPrompt] = useState(true);
  const [temperature, setTemperature] = useState(0.4);
  const [maxTokens, setMaxTokens] = useState(2400);
  const [endpointNotice, setEndpointNotice] = useState<string | null>(null);
  const [activeSkillId, setActiveSkillId] = useState<string | null>(null);
  const [customSystemPrompt, setCustomSystemPrompt] = useState("");
  const [loading, setLoading] = useState(false);
  const [parsingFile, setParsingFile] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [rightTab, setRightTab] = useState<RightTab | null>("skills");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [keyHealth, setKeyHealth] = useState<Record<string, { ok: boolean; msg: string } | "testing">>({});
  const [flashcardContent, setFlashcardContent] = useState<string | null>(null);
  const [listening, setListening] = useState(false);

  const [newProvider, setNewProvider] = useState<ProviderId>("groq");
  const [newKeyValue, setNewKeyValue] = useState("");
  const [newKeyLabel, setNewKeyLabel] = useState("");
  const [newBaseUrl, setNewBaseUrl] = useState("");
  const [newModelOverride, setNewModelOverride] = useState("");
  const [newGroupLabel, setNewGroupLabel] = useState("");

  const [authToken, setAuthToken] = useState<string | null>(null);
  const [authUser, setAuthUser] = useState<V1User | null>(null);
  const [hostedUsage, setHostedUsage] = useState<V1Usage | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authName, setAuthName] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [googleEnabled, setGoogleEnabled] = useState<boolean>(false);
  const [googleMode, setGoogleMode] = useState<"direct" | "neon_auth" | "disabled">("disabled");
  const [neonAuthUrl, setNeonAuthUrl] = useState<string>("");
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [studentDept, setStudentDept] = useState("CSE");
  const [studentSem, setStudentSem] = useState("Semester 5");
  const [studentLang, setStudentLang] = useState("English");
  const [studentStyle, setStudentStyle] = useState("Exam-Focused (2/5/16 marks)");
  const [profileSavedNotice, setProfileSavedNotice] = useState<string | null>(null);
  const [chatSearch, setChatSearch] = useState("");
  const [renamingChatId, setRenamingChatId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");
  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState("");
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const [feedbackByMsg, setFeedbackByMsg] = useState<Record<string, 1 | -1>>({});

  const fileRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const speechRef = useRef<{ stop: () => void } | null>(null);
  const rotationCursorRef = useRef(0);

  async function syncCloudConversations(token: string) {
    try {
      const [list, usage] = await Promise.all([
        v1ListConversations(token),
        v1GetUsage(token).catch(() => null),
      ]);
      if (usage) setHostedUsage(usage);
      let mergedChats: Conversation[] = [];
      setChats((prev) => {
        const prevMap = new Map(prev.map((p) => [p.id, p]));
        const cloudIds = new Set(list.map((c) => c.id));
        const cloudChats: Conversation[] = list.map((c) => {
          const existing = prevMap.get(c.id);
          return {
            id: c.id,
            title: c.title,
            messages: existing?.messages || [],
            updatedAt: new Date(c.updated_at).getTime() || existing?.updatedAt || Date.now(),
          };
        });
        const localOnly = prev.filter((p) => !cloudIds.has(p.id) && p.id.startsWith("chat-"));
        mergedChats = [...localOnly, ...cloudChats].sort((a, b) => b.updatedAt - a.updatedAt);
        return mergedChats;
      });
      const savedActive =
        typeof window !== "undefined" ? localStorage.getItem("chatrix_active_chat_v1") : null;
      const targetLoadId =
        savedActive && savedActive !== "new" && list.some((c) => c.id === savedActive)
          ? savedActive
          : activeId !== "new" && list.some((c) => c.id === activeId)
            ? activeId
            : null;
      if (targetLoadId) {
        const cur = mergedChats.find((c) => c.id === targetLoadId);
        if (!cur || cur.messages.length === 0) {
          const detail = await v1GetConversation(token, targetLoadId).catch(() => null);
          if (detail?.messages) {
            setActiveId(targetLoadId);
            setChats((prev) =>
              prev.map((c) =>
                c.id === targetLoadId
                  ? {
                      ...c,
                      messages: detail.messages
                        .filter((m) => m.role === "user" || m.role === "assistant")
                        .map((m) => ({
                          id: m.id,
                          role: m.role as "user" | "assistant",
                          content: m.content,
                          meta: m.provider ? `${m.provider} · ${m.model} · ${m.latency_ms}ms` : undefined,
                        })),
                    }
                  : c,
              ),
            );
          }
        }
      }
    } catch {
      /* ignore */
    }
  }

  useEffect(() => {
    try {
      const savedKeys = localStorage.getItem(KEYS_STORAGE);
      if (savedKeys) setKeys(JSON.parse(savedKeys));
      const savedChats = localStorage.getItem(CHATS_STORAGE);
      if (savedChats) setChats(JSON.parse(savedChats));
      const savedActive = localStorage.getItem("chatrix_active_chat_v1");
      if (savedActive && savedActive !== "new") setActiveId(savedActive);
      const savedBookmarks = localStorage.getItem(BOOKMARKS_STORAGE);
      if (savedBookmarks) setBookmarks(JSON.parse(savedBookmarks));

      const hash = window.location.hash || "";
      const hashToken = hash.startsWith("#token=") ? hash.slice(7).trim() : "";
      if (hashToken) {
        localStorage.setItem(AUTH_TOKEN_STORAGE, hashToken);
        window.history.replaceState(null, "", window.location.pathname + window.location.search);
      }

      const params = new URLSearchParams(window.location.search);
      try {
        const rawPrefs = localStorage.getItem("chatrix_profile_prefs_v1");
        if (rawPrefs) {
          const p = JSON.parse(rawPrefs);
          if (p.dept) setStudentDept(p.dept);
          if (p.sem) setStudentSem(p.sem);
          if (p.lang) setStudentLang(p.lang);
          if (p.style) setStudentStyle(p.style);
        }
      } catch {
        /* ignore */
      }

      if (params.get("signin") === "1" && !hashToken && !localStorage.getItem(AUTH_TOKEN_STORAGE)) {
        setAuthModalOpen(true);
      }

      const backendUrl = getBackendUrl();
      if (backendUrl) {
        fetch(`${backendUrl}/api/v1/auth/google/status`)
          .then((r) => r.json())
          .then(async (d) => {
            setGoogleEnabled(Boolean(d?.enabled));
            if (d?.mode) setGoogleMode(d.mode);
            if (d?.neon_auth_base_url) setNeonAuthUrl(d.neon_auth_base_url);

            if (params.get("neon_auth") === "1" && d?.neon_auth_base_url) {
              try {
                const verifier = params.get("neon_auth_session_verifier");
                const sessUrl = verifier
                  ? `${d.neon_auth_base_url}/get-session?neon_auth_session_verifier=${encodeURIComponent(verifier)}`
                  : `${d.neon_auth_base_url}/get-session`;
                const sessRes = await fetch(sessUrl, { credentials: "include" });
                let jwtToken = sessRes.headers.get("set-auth-jwt") || "";
                if (!jwtToken) {
                  const tokRes = await fetch(`${d.neon_auth_base_url}/token`, { credentials: "include" });
                  const tokData = await tokRes.json().catch(() => ({}));
                  jwtToken = tokData?.token || "";
                }
                if (jwtToken) {
                  const exRes = await fetch(`${backendUrl}/api/v1/auth/neon-exchange`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ token: jwtToken }),
                  });
                  if (exRes.ok) {
                    const exData = await exRes.json();
                    localStorage.setItem(AUTH_TOKEN_STORAGE, exData.access_token);
                    setAuthToken(exData.access_token);
                    setAuthUser(exData.user);
                    setAuthModalOpen(false);
                    window.history.replaceState(null, "", window.location.pathname);
                    await syncCloudConversations(exData.access_token);
                  } else {
                    const errBody = await exRes.json().catch(() => ({}));
                    setAuthError(errBody?.detail || "Google sign-in exchange failed. Please try again.");
                    setAuthModalOpen(true);
                  }
                } else {
                  setAuthError("Google session cookie was blocked or expired. Please click Continue with Google again.");
                  setAuthModalOpen(true);
                }
              } catch {
                setAuthError("Could not complete Google sign-in. Please try again.");
                setAuthModalOpen(true);
              }
            }
          })
          .catch(() => {});
      }

      const savedToken = hashToken || localStorage.getItem(AUTH_TOKEN_STORAGE);
      if (savedToken && backendUrl) {
        setAuthToken(savedToken);
        v1GetMe(savedToken)
          .then((u) => {
            setAuthUser(u);
            return syncCloudConversations(savedToken);
          })
          .catch(() => {
            localStorage.removeItem(AUTH_TOKEN_STORAGE);
            setAuthToken(null);
          });
      }
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(KEYS_STORAGE, JSON.stringify(keys));
    } catch {
      /* ignore */
    }
  }, [keys]);

  useEffect(() => {
    try {
      localStorage.setItem(CHATS_STORAGE, JSON.stringify(chats));
    } catch {
      /* ignore */
    }
  }, [chats]);

  useEffect(() => {
    try {
      localStorage.setItem(BOOKMARKS_STORAGE, JSON.stringify(bookmarks));
    } catch {
      /* ignore */
    }
  }, [bookmarks]);

  const activeChat = chats.find((c) => c.id === activeId);
  const messages = activeChat?.messages ?? [];

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, loading]);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setFileError(null);

    const ext = file.name.split(".").pop()?.toLowerCase() || "";
    if (["pdf", "docx", "xlsx", "xls"].includes(ext)) {
      setParsingFile(true);
      try {
        const fd = new FormData();
        fd.append("file", file);
        const res = await fetch("/api/parse-file", { method: "POST", body: fd });
        const data = await res.json();
        if (!res.ok) {
          setFileError(data?.error || "Failed to parse document.");
          return;
        }
        setAttachedText({ name: `${data.name} (${data.chars.toLocaleString()} chars)`, content: data.content });
      } catch {
        setFileError("Network error while parsing document.");
      } finally {
        setParsingFile(false);
      }
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === "string" ? reader.result.slice(0, 24000) : "";
      setAttachedText({ name: `${file.name} (${text.length.toLocaleString()} chars)`, content: text });
    };
    reader.readAsText(file);
  }

  function exportMarkdownFile(filename: string, body: string) {
    const blob = new Blob([body], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  function exportActiveChat() {
    if (!activeChat) return;
    const md = [
      `# ${activeChat.title}`,
      "",
      ...activeChat.messages.map((m) => `## ${m.role === "user" ? "Student" : "Chatrix"}\n\n${m.content}`),
    ].join("\n\n---\n\n");
    exportMarkdownFile("chatrix-study-notes.md", md);
  }

  function exportBookmarks() {
    if (bookmarks.length === 0) return;
    const md = [
      "# Chatrix Pinned Study Notes",
      "",
      ...bookmarks.map((b) => `## ${b.title}\n\n${b.content}`),
    ].join("\n\n---\n\n");
    exportMarkdownFile("chatrix-pinned-notes.md", md);
  }

  function addKey(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = newKeyValue.trim();
    if (cleaned.length < 8) return;
    if (newProvider === "custom" && !newBaseUrl.trim().startsWith("https://")) return;
    setKeys((prev) => [
      ...prev,
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        provider: newProvider,
        apiKey: cleaned,
        label: newKeyLabel.trim() || `${PROVIDER_LINKS[newProvider].name} #${prev.length + 1}`,
        baseUrl: newBaseUrl.trim() || undefined,
        model: newModelOverride.trim() || undefined,
        groupLabel: newGroupLabel.trim() || undefined,
        enabled: true,
      },
    ]);
    setNewKeyValue("");
    setNewKeyLabel("");
    setNewBaseUrl("");
    setNewModelOverride("");
    setNewGroupLabel("");
  }

  function toggleKeyEnabled(id: string) {
    setKeys((prev) => prev.map((k) => (k.id === id ? { ...k, enabled: k.enabled === false ? true : false } : k)));
  }

  function removeKey(id: string) {
    setKeys((prev) => prev.filter((k) => k.id !== id));
  }

  function startNewChat() {
    abortRef.current?.abort();
    abortRef.current = null;
    setLoading(false);
    setEditingMsgId(null);
    setActiveId("new");
    setMobileMenuOpen(false);
    try {
      localStorage.removeItem("chatrix_active_chat_v1");
    } catch {
      /* ignore */
    }
  }

  function deleteChat(id: string) {
    setChats((prev) => prev.filter((c) => c.id !== id));
    if (activeId === id) {
      setActiveId("new");
      try {
        localStorage.removeItem("chatrix_active_chat_v1");
      } catch {
        /* ignore */
      }
    }
    if (authToken && getBackendUrl() && !id.startsWith("chat-")) {
      v1DeleteConversation(authToken, id).catch(() => {});
    }
  }

  async function submitRenameChat(id: string) {
    const trimmed = renameDraft.trim();
    setRenamingChatId(null);
    if (!trimmed) return;
    setChats((prev) => prev.map((c) => (c.id === id ? { ...c, title: trimmed } : c)));
    if (authToken && getBackendUrl() && !id.startsWith("chat-")) {
      await v1RenameConversation(authToken, id, trimmed).catch(() => {});
    }
  }

  function toggleSpeak(msgId: string, text: string) {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    if (speakingMsgId === msgId) {
      setSpeakingMsgId(null);
      return;
    }
    const clean = text.replace(/```[\s\S]*?```/g, " code block ").replace(/[#*_`>$]/g, "");
    const utter = new SpeechSynthesisUtterance(clean.slice(0, 2500));
    utter.onend = () => setSpeakingMsgId(null);
    utter.onerror = () => setSpeakingMsgId(null);
    setSpeakingMsgId(msgId);
    window.speechSynthesis.speak(utter);
  }

  async function handleFeedback(msgId: string, score: 1 | -1) {
    setFeedbackByMsg((prev) => ({ ...prev, [msgId]: score }));
    if (authToken && getBackendUrl() && !msgId.startsWith("a-")) {
      await v1SendFeedback(authToken, msgId, score).catch(() => {});
    }
  }

  async function saveEditedUserMessage(msgId: string) {
    const trimmed = editDraft.trim();
    setEditingMsgId(null);
    if (!trimmed || !activeChat || loading) return;
    const idx = activeChat.messages.findIndex((m) => m.id === msgId);
    if (idx === -1) return;
    const truncated = activeChat.messages.slice(0, idx);
    setChats((prev) =>
      prev.map((c) => (c.id === activeChat.id ? { ...c, messages: truncated, updatedAt: Date.now() } : c)),
    );
    await sendMessage(trimmed, task, truncated);
  }

  async function regenerateAssistantMessage(msgId: string) {
    if (!activeChat || loading) return;
    const idx = activeChat.messages.findIndex((m) => m.id === msgId);
    if (idx <= 0) return;
    let userText = "";
    let cutIndex = idx;
    for (let i = idx - 1; i >= 0; i--) {
      if (activeChat.messages[i].role === "user") {
        userText = activeChat.messages[i].content;
        cutIndex = i;
        break;
      }
    }
    if (!userText) return;
    const truncated = activeChat.messages.slice(0, cutIndex);
    setChats((prev) =>
      prev.map((c) => (c.id === activeChat.id ? { ...c, messages: truncated, updatedAt: Date.now() } : c)),
    );
    await sendMessage(userText, task, truncated);
  }

  async function selectConversation(id: string) {
    if (id !== activeId) {
      abortRef.current?.abort();
      abortRef.current = null;
      setLoading(false);
      setEditingMsgId(null);
    }
    setActiveId(id);
    try {
      localStorage.setItem("chatrix_active_chat_v1", id);
    } catch {
      /* ignore */
    }
    setMobileMenuOpen(false);
    const existing = chats.find((c) => c.id === id);
    if (authToken && getBackendUrl() && !id.startsWith("chat-") && existing && existing.messages.length === 0) {
      try {
        const detail = await v1GetConversation(authToken, id);
        setChats((prev) =>
          prev.map((c) =>
            c.id === id
              ? {
                  ...c,
                  messages: detail.messages
                    .filter((m) => m.role === "user" || m.role === "assistant")
                    .map((m) => ({
                      id: m.id,
                      role: m.role as "user" | "assistant",
                      content: m.content,
                      meta: m.provider ? `${m.provider} · ${m.model} · ${m.latency_ms}ms` : undefined,
                    })),
                }
              : c,
          ),
        );
      } catch {
        /* ignore */
      }
    }
  }

  async function handleGoogleLogin() {
    setAuthError(null);
    const backendUrl = getBackendUrl();
    if (!backendUrl) return;
    if (googleMode === "direct") {
      window.location.href = `${backendUrl}/api/v1/auth/google/login`;
      return;
    }
    if (googleMode === "neon_auth" && neonAuthUrl) {
      setAuthLoading(true);
      try {
        const res = await fetch(`${neonAuthUrl}/sign-in/social`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            provider: "google",
            callbackURL: `${window.location.origin}/chat?neon_auth=1`,
            disableRedirect: true,
          }),
        });
        const data = await res.json();
        if (data?.url) {
          window.location.href = data.url;
          return;
        }
        setAuthError("Could not start Google Sign-In.");
      } catch {
        setAuthError("Network error starting Google Sign-In.");
      } finally {
        setAuthLoading(false);
      }
    }
  }

  async function handleAuthSubmit(e: React.FormEvent) {
    e.preventDefault();
    setAuthError(null);
    if (!getBackendUrl()) {
      setAuthError("Backend URL is not configured.");
      return;
    }
    setAuthLoading(true);
    try {
      const res =
        authMode === "register"
          ? await v1Register({ email: authEmail, password: authPassword, full_name: authName })
          : await v1Login({ email: authEmail, password: authPassword });
      localStorage.setItem(AUTH_TOKEN_STORAGE, res.access_token);
      setAuthToken(res.access_token);
      setAuthUser(res.user);
      setAuthModalOpen(false);
      setAuthPassword("");
      await syncCloudConversations(res.access_token);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setAuthLoading(false);
    }
  }

  function handleLogout() {
    localStorage.removeItem(AUTH_TOKEN_STORAGE);
    setAuthToken(null);
    setAuthUser(null);
    setActiveId("new");
  }

  function toggleSkill(skillId: string) {
    if (activeSkillId === skillId) {
      setActiveSkillId(null);
      setCustomSystemPrompt("");
    } else {
      const found = STUDY_SKILLS.find((s) => s.id === skillId);
      setActiveSkillId(skillId);
      setCustomSystemPrompt(found?.instruction ?? "");
    }
  }

  function saveBookmark(msg: Message) {
    setBookmarks((prev) => [
      {
        id: `bm-${Date.now()}`,
        title: msg.content.replace(/[#*`]/g, "").trim().slice(0, 52) || "Saved Note",
        content: msg.content,
        savedAt: Date.now(),
      },
      ...prev,
    ]);
    setRightTab("bookmarks");
  }

  function copyText(id: string, text: string) {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  }

  async function testStoredKey(k: StoredKey) {
    setKeyHealth((prev) => ({ ...prev, [k.id]: "testing" }));
    try {
      const res = await fetch("/api/test-key", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: k.provider,
          apiKey: k.apiKey,
          baseUrl: k.baseUrl,
          model: k.model,
        }),
      });
      const data = await res.json();
      setKeyHealth((prev) => ({
        ...prev,
        [k.id]: { ok: Boolean(data?.ok), msg: data?.message || "Checked" },
      }));
    } catch {
      setKeyHealth((prev) => ({ ...prev, [k.id]: { ok: false, msg: "Network error" } }));
    }
  }

  async function toggleVoiceInput() {
    if (listening) {
      speechRef.current?.stop();
      setListening(false);
      return;
    }
    setFileError(null);
    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        continuous: boolean;
        interimResults: boolean;
        onresult: (e: {
          resultIndex: number;
          results: ArrayLike<{ isFinal?: boolean; 0: { transcript: string } }>;
        }) => void;
        onend: () => void;
        onerror: (e: { error?: string }) => void;
        start: () => void;
        stop: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        continuous: boolean;
        interimResults: boolean;
        onresult: (e: {
          resultIndex: number;
          results: ArrayLike<{ isFinal?: boolean; 0: { transcript: string } }>;
        }) => void;
        onend: () => void;
        onerror: (e: { error?: string }) => void;
        start: () => void;
        stop: () => void;
      };
    };
    const SR = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SR) {
      setFileError("Voice input requires Chrome, Edge, or Safari SpeechRecognition support.");
      return;
    }
    try {
      if (navigator.mediaDevices?.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach((t) => t.stop());
      }
    } catch {
      setFileError("Microphone permission denied. Allow mic access in your browser site settings.");
      return;
    }
    try {
      const rec = new SR();
      rec.lang = "en-US";
      rec.continuous = true;
      rec.interimResults = true;
      const baseInput = input.trim();
      rec.onresult = (e) => {
        let finalText = "";
        let interimText = "";
        for (let i = 0; i < e.results.length; i++) {
          const piece = e.results[i]?.[0]?.transcript || "";
          if (e.results[i]?.isFinal) finalText += piece;
          else interimText += piece;
        }
        const combined = `${finalText} ${interimText}`.trim();
        if (combined) {
          setInput(baseInput ? `${baseInput} ${combined}` : combined);
        }
      };
      rec.onend = () => setListening(false);
      rec.onerror = (err) => {
        setListening(false);
        const code = err?.error || "";
        if (code === "not-allowed" || code === "service-not-allowed") {
          setFileError("Microphone blocked. Enable mic permission for this site.");
        } else if (code === "no-speech") {
          setFileError("No speech detected. Click the mic and speak clearly.");
        } else if (code && code !== "aborted") {
          setFileError(`Voice input error (${code}).`);
        }
      };
      speechRef.current = rec;
      setListening(true);
      rec.start();
    } catch {
      setListening(false);
      setFileError("Could not start voice recognition in this browser.");
    }
  }

  async function sendMessage(
    overridePrompt?: string,
    overrideTask?: "auto" | "study" | "code" | "reasoning" | "fast",
    overrideBaseMessages?: Message[],
  ) {
    const rawText = (overridePrompt ?? input).trim();
    if (!rawText || loading) return;

    const fullText = attachedText
      ? `${rawText}\n\n[Attached file: ${attachedText.name}]\n\`\`\`\n${attachedText.content}\n\`\`\``
      : rawText;

    const chosenTask = overrideTask ?? task;
    if (!overridePrompt) {
      setInput("");
      setAttachedText(null);
    }

    const userMsg: Message = { id: `u-${Date.now()}`, role: "user", content: rawText };
    let targetId = activeId;
    let updatedMessages: Message[] = [];

    if (targetId === "new" || !activeChat) {
      targetId = `chat-${Date.now()}`;
      const base = overrideBaseMessages ?? [];
      updatedMessages = [...base, userMsg];
      const newConv: Conversation = {
        id: targetId,
        title: rawText.slice(0, 40) + (rawText.length > 40 ? "..." : ""),
        messages: updatedMessages,
        updatedAt: Date.now(),
      };
      setChats((prev) => [newConv, ...prev]);
      setActiveId(targetId);
    } else {
      const base = overrideBaseMessages ?? activeChat.messages;
      updatedMessages = [...base, userMsg];
      setChats((prev) =>
        prev.map((c) => (c.id === targetId ? { ...c, messages: updatedMessages, updatedAt: Date.now() } : c)),
      );
    }

    setLoading(true);
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const enabledKeys = keys.filter((k) => k.enabled !== false);
      const startIndex = enabledKeys.length > 0 ? rotationCursorRef.current % enabledKeys.length : 0;
      if (enabledKeys.length > 1) {
        rotationCursorRef.current = (startIndex + 1) % enabledKeys.length;
      }

      const apiMessages = updatedMessages.map((m, idx) =>
        idx === updatedMessages.length - 1 ? { role: m.role, content: fullText } : { role: m.role, content: m.content },
      );

      const backendUrl = getBackendUrl();
      const useCloudSync = Boolean(authToken && backendUrl);

      const res = useCloudSync
        ? await fetch(`${backendUrl}/api/v1/chat/stream`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${authToken}`,
            },
            signal: controller.signal,
            body: JSON.stringify({
              conversation_id: targetId.startsWith("chat-") ? null : targetId,
              message: fullText,
              task: chosenTask,
              temperature,
              max_tokens: maxTokens,
              system_prompt: customSystemPrompt,
              keys: [
                ...enabledKeys.slice(startIndex),
                ...enabledKeys.slice(0, startIndex),
              ].map((k) => ({
                provider: k.provider,
                apiKey: k.apiKey,
                base_url: k.baseUrl,
                model: k.model,
              })),
            }),
          })
        : await fetch("/api/chat", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            signal: controller.signal,
            body: JSON.stringify({
              task: chosenTask,
              stream: true,
              compress: compressPrompt,
              startIndex,
              temperature,
              maxTokens,
              systemPrompt: `${customSystemPrompt ? `${customSystemPrompt}\n\n` : ""}Student Profile: Department=${studentDept}, Level=${studentSem}, Language=${studentLang}, Style=${studentStyle}`.trim(),
              messages: apiMessages,
              keys: enabledKeys.map((k) => ({
                provider: k.provider,
                apiKey: k.apiKey,
                baseUrl: k.baseUrl,
                model: k.model,
                groupLabel: k.groupLabel,
              })),
            }),
          });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        let fallbackReply = data?.message || "Unable to reach AI provider.";
        if (data?.error === "NO_KEYS" && rawText.toLowerCase().includes("student id")) {
          fallbackReply = STUDENT_PERKS_BUILT_IN;
        } else if (data?.error === "NO_KEYS") {
          fallbackReply =
            "### Add a Free API Key to Start\n\nOpen the **API Key Pool** tab on the right (key icon) to paste a free key from **Groq**, **Google Gemini**, **Cerebras**, or **OpenRouter**.\n\n- Keys stay **only in your browser** (`localStorage`) and automatically swap if one hits a rate limit.\n- Need a key? [Get a free Groq key](https://console.groq.com/keys) or [Get a free Gemini key](https://aistudio.google.com/apikey) in 30 seconds.";
        }

        const errMsg: Message = {
          id: `a-${Date.now()}`,
          role: "assistant",
          content: fallbackReply,
          meta: data?.error === "NO_KEYS" ? "Built-in guide" : "Key pool notice",
        };
        setChats((prev) =>
          prev.map((c) =>
            c.id === targetId ? { ...c, messages: [...updatedMessages, errMsg], updatedAt: Date.now() } : c,
          ),
        );
        return;
      }

      const contentType = res.headers.get("content-type") || "";
      if (contentType.includes("text/event-stream") && res.body) {
        const botId = `a-${Date.now()}`;
        let streamedText = "";
        let streamMeta = "";

        setChats((prev) =>
          prev.map((c) =>
            c.id === targetId
              ? { ...c, messages: [...updatedMessages, { id: botId, role: "assistant", content: "" }], updatedAt: Date.now() }
              : c,
          ),
        );

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";
          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed.startsWith("data:")) continue;
            try {
              const evt = JSON.parse(trimmed.slice(5).trim());
              if (evt.type === "conversation" && evt.conversation_id && evt.conversation_id !== targetId) {
                const oldId = targetId;
                targetId = evt.conversation_id;
                setActiveId(targetId);
                setChats((prev) => prev.map((c) => (c.id === oldId ? { ...c, id: targetId } : c)));
              } else if (evt.type === "meta") {
                streamMeta = `${evt.provider} · ${evt.model}${evt.swaps > 0 ? ` · swapped ${evt.swaps}x` : ""}`;
              } else if (evt.type === "error" && evt.message) {
                streamedText = evt.message;
                setChats((prev) =>
                  prev.map((c) =>
                    c.id === targetId
                      ? {
                          ...c,
                          messages: c.messages.map((m) =>
                            m.id === botId ? { ...m, content: streamedText, meta: "Key pool notice" } : m,
                          ),
                        }
                      : c,
                  ),
                );
              } else if (evt.type === "delta" && evt.text) {
                streamedText += evt.text;
                setChats((prev) =>
                  prev.map((c) =>
                    c.id === targetId
                      ? {
                          ...c,
                          messages: c.messages.map((m) =>
                            m.id === botId ? { ...m, content: streamedText, meta: streamMeta } : m,
                          ),
                          updatedAt: Date.now(),
                        }
                      : c,
                  ),
                );
              } else if (evt.type === "done" && (evt.latencyMs || evt.latency_ms)) {
                const ms = evt.latencyMs ?? evt.latency_ms;
                const finalMeta = `${streamMeta} · ${ms}ms`;
                setChats((prev) =>
                  prev.map((c) =>
                    c.id === targetId
                      ? {
                          ...c,
                          messages: c.messages.map((m) => (m.id === botId ? { ...m, meta: finalMeta } : m)),
                        }
                      : c,
                  ),
                );
              } else if (evt.type === "persisted" && evt.message_id) {
                setChats((prev) =>
                  prev.map((c) =>
                    c.id === targetId
                      ? {
                          ...c,
                          messages: c.messages.map((m) => (m.id === botId ? { ...m, id: evt.message_id } : m)),
                        }
                      : c,
                  ),
                );
              }
            } catch {
              /* ignore partial SSE frame */
            }
          }
        }
        return;
      }

      const data = await res.json();
      const meta = `${data.provider} · ${data.model} · ${data.latencyMs}ms${data.swaps > 0 ? ` · swapped ${data.swaps}x` : ""}`;
      const botMsg: Message = {
        id: `a-${Date.now()}`,
        role: "assistant",
        content: data.reply,
        meta,
      };
      setChats((prev) =>
        prev.map((c) =>
          c.id === targetId ? { ...c, messages: [...updatedMessages, botMsg], updatedAt: Date.now() } : c,
        ),
      );
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") return;
      const errMsg: Message = {
        id: `a-${Date.now()}`,
        role: "assistant",
        content: "Network error while contacting `/api/chat`. Please try again.",
        meta: "Network error",
      };
      setChats((prev) =>
        prev.map((c) =>
          c.id === targetId ? { ...c, messages: [...updatedMessages, errMsg], updatedAt: Date.now() } : c,
        ),
      );
    } finally {
      abortRef.current = null;
      setLoading(false);
    }
  }

  const composerBox = (
    <div className="w-full max-w-3xl">
      {parsingFile && (
        <div className="mb-2 text-xs text-neutral-400">Extracting text from document...</div>
      )}
      {fileError && (
        <div className="mb-2 text-xs text-rose-400">{fileError}</div>
      )}
      {attachedText && (
        <div className="mb-2 inline-flex items-center gap-2 rounded-lg border border-white/10 bg-[#2f2f2f] px-3 py-1 text-xs text-neutral-200">
          <Paperclip className="h-3.5 w-3.5 text-neutral-400" />
          <span>{attachedText.name}</span>
          <button
            type="button"
            onClick={() => setAttachedText(null)}
            className="text-neutral-400 hover:text-white"
            aria-label="Remove file"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendMessage();
        }}
        className="rounded-3xl border border-white/10 bg-[#2f2f2f] px-4 py-3 shadow-lg focus-within:border-white/25"
      >
        <textarea
          rows={messages.length === 0 ? 2 : 1}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              sendMessage();
            }
          }}
          placeholder="Message Auto Key-Swap (Free Pool)"
          className="max-h-40 w-full resize-none bg-transparent text-sm text-neutral-100 placeholder-neutral-400 outline-none"
        />
        <div className="mt-2 flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <input
              ref={fileRef}
              type="file"
              accept=".pdf,.docx,.xlsx,.xls,.txt,.md,.csv,.json,.py,.js,.ts,.c,.cpp,.java"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              title="Attach PDF, DOCX, Excel, notes, or code"
              className="rounded-full p-2 text-neutral-400 transition hover:bg-white/10 hover:text-white"
              aria-label="Attach file"
            >
              <Paperclip className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setRightTab(rightTab === "params" ? null : "params")}
              title="Model Parameters & System Prompt"
              className="rounded-full p-2 text-neutral-400 transition hover:bg-white/10 hover:text-white"
              aria-label="Model parameters"
            >
              <SlidersHorizontal className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={toggleVoiceInput}
              title={listening ? "Stop voice input" : "Voice input"}
              className={`rounded-full p-2 transition ${
                listening ? "bg-rose-500/20 text-rose-400" : "text-neutral-400 hover:bg-white/10 hover:text-white"
              }`}
              aria-label="Voice input"
            >
              {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            </button>
          </div>
          {loading ? (
            <button
              type="button"
              onClick={() => abortRef.current?.abort()}
              aria-label="Stop generating"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white text-[#171717] transition hover:bg-neutral-200"
            >
              <Square className="h-3.5 w-3.5 fill-current" />
            </button>
          ) : (
            <button
              type="submit"
              disabled={!input.trim() || parsingFile}
              aria-label="Send message"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white text-[#171717] transition hover:bg-neutral-200 disabled:bg-neutral-600 disabled:text-neutral-400"
            >
              <ArrowUp className="h-4 w-4" />
            </button>
          )}
        </div>
      </form>
    </div>
  );

  return (
    <div className="flex h-screen w-full overflow-hidden bg-[#212121] text-neutral-100">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/60 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden
        />
      )}

      {/* Left Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex flex-col bg-[#171717] transition-all duration-200 lg:static ${
          mobileMenuOpen ? "w-64 translate-x-0" : "-translate-x-full lg:translate-x-0"
        } ${sidebarOpen ? "lg:w-64" : "lg:w-0 lg:overflow-hidden"}`}
      >
        <div className="flex items-center justify-between px-3 py-3">
          <button
            type="button"
            onClick={startNewChat}
            className="inline-flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm font-medium text-neutral-200 hover:bg-[#212121]"
          >
            <MessageSquarePlus className="h-4 w-4" />
            <span>New chat</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setSidebarOpen(false);
              setMobileMenuOpen(false);
            }}
            className="rounded-lg p-1.5 text-neutral-400 hover:bg-[#212121] hover:text-white"
            aria-label="Close sidebar"
          >
            <PanelLeftClose className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-2 py-2">
          <div className="px-1.5 pb-2">
            <div className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#212121] px-2 py-1.5">
              <Search className="h-3.5 w-3.5 text-neutral-400" />
              <input
                type="search"
                value={chatSearch}
                onChange={(e) => setChatSearch(e.target.value)}
                placeholder="Search chats..."
                className="w-full bg-transparent text-xs text-white placeholder-neutral-500 outline-none"
              />
            </div>
          </div>
          <p className="px-2.5 pb-1.5 text-xs font-medium text-neutral-500">Chats</p>
          {chats.length === 0 ? (
            <p className="px-2.5 text-xs text-neutral-500">No chats yet</p>
          ) : (
            <ul className="space-y-0.5">
              {chats
                .filter((c) => !chatSearch.trim() || c.title.toLowerCase().includes(chatSearch.trim().toLowerCase()))
                .map((chat) => (
                  <li key={chat.id} className="group flex items-center gap-1">
                    {renamingChatId === chat.id ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          submitRenameChat(chat.id);
                        }}
                        className="flex flex-1 items-center gap-1 px-1"
                      >
                        <input
                          type="text"
                          value={renameDraft}
                          onChange={(e) => setRenameDraft(e.target.value)}
                          onBlur={() => submitRenameChat(chat.id)}
                          autoFocus
                          className="w-full rounded border border-white/20 bg-[#2a2a2a] px-2 py-1 text-xs text-white outline-none"
                        />
                      </form>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => selectConversation(chat.id)}
                          className={`flex-1 truncate rounded-lg px-2.5 py-2 text-left text-sm transition ${
                            activeId === chat.id
                              ? "bg-[#212121] text-white"
                              : "text-neutral-300 hover:bg-[#212121]/70 hover:text-white"
                          }`}
                        >
                          {chat.title}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setRenamingChatId(chat.id);
                            setRenameDraft(chat.title);
                          }}
                          aria-label="Rename chat"
                          title="Rename chat"
                          className="hidden rounded p-1 text-neutral-500 hover:text-white group-hover:block"
                        >
                          <Pencil className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteChat(chat.id)}
                          aria-label="Delete chat"
                          title="Delete chat"
                          className="hidden rounded p-1 text-neutral-500 hover:text-rose-400 group-hover:block"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </>
                    )}
                  </li>
                ))}
            </ul>
          )}
        </div>

        <div className="space-y-1 border-t border-white/10 p-2.5">
          {authUser ? (
            <div className="flex items-center justify-between gap-2 rounded-lg bg-[#212121] px-2.5 py-2 text-xs">
              <button
                type="button"
                onClick={() => setProfileModalOpen(true)}
                className="flex min-w-0 flex-1 items-center gap-2 text-left hover:opacity-90"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-[11px] font-bold text-emerald-300">
                  {authUser.full_name.slice(0, 2).toUpperCase()}
                </span>
                <div className="min-w-0">
                  <p className="truncate font-medium text-white">{authUser.full_name}</p>
                  <p className="truncate text-[10px] text-emerald-400">Profile · Synced</p>
                </div>
              </button>
              <button
                type="button"
                onClick={handleLogout}
                title="Sign out"
                className="rounded p-1 text-neutral-400 hover:text-white"
                aria-label="Sign out"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-xs font-medium text-neutral-200 hover:bg-[#212121] hover:text-white"
              >
                <span className="inline-flex items-center gap-2">
                  <LogIn className="h-3.5 w-3.5 text-neutral-400" />
                  Sign in · Sync Chats
                </span>
                <User className="h-3.5 w-3.5 text-neutral-500" />
              </button>
              <button
                type="button"
                onClick={() => setProfileModalOpen(true)}
                className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-xs font-medium text-neutral-300 hover:bg-[#212121] hover:text-white"
              >
                <span className="inline-flex items-center gap-2">
                  <User className="h-3.5 w-3.5 text-neutral-400" />
                  Study Profile &amp; Prefs
                </span>
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => setRightTab("keys")}
            className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-xs font-medium text-neutral-300 hover:bg-[#212121] hover:text-white"
          >
            <span className="inline-flex items-center gap-2">
              <KeyRound className="h-3.5 w-3.5 text-neutral-400" />
              API Key Pool
            </span>
            <span className="rounded-full bg-[#2f2f2f] px-2 py-0.5 text-[11px] text-neutral-300">
              {keys.length}
            </span>
          </button>
          <Link
            href="/"
            className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs text-neutral-400 hover:bg-[#212121] hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Chatrix Home
          </Link>
        </div>
      </aside>

      {/* Center Chat Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar */}
        <header className="flex items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg p-2 text-neutral-400 hover:bg-[#2f2f2f] hover:text-white lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            {!sidebarOpen && (
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                className="hidden rounded-lg p-2 text-neutral-400 hover:bg-[#2f2f2f] hover:text-white lg:inline-flex"
                aria-label="Open sidebar"
              >
                <PanelLeftOpen className="h-4 w-4" />
              </button>
            )}

            <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-[#2f2f2f] px-3.5 py-1.5 text-xs font-medium text-neutral-100">
              <Bot className="h-3.5 w-3.5 text-neutral-300" />
              <select
                value={task}
                onChange={(e) => setTask(e.target.value as "auto" | "study" | "code" | "reasoning" | "fast")}
                aria-label="Auto Key-Swap mode"
                className="bg-transparent font-medium text-neutral-100 outline-none"
              >
                <option value="auto" className="bg-[#212121]">Auto Key-Swap (Best Free Pool)</option>
                <option value="study" className="bg-[#212121]">Auto Key-Swap · Study Tutor (70B/2.5)</option>
                <option value="code" className="bg-[#212121]">Auto Key-Swap · Lab Code (Codestral/Qwen)</option>
                <option value="reasoning" className="bg-[#212121]">Auto Key-Swap · Deep Reasoning (R1/120B)</option>
                <option value="fast" className="bg-[#212121]">Auto Key-Swap · Ultra-Fast (8B/Flash)</option>
              </select>
            </div>

            <button
              type="button"
              onClick={startNewChat}
              title="New chat"
              className="rounded-full border border-white/10 p-1.5 text-neutral-300 hover:bg-[#2f2f2f] hover:text-white"
              aria-label="New chat"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            {authUser ? (
              <button
                type="button"
                onClick={() => setProfileModalOpen(true)}
                className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-[#2a2a2a] px-3 py-1.5 text-xs font-medium text-emerald-300 transition hover:border-emerald-400/50 hover:bg-[#333333]"
                title="Open Student Profile & Preferences"
              >
                <span className="flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500/25 text-[9px] font-bold">
                  {authUser.full_name.slice(0, 2).toUpperCase()}
                </span>
                <span className="hidden sm:inline">{authUser.full_name}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#2f2f2f] px-3 py-1.5 text-xs font-semibold text-white transition hover:border-white/30 hover:bg-[#3a3a3a]"
              >
                <LogIn className="h-3.5 w-3.5" />
                <span>Sign in</span>
              </button>
            )}
            {messages.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={exportActiveChat}
                  title="Export chat as Markdown"
                  className="hidden items-center gap-1 rounded-full border border-white/10 bg-[#2f2f2f] px-2.5 py-1.5 text-[11px] font-medium text-neutral-200 hover:border-white/25 sm:inline-flex"
                >
                  <Download className="h-3.5 w-3.5" /> Export .md
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  title="Print or Save as PDF"
                  className="hidden items-center gap-1 rounded-full border border-white/10 bg-[#2f2f2f] px-2.5 py-1.5 text-[11px] font-medium text-neutral-200 hover:border-white/25 sm:inline-flex"
                >
                  <Printer className="h-3.5 w-3.5" /> PDF
                </button>
              </>
            )}
            {activeSkillId && (
              <span className="hidden rounded-full border border-white/15 bg-[#2a2a2a] px-2.5 py-1 text-[11px] text-neutral-200 sm:inline-flex">
                Skill: {STUDY_SKILLS.find((s) => s.id === activeSkillId)?.name}
              </span>
            )}
            <button
              type="button"
              onClick={() => setRightTab(rightTab ? null : "skills")}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-[#2f2f2f] px-3 py-1.5 text-xs font-medium text-neutral-200 hover:border-white/25 hover:text-white lg:hidden"
            >
              <Sparkles className="h-3.5 w-3.5" /> Tools
            </button>
          </div>
        </header>

        {/* Empty State vs Active Conversation */}
        {messages.length === 0 ? (
          <main className="flex flex-1 flex-col items-center justify-center px-4 pb-16">
            <div className="flex items-center gap-3">
              <Bot className="h-7 w-7 text-neutral-200" />
              <h1 className="text-center text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                What would you like to study today?
              </h1>
            </div>

            <div className="mt-5 flex max-w-2xl flex-wrap justify-center gap-2">
              {QUICK_CHIPS.map((chip) => (
                <button
                  key={chip.label}
                  type="button"
                  onClick={() => sendMessage(chip.prompt, chip.task as "auto" | "study" | "code")}
                  className="rounded-full border border-white/15 bg-[#2a2a2a] px-4 py-1.5 text-xs font-medium text-neutral-200 transition hover:border-white/30 hover:bg-[#333333] hover:text-white"
                >
                  {chip.label}
                </button>
              ))}
            </div>

            <div className="mt-6 flex w-full justify-center">{composerBox}</div>
          </main>
        ) : (
          <>
            <main className="flex-1 overflow-y-auto px-4 py-6 sm:px-8">
              <div className="mx-auto max-w-3xl space-y-6">
                {messages.map((m) => (
                  <div
                    key={m.id}
                    className={`group flex flex-col ${m.role === "user" ? "items-end" : "items-start"}`}
                  >
                    <div
                      className={`max-w-[90%] rounded-2xl px-4 py-3 text-sm leading-relaxed sm:max-w-[82%] ${
                        m.role === "user" ? "bg-[#2f2f2f] text-white" : "text-neutral-100"
                      }`}
                    >
                      {m.role === "assistant" ? (
                        <MarkdownMessage content={m.content || "..."} />
                      ) : editingMsgId === m.id ? (
                        <div className="min-w-[240px] space-y-2">
                          <textarea
                            value={editDraft}
                            onChange={(e) => setEditDraft(e.target.value)}
                            rows={3}
                            className="w-full rounded-lg border border-white/20 bg-[#1e1e1e] p-2 text-sm text-white outline-none"
                          />
                          <div className="flex justify-end gap-2 text-xs">
                            <button
                              type="button"
                              onClick={() => setEditingMsgId(null)}
                              className="rounded-lg border border-white/15 px-2.5 py-1 text-neutral-300 hover:bg-[#3a3a3a]"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => saveEditedUserMessage(m.id)}
                              className="rounded-lg bg-white px-2.5 py-1 font-semibold text-[#171717] hover:bg-neutral-200"
                            >
                              Save &amp; Resend
                            </button>
                          </div>
                        </div>
                      ) : (
                        <p className="whitespace-pre-wrap">{m.content}</p>
                      )}
                    </div>
                    {m.role === "user" && editingMsgId !== m.id && (
                      <div className="mt-1 flex items-center gap-2 px-1 text-[11px] text-neutral-500 opacity-0 transition group-hover:opacity-100">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingMsgId(m.id);
                            setEditDraft(m.content);
                          }}
                          className="inline-flex items-center gap-1 hover:text-neutral-200"
                        >
                          <Pencil className="h-3 w-3" /> Edit
                        </button>
                      </div>
                    )}
                    {m.role === "assistant" && (
                      <div className="mt-1.5 flex flex-wrap items-center gap-3 px-1 text-[11px] text-neutral-500">
                        {m.meta && <span>{m.meta}</span>}
                        <button
                          type="button"
                          onClick={() => copyText(m.id, m.content)}
                          className="inline-flex items-center gap-1 hover:text-neutral-200"
                        >
                          {copiedId === m.id ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                          {copiedId === m.id ? "Copied" : "Copy"}
                        </button>
                        <button
                          type="button"
                          onClick={() => regenerateAssistantMessage(m.id)}
                          disabled={loading}
                          className="inline-flex items-center gap-1 hover:text-neutral-200 disabled:opacity-40"
                        >
                          <RotateCcw className="h-3 w-3" /> Regenerate
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleSpeak(m.id, m.content)}
                          className="inline-flex items-center gap-1 hover:text-neutral-200"
                        >
                          {speakingMsgId === m.id ? <VolumeX className="h-3 w-3" /> : <Volume2 className="h-3 w-3" />}
                          {speakingMsgId === m.id ? "Stop" : "Listen"}
                        </button>
                        <button
                          type="button"
                          onClick={() => saveBookmark(m)}
                          className="inline-flex items-center gap-1 hover:text-neutral-200"
                        >
                          <Bookmark className="h-3 w-3" /> Pin
                        </button>
                        <button
                          type="button"
                          onClick={() => setFlashcardContent(m.content)}
                          className="inline-flex items-center gap-1 hover:text-neutral-200"
                        >
                          <Layers className="h-3 w-3" /> Flip-Cards
                        </button>
                        <button
                          type="button"
                          onClick={() => handleFeedback(m.id, 1)}
                          aria-label="Helpful"
                          className={`inline-flex items-center gap-0.5 hover:text-emerald-400 ${
                            feedbackByMsg[m.id] === 1 ? "text-emerald-400" : ""
                          }`}
                        >
                          <ThumbsUp className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleFeedback(m.id, -1)}
                          aria-label="Not helpful"
                          className={`inline-flex items-center gap-0.5 hover:text-rose-400 ${
                            feedbackByMsg[m.id] === -1 ? "text-rose-400" : ""
                          }`}
                        >
                          <ThumbsDown className="h-3 w-3" />
                        </button>
                      </div>
                    )}
                  </div>
                ))}
                {loading && <div className="text-xs text-neutral-400">Thinking via Auto Key-Swap...</div>}
                <div ref={endRef} />
              </div>
            </main>

            <footer className="flex flex-col items-center px-4 pb-4 pt-2">
              {composerBox}
              <p className="mt-2 text-center text-[11px] text-neutral-500">
                Chatrix — Open-Source AI Learning Workspace · Auto Key-Swap
              </p>
            </footer>
          </>
        )}

        {messages.length === 0 && (
          <footer className="py-3 text-center text-[11px] text-neutral-500">
            Chatrix — Open-Source AI Learning Workspace · Auto Key-Swap
          </footer>
        )}
      </div>

      {/* Right Utility Panel (Study Skills, Parameters, API Key Pool, Bookmarks) */}
      {rightTab && (
        <aside className="fixed inset-y-0 right-12 z-30 flex w-80 flex-col border-l border-white/10 bg-[#171717] shadow-2xl lg:static lg:shadow-none">
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-neutral-300">
              {rightTab === "skills" && "Study Skills"}
              {rightTab === "params" && "Model & Parameters"}
              {rightTab === "keys" && "API Key Pool"}
              {rightTab === "models" && "Free Models Catalog"}
              {rightTab === "bookmarks" && "Pinned Notes"}
            </span>
            <button
              type="button"
              onClick={() => setRightTab(null)}
              className="rounded-lg p-1 text-neutral-400 hover:bg-[#212121] hover:text-white"
              aria-label="Close right panel"
            >
              <PanelRightClose className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3.5 text-xs">
            {rightTab === "skills" && (
              <div className="space-y-2.5">
                <p className="text-neutral-400">
                  Activate a study skill to shape answers, or run a starter prompt directly.
                </p>
                {STUDY_SKILLS.map((skill) => {
                  const active = activeSkillId === skill.id;
                  return (
                    <div
                      key={skill.id}
                      className={`rounded-xl border p-3 transition ${
                        active ? "border-white/30 bg-[#262626]" : "border-white/10 bg-[#212121]"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-semibold text-white">{skill.name}</p>
                          <p className="mt-0.5 text-[11px] leading-relaxed text-neutral-400">{skill.desc}</p>
                        </div>
                      </div>
                      <div className="mt-2.5 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => toggleSkill(skill.id)}
                          className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition ${
                            active
                              ? "bg-white text-[#171717]"
                              : "border border-white/15 text-neutral-200 hover:bg-white/10"
                          }`}
                        >
                          {active ? "Active" : "Activate"}
                        </button>
                        <button
                          type="button"
                          onClick={() => sendMessage(skill.starter, "study")}
                          className="rounded-lg border border-white/10 px-2.5 py-1 text-[11px] text-neutral-300 hover:bg-white/10 hover:text-white"
                        >
                          Run starter →
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {rightTab === "params" && (
              <div className="space-y-4">
                <div>
                  <div className="flex justify-between text-neutral-300">
                    <span>Temperature</span>
                    <span className="font-mono">{temperature.toFixed(1)}</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="1.2"
                    step="0.1"
                    value={temperature}
                    onChange={(e) => setTemperature(parseFloat(e.target.value))}
                    className="mt-2 w-full accent-white"
                  />
                  <p className="mt-1 text-[11px] text-neutral-500">
                    Lower = factual exam answers; higher = creative brainstorming.
                  </p>
                </div>

                <div>
                  <div className="flex justify-between text-neutral-300">
                    <span>Max Output Tokens</span>
                    <span className="font-mono">{maxTokens}</span>
                  </div>
                  <input
                    type="range"
                    min="256"
                    max="4096"
                    step="128"
                    value={maxTokens}
                    onChange={(e) => setMaxTokens(parseInt(e.target.value, 10))}
                    className="mt-2 w-full accent-white"
                  />
                </div>

                <label className="flex items-center justify-between rounded-xl border border-white/10 bg-[#212121] p-3">
                  <div>
                    <span className="block font-medium text-neutral-200">Prompt Compression</span>
                    <span className="text-[11px] text-neutral-500">Trim extra whitespace to save free-tier tokens</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={compressPrompt}
                    onChange={(e) => setCompressPrompt(e.target.checked)}
                    className="h-4 w-4 accent-white"
                  />
                </label>

                <div>
                  <label className="block font-medium text-neutral-300">Custom System Instructions</label>
                  <textarea
                    rows={5}
                    value={customSystemPrompt}
                    onChange={(e) => setCustomSystemPrompt(e.target.value)}
                    placeholder="e.g. Answer in concise 5-mark bullet points for Anna University exams..."
                    className="mt-2 w-full rounded-xl border border-white/10 bg-[#212121] p-2.5 text-xs text-white placeholder-neutral-500 outline-none focus:border-white/25"
                  />
                </div>
              </div>
            )}

            {rightTab === "keys" && (
              <div className="space-y-4">
                <p className="text-neutral-400">
                  <strong>Community Hosted Pool</strong> gives you {hostedUsage?.daily_limit ?? 30} free requests/day
                  with hidden server keys{hostedUsage ? ` (${hostedUsage.daily_used}/${hostedUsage.daily_limit} used today)` : ""}.
                  Add your own keys below for <strong>unlimited</strong> chats — personal keys stay only in your browser (never saved on our server).
                </p>
                <form onSubmit={addKey} className="space-y-2.5 rounded-xl border border-white/10 bg-[#212121] p-3">
                  <div>
                    <label className="block text-[11px] font-medium text-neutral-300">Provider</label>
                    <select
                      value={newProvider}
                      onChange={(e) => setNewProvider(e.target.value as ProviderId)}
                      className="mt-1 w-full rounded-lg border border-white/10 bg-[#2f2f2f] px-2.5 py-1.5 text-xs text-white outline-none"
                    >
                      <optgroup label="Free Cloud Providers">
                        <option value="groq">Groq</option>
                        <option value="gemini">Google Gemini</option>
                        <option value="cerebras">Cerebras</option>
                        <option value="openrouter">OpenRouter</option>
                        <option value="nvidia">NVIDIA NIM</option>
                        <option value="cohere">Cohere</option>
                        <option value="cloudflare">Cloudflare Workers AI</option>
                        <option value="huggingface">HuggingFace Router</option>
                        <option value="mistral">Mistral</option>
                        <option value="zhipu">Z.ai (Zhipu)</option>
                        <option value="opencode">OpenCode Zen</option>
                        <option value="requesty">Requesty</option>
                        <option value="sealion">SEA-LION</option>
                        <option value="navyai">NavyAI</option>
                        <option value="longcat">LongCat</option>
                        <option value="orcarouter">OrcaRouter</option>
                      </optgroup>
                      <optgroup label="Paid / BYOK Providers">
                        <option value="openai">OpenAI (GPT-4o / 4.1 / o3-mini)</option>
                        <option value="deepseek">DeepSeek (Chat / Reasoner)</option>
                        <option value="xai">xAI (Grok 3 / Mini)</option>
                        <option value="together">Together AI</option>
                      </optgroup>
                      <optgroup label="Custom Endpoint">
                        <option value="custom">Custom (OpenAI-Compatible)</option>
                      </optgroup>
                    </select>
                  </div>
                  {newProvider === "cloudflare" && (
                    <div>
                      <label className="block text-[11px] font-medium text-neutral-300">Cloudflare Account ID</label>
                      <input
                        type="text"
                        value={newBaseUrl}
                        onChange={(e) => setNewBaseUrl(e.target.value)}
                        placeholder="32-char Cloudflare Account ID"
                        className="mt-1 w-full rounded-lg border border-white/10 bg-[#2f2f2f] px-2.5 py-1.5 text-xs text-white outline-none"
                      />
                    </div>
                  )}
                  {newProvider === "custom" && (
                    <>
                      <div>
                        <label className="block text-[11px] font-medium text-neutral-300">Base URL (https://...)</label>
                        <input
                          type="url"
                          value={newBaseUrl}
                          onChange={(e) => setNewBaseUrl(e.target.value)}
                          placeholder="https://api.example.com/v1"
                          className="mt-1 w-full rounded-lg border border-white/10 bg-[#2f2f2f] px-2.5 py-1.5 text-xs text-white outline-none"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[11px] font-medium text-neutral-300">Model ID</label>
                          <input
                            type="text"
                            value={newModelOverride}
                            onChange={(e) => setNewModelOverride(e.target.value)}
                            placeholder="deepseek-v3.1"
                            className="mt-1 w-full rounded-lg border border-white/10 bg-[#2f2f2f] px-2.5 py-1.5 text-xs text-white outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-medium text-neutral-300">Group (optional)</label>
                          <input
                            type="text"
                            value={newGroupLabel}
                            onChange={(e) => setNewGroupLabel(e.target.value)}
                            placeholder="work-relays"
                            className="mt-1 w-full rounded-lg border border-white/10 bg-[#2f2f2f] px-2.5 py-1.5 text-xs text-white outline-none"
                          />
                        </div>
                      </div>
                    </>
                  )}
                  <div>
                    <div className="flex items-center justify-between">
                      <label className="text-[11px] font-medium text-neutral-300">API Key</label>
                      <a
                        href={PROVIDER_LINKS[newProvider].url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[11px] text-sky-400 hover:underline"
                      >
                        Get free key →
                      </a>
                    </div>
                    <input
                      type="password"
                      value={newKeyValue}
                      onChange={(e) => setNewKeyValue(e.target.value)}
                      placeholder={PROVIDER_LINKS[newProvider].placeholder}
                      className="mt-1 w-full rounded-lg border border-white/10 bg-[#2f2f2f] px-2.5 py-1.5 text-xs text-white outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-neutral-300">Label (optional)</label>
                    <input
                      type="text"
                      value={newKeyLabel}
                      onChange={(e) => setNewKeyLabel(e.target.value)}
                      placeholder="e.g. Groq Key #1"
                      className="mt-1 w-full rounded-lg border border-white/10 bg-[#2f2f2f] px-2.5 py-1.5 text-xs text-white outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-white px-3 py-2 text-xs font-semibold text-[#171717] hover:bg-neutral-200"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Key to Pool
                  </button>
                </form>

                {/* Chatrix Unified Endpoint Builder */}
                <div className="space-y-2 rounded-xl border border-amber-400/20 bg-[#212121] p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                      Chatrix Endpoint (/api/v1)
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const rand = `cx-${Math.random().toString(36).slice(2, 10)}${Math.random().toString(36).slice(2, 8)}`;
                        navigator.clipboard?.writeText(rand);
                        setEndpointNotice(`Generated & copied: ${rand}`);
                      }}
                      className="rounded-md bg-amber-400/15 px-2 py-0.5 text-[11px] font-semibold text-amber-300 hover:bg-amber-400/25"
                    >
                      Generate cx- Key
                    </button>
                  </div>
                  <p className="text-[11px] text-neutral-400">
                    Use one OpenAI-compatible Base URL in Cursor, Python, or curl with automatic 429 key-swapping:
                  </p>
                  <div className="flex items-center justify-between gap-2 rounded-lg bg-[#171717] px-2.5 py-1.5 font-mono text-[11px] text-neutral-200">
                    <span className="truncate">https://chatrix-ai-app.vercel.app/api/v1</span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText("https://chatrix-ai-app.vercel.app/api/v1");
                        setEndpointNotice("Copied /api/v1 Base URL");
                      }}
                      className="shrink-0 text-sky-400 hover:underline"
                    >
                      Copy
                    </button>
                  </div>
                  {endpointNotice && <p className="text-[11px] text-emerald-400">{endpointNotice}</p>}
                </div>

                <div className="space-y-2">
                  {keys.length === 0 ? (
                    <p className="text-center text-neutral-500">No keys added yet.</p>
                  ) : (
                    keys.map((k) => {
                      const status = keyHealth[k.id];
                      return (
                        <div
                          key={k.id}
                          className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 ${
                            k.enabled === false ? "border-white/5 bg-[#1a1a1a] opacity-60" : "border-white/10 bg-[#212121]"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={k.enabled !== false}
                            onChange={() => toggleKeyEnabled(k.id)}
                            aria-label="Enable or disable key"
                            className="h-3.5 w-3.5 accent-white"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-medium text-white">{k.label}</p>
                            <p className="text-[10px] uppercase text-neutral-400">
                              {k.provider} · ••••{k.apiKey.slice(-4)}
                            </p>
                            {status && status !== "testing" && (
                              <p className={`mt-0.5 text-[10px] ${status.ok ? "text-emerald-400" : "text-rose-400"}`}>
                                {status.msg}
                              </p>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => testStoredKey(k)}
                            disabled={status === "testing"}
                            className="rounded-md border border-white/10 px-2 py-1 text-[10px] font-medium text-neutral-200 hover:bg-white/10 disabled:opacity-50"
                          >
                            {status === "testing" ? "..." : "Test"}
                          </button>
                          <button
                            type="button"
                            onClick={() => removeKey(k.id)}
                            className="rounded p-1 text-neutral-400 hover:text-rose-400"
                            aria-label="Remove key"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}

            {rightTab === "models" && (
              <div className="space-y-2.5">
                <p className="text-neutral-400">
                  Chatrix multi-provider routing across cloud &amp; BYOK endpoints. Add keys for any provider in{" "}
                  <strong>API Key Pool</strong>.
                </p>
                {(Object.keys(PROVIDER_LINKS) as ProviderId[]).map((pid) => {
                  const info = PROVIDER_LINKS[pid];
                  const count = keys.filter((k) => k.provider === pid).length;
                  return (
                    <div key={pid} className="rounded-xl border border-white/10 bg-[#212121] p-3">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-white">{info.name}</span>
                        <span className="rounded-full bg-[#2f2f2f] px-2 py-0.5 text-[10px] text-neutral-300">
                          {info.context} · {count} keys
                        </span>
                      </div>
                      <p className="mt-1 font-mono text-[10px] text-neutral-400">{info.models}</p>
                    </div>
                  );
                })}
              </div>
            )}

            {rightTab === "bookmarks" && (
              <div className="space-y-2.5">
                {bookmarks.length > 0 && (
                  <button
                    type="button"
                    onClick={exportBookmarks}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-[#212121] px-3 py-2 text-xs font-medium text-neutral-200 hover:bg-[#2f2f2f]"
                  >
                    <Download className="h-3.5 w-3.5" /> Export Pinned Notes (.md)
                  </button>
                )}
                {bookmarks.length === 0 ? (
                  <p className="text-neutral-500">
                    Click <strong>Pin</strong> under any AI answer to save study notes here for quick exam revision.
                  </p>
                ) : (
                  bookmarks.map((bm) => (
                    <div key={bm.id} className="rounded-xl border border-white/10 bg-[#212121] p-3">
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-semibold text-white">{bm.title}</p>
                        <button
                          type="button"
                          onClick={() => setBookmarks((prev) => prev.filter((x) => x.id !== bm.id))}
                          className="text-neutral-500 hover:text-rose-400"
                          aria-label="Remove bookmark"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <p className="mt-1.5 line-clamp-4 whitespace-pre-wrap text-[11px] text-neutral-400">
                        {bm.content}
                      </p>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </aside>
      )}

      {/* Slim Right Icon Rail (LibreChat-style) */}
      <nav
        aria-label="Workspace tools"
        className="z-40 flex w-12 shrink-0 flex-col items-center gap-2 border-l border-white/10 bg-[#171717] py-3"
      >
        <button
          type="button"
          onClick={() => setRightTab(rightTab === "skills" ? null : "skills")}
          title="Study Skills"
          className={`rounded-xl p-2.5 transition ${
            rightTab === "skills" ? "bg-[#2f2f2f] text-white" : "text-neutral-400 hover:bg-[#212121] hover:text-white"
          }`}
          aria-label="Study Skills"
        >
          <Sparkles className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => setRightTab(rightTab === "params" ? null : "params")}
          title="Parameters"
          className={`rounded-xl p-2.5 transition ${
            rightTab === "params" ? "bg-[#2f2f2f] text-white" : "text-neutral-400 hover:bg-[#212121] hover:text-white"
          }`}
          aria-label="Model Parameters"
        >
          <SlidersHorizontal className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => setRightTab(rightTab === "keys" ? null : "keys")}
          title="API Key Pool"
          className={`relative rounded-xl p-2.5 transition ${
            rightTab === "keys" ? "bg-[#2f2f2f] text-white" : "text-neutral-400 hover:bg-[#212121] hover:text-white"
          }`}
          aria-label="API Key Pool"
        >
          <KeyRound className="h-4 w-4" />
          {keys.length > 0 && (
            <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-emerald-400" />
          )}
        </button>
        <button
          type="button"
          onClick={() => setRightTab(rightTab === "models" ? null : "models")}
          title="Free Models Catalog"
          className={`rounded-xl p-2.5 transition ${
            rightTab === "models" ? "bg-[#2f2f2f] text-white" : "text-neutral-400 hover:bg-[#212121] hover:text-white"
          }`}
          aria-label="Models Catalog"
        >
          <Cpu className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => setRightTab(rightTab === "bookmarks" ? null : "bookmarks")}
          title="Pinned Notes"
          className={`rounded-xl p-2.5 transition ${
            rightTab === "bookmarks"
              ? "bg-[#2f2f2f] text-white"
              : "text-neutral-400 hover:bg-[#212121] hover:text-white"
          }`}
          aria-label="Pinned Notes"
        >
          <Bookmark className="h-4 w-4" />
        </button>
      </nav>
      {flashcardContent && (
        <FlashcardDeckModal content={flashcardContent} onClose={() => setFlashcardContent(null)} />
      )}
      {profileModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-white/10 bg-[#1e1e1e] p-6 text-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500/20 text-sm font-bold text-emerald-300">
                  {authUser ? authUser.full_name.slice(0, 2).toUpperCase() : "ST"}
                </div>
                <div>
                  <h2 className="text-base font-semibold">
                    {authUser ? authUser.full_name : "Guest Learning Profile"}
                  </h2>
                  <p className="text-xs text-neutral-400">
                    {authUser ? `${authUser.email} · Synced to Neon` : "Sign in to sync chats across devices"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setProfileModalOpen(false)}
                className="rounded-lg p-1.5 text-neutral-400 hover:bg-[#2f2f2f]"
                aria-label="Close profile modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-4 text-xs">
              <div className="rounded-xl border border-white/10 bg-[#171717] p-3.5">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-neutral-300">Community Hosted Quota</span>
                  <span className="font-mono text-emerald-300">
                    {hostedUsage ? `${hostedUsage.daily_used}/${hostedUsage.daily_limit} today` : "30 free/day"}
                  </span>
                </div>
                {hostedUsage && (
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#2f2f2f]">
                    <div
                      className="h-full rounded-full bg-emerald-400 transition-all"
                      style={{
                        width: `${Math.min(100, Math.round((hostedUsage.daily_used / Math.max(1, hostedUsage.daily_limit)) * 100))}%`,
                      }}
                    />
                  </div>
                )}
                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] text-neutral-400">
                    {chats.length} conversation(s) · {keys.length} personal key(s)
                  </span>
                  <div className="flex gap-2">
                    {authToken && (
                      <button
                        type="button"
                        onClick={() => syncCloudConversations(authToken)}
                        className="rounded-lg border border-white/15 px-2.5 py-1 text-[11px] font-medium text-neutral-200 hover:bg-[#2a2a2a]"
                      >
                        Sync Now
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setProfileModalOpen(false);
                        setRightTab("keys");
                      }}
                      className="rounded-lg bg-amber-400/15 px-2.5 py-1 text-[11px] font-semibold text-amber-300 hover:bg-amber-400/25"
                    >
                      API Key Pool
                    </button>
                  </div>
                </div>
              </div>

              <div className="space-y-3 rounded-xl border border-white/10 bg-[#171717] p-3.5">
                <p className="font-semibold text-neutral-200">Learning &amp; Study Preferences</p>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] text-neutral-400">Field / Subject</label>
                    <input
                      type="text"
                      value={studentDept}
                      onChange={(e) => setStudentDept(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-white/10 bg-[#2a2a2a] px-2.5 py-1.5 text-xs text-white outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-neutral-400">Level / Goal</label>
                    <input
                      type="text"
                      value={studentSem}
                      onChange={(e) => setStudentSem(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-white/10 bg-[#2a2a2a] px-2.5 py-1.5 text-xs text-white outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-neutral-400">Preferred Language</label>
                    <select
                      value={studentLang}
                      onChange={(e) => setStudentLang(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-white/10 bg-[#2a2a2a] px-2.5 py-1.5 text-xs text-white outline-none"
                    >
                      <option>English</option>
                      <option>Tamil + English (Tanglish)</option>
                      <option>Hindi + English</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-neutral-400">Explanation Style</label>
                    <select
                      value={studentStyle}
                      onChange={(e) => setStudentStyle(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-white/10 bg-[#2a2a2a] px-2.5 py-1.5 text-xs text-white outline-none"
                    >
                      <option>Exam-Focused (2/5/16 marks)</option>
                      <option>Step-by-Step Beginner</option>
                      <option>Deep Technical</option>
                    </select>
                  </div>
                </div>
                <div className="flex items-center justify-between pt-1">
                  <span className="text-[11px] text-emerald-400">{profileSavedNotice || ""}</span>
                  <button
                    type="button"
                    onClick={() => {
                      localStorage.setItem(
                        "chatrix_profile_prefs_v1",
                        JSON.stringify({ dept: studentDept, sem: studentSem, lang: studentLang, style: studentStyle }),
                      );
                      setProfileSavedNotice("Saved preferences!");
                      setTimeout(() => setProfileSavedNotice(null), 2500);
                    }}
                    className="rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-[#171717] hover:bg-neutral-200"
                  >
                    Save Preferences
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between pt-1">
                {authUser ? (
                  <button
                    type="button"
                    onClick={() => {
                      handleLogout();
                      setProfileModalOpen(false);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/20"
                  >
                    <LogOut className="h-3.5 w-3.5" /> Sign Out
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setProfileModalOpen(false);
                      setAuthModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-[#171717] hover:bg-neutral-200"
                  >
                    <LogIn className="h-3.5 w-3.5" /> Sign in with Google / Email
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setProfileModalOpen(false)}
                  className="rounded-lg border border-white/10 px-3 py-1.5 text-xs text-neutral-300 hover:bg-[#2a2a2a]"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {authModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#1e1e1e] p-6 text-white shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">
                {authMode === "login" ? "Sign in to sync your chats" : "Create Your Account"}
              </h2>
              <button
                type="button"
                onClick={() => setAuthModalOpen(false)}
                className="rounded-lg p-1.5 text-neutral-400 hover:bg-[#2f2f2f]"
                aria-label="Close login modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1 text-xs text-neutral-400">
              Your conversations sync to Neon PostgreSQL so you can continue from any device.
            </p>
            <div className="mt-4">
              {googleEnabled ? (
                <button
                  type="button"
                  onClick={handleGoogleLogin}
                  disabled={authLoading}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white px-4 py-2.5 text-xs font-semibold text-[#171717] transition hover:bg-neutral-200 disabled:opacity-50"
                >
                  <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden>
                    <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5c-.3 1.5-1.1 2.8-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.7z"/>
                    <path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.2 0-5.9-2.1-6.9-5H1.1v3.1C3.1 21.3 7.2 24 12 24z"/>
                    <path fill="#FBBC05" d="M5.1 14.3c-.2-.7-.4-1.5-.4-2.3s.1-1.6.4-2.3V6.6H1.1C.4 8.2 0 10.1 0 12s.4 3.8 1.1 5.4l4-3.1z"/>
                    <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4C18 1.2 15.2 0 12 0 7.2 0 3.1 2.7 1.1 6.6l4 3.1c1-2.9 3.7-4.9 6.9-4.9z"/>
                  </svg>
                  Continue with Google
                </button>
              ) : (
                <div className="rounded-xl border border-white/10 bg-[#171717] px-3 py-2 text-center text-[11px] text-neutral-400">
                  Google Sign-In activates automatically once <code className="text-neutral-200">GOOGLE_CLIENT_ID</code> &{" "}
                  <code className="text-neutral-200">GOOGLE_CLIENT_SECRET</code> are set on the backend.
                </div>
              )}
            </div>
            <div className="mt-3 flex gap-2 rounded-xl bg-[#171717] p-1 text-xs">
              <button
                type="button"
                onClick={() => {
                  setAuthMode("login");
                  setAuthError(null);
                }}
                className={`flex-1 rounded-lg py-1.5 font-medium ${
                  authMode === "login" ? "bg-[#2f2f2f] text-white" : "text-neutral-400"
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode("register");
                  setAuthError(null);
                }}
                className={`flex-1 rounded-lg py-1.5 font-medium ${
                  authMode === "register" ? "bg-[#2f2f2f] text-white" : "text-neutral-400"
                }`}
              >
                Create Account
              </button>
            </div>
            <form onSubmit={handleAuthSubmit} className="mt-4 space-y-3 text-xs">
              {authMode === "register" && (
                <div>
                  <label className="block text-neutral-300">Full Name</label>
                  <input
                    type="text"
                    required
                    value={authName}
                    onChange={(e) => setAuthName(e.target.value)}
                    placeholder="e.g. Arunachalam N"
                    className="mt-1 w-full rounded-lg border border-white/10 bg-[#2f2f2f] px-3 py-2 text-white outline-none"
                  />
                </div>
              )}
              <div>
                <label className="block text-neutral-300">Email</label>
                <input
                  type="email"
                  required
                  value={authEmail}
                  onChange={(e) => setAuthEmail(e.target.value)}
                  placeholder="student@college.edu"
                  className="mt-1 w-full rounded-lg border border-white/10 bg-[#2f2f2f] px-3 py-2 text-white outline-none"
                />
              </div>
              <div>
                <label className="block text-neutral-300">Password</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  className="mt-1 w-full rounded-lg border border-white/10 bg-[#2f2f2f] px-3 py-2 text-white outline-none"
                />
              </div>
              {authError && <p className="text-rose-400">{authError}</p>}
              <button
                type="submit"
                disabled={authLoading}
                className="w-full rounded-lg bg-white py-2.5 text-xs font-semibold text-[#171717] hover:bg-neutral-200 disabled:opacity-50"
              >
                {authLoading ? "Please wait..." : authMode === "login" ? "Sign In" : "Create Account"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
