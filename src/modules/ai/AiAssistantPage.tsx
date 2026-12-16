import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Bot, Check, KeyRound, Loader2, Send, ShieldCheck, Trash2, TriangleAlert, WandSparkles } from 'lucide-react';
import { PageHeader, Button, Card, CardContent, CardHeader, CardTitle, Input } from '@/components/ui';
import { supabase } from '@/lib/supabase';

type Provider = 'gemini' | 'claude' | 'deepseek';
type ChatMessage = { role: 'user' | 'assistant'; content: string; provider?: string; model?: string };
type AiStatus = { configured: boolean; provider: Provider | null; model: string | null; updatedAt: string | null };
const PROVIDERS: { id: Provider; name: string; defaultModel: string; hint: string }[] = [
  { id: 'gemini', name: 'Google Gemini', defaultModel: 'gemini-2.5-flash', hint: 'Use a Gemini API key from Google AI Studio.' },
  { id: 'claude', name: 'Anthropic Claude', defaultModel: 'claude-3-5-haiku-latest', hint: 'Use an Anthropic API key. Confirm the model is available to your account.' },
  { id: 'deepseek', name: 'DeepSeek', defaultModel: 'deepseek-chat', hint: 'Use a DeepSeek API key from the official platform.' },
];

export default function AiAssistantPage() {
  const [status, setStatus] = useState<AiStatus>({ configured: false, provider: null, model: null, updatedAt: null });
  const [provider, setProvider] = useState<Provider>('gemini');
  const [model, setModel] = useState(PROVIDERS[0].defaultModel);
  const [apiKey, setApiKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [statusError, setStatusError] = useState('');
  const [notice, setNotice] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [question, setQuestion] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);
  const selectedProvider = PROVIDERS.find((item) => item.id === provider)!;

  const callAi = useCallback(async (body: Record<string, unknown>) => {
    const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
    if (sessionError || !sessionData.session?.access_token) throw new Error('Your session has expired. Sign in again.');
    const { data, error } = await supabase.functions.invoke('school-ai', { body });
    if (error) {
      const context = (error as { context?: Response }).context;
      if (context) {
        try { const parsed = await context.json(); if (parsed?.error) throw new Error(parsed.error); } catch (reason) {
          if (reason instanceof Error && reason.message !== 'Unexpected end of JSON input') throw reason;
        }
      }
      throw new Error(error.message || 'Could not contact the AI service.');
    }
    if (data?.error) throw new Error(data.error);
    return data;
  }, []);

  const refreshStatus = useCallback(async () => {
    try {
      setStatusError('');
      const result = await callAi({ action: 'status' });
      setStatus(result);
      if (result.provider) {
        setProvider(result.provider);
        setModel(result.model || PROVIDERS.find((item) => item.id === result.provider)?.defaultModel || '');
      }
    } catch (error) { setStatusError(error instanceof Error ? error.message : 'Unable to load AI settings.'); }
  }, [callAi]);

  useEffect(() => { void refreshStatus(); }, [refreshStatus]);
  useEffect(() => { scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' }); }, [messages, busy]);

  const saveConfig = async (event: FormEvent) => {
    event.preventDefault();
    if (!apiKey.trim()) { setStatusError('Enter an API key to save or replace the provider key.'); return; }
    setBusy(true); setStatusError(''); setNotice('');
    try {
      await callAi({ action: 'save_config', provider, model: model.trim(), apiKey: apiKey.trim() });
      setApiKey(''); setNotice('Provider configuration saved securely. The key is not stored in this browser.'); await refreshStatus();
    } catch (error) { setStatusError(error instanceof Error ? error.message : 'Could not save provider settings.'); }
    finally { setBusy(false); }
  };

  const removeConfig = async () => {
    if (!window.confirm('Remove the saved AI provider key? This disables the assistant until another key is saved.')) return;
    setBusy(true); setStatusError(''); setNotice('');
    try { await callAi({ action: 'remove_config' }); setStatus({ configured: false, provider: null, model: null, updatedAt: null }); setMessages([]); setNotice('Saved provider configuration removed.'); }
    catch (error) { setStatusError(error instanceof Error ? error.message : 'Could not remove provider configuration.'); }
    finally { setBusy(false); }
  };

  const sendQuestion = async (event: FormEvent) => {
    event.preventDefault(); const text = question.trim();
    if (!text || busy || !status.configured) return;
    setQuestion(''); setMessages((current) => [...current, { role: 'user', content: text }]); setBusy(true); setStatusError('');
    try { const result = await callAi({ action: 'chat', message: text }); setMessages((current) => [...current, { role: 'assistant', content: String(result.answer || 'No answer returned.'), provider: result.provider, model: result.model }]); }
    catch (error) { setMessages((current) => [...current, { role: 'assistant', content: `Request failed: ${error instanceof Error ? error.message : 'Unknown error'}` }]); }
    finally { setBusy(false); }
  };

  return <div className="space-y-6 pb-12">
    <PageHeader title="AI Assistant" description="Configure a provider and ask questions about aggregate school analytics. Write actions are intentionally disabled in this initial release." />
    <div className="grid gap-6 xl:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
      <Card className="min-w-0">
        <CardHeader><CardTitle className="flex items-center gap-2"><KeyRound className="h-5 w-5 text-primary" /> Provider configuration</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-start gap-3 rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-3 text-sm"><ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" /><div><p className="font-medium">Server-side encrypted API key</p><p className="mt-1 text-muted-foreground">The key is sent only to the Edge Function and encrypted before database storage. It is never saved in localStorage or returned to the page.</p></div></div>
          {status.configured && <div className="rounded-lg border border-border bg-muted/40 p-3 text-sm"><p className="font-medium flex items-center gap-2"><Check className="h-4 w-4 text-emerald-600" /> Provider configuration saved</p><p className="mt-1 text-muted-foreground">{status.provider} · {status.model}</p><p className="mt-1 text-xs text-muted-foreground">This indicates saved configuration, not a live API health check.</p></div>}
          <form className="space-y-4" onSubmit={saveConfig}>
            <div className="space-y-1.5"><label className="text-sm font-medium" htmlFor="ai-provider">Provider</label><select id="ai-provider" value={provider} onChange={(event) => { const next = event.target.value as Provider; setProvider(next); setModel(PROVIDERS.find((item) => item.id === next)!.defaultModel); }} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">{PROVIDERS.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select><p className="text-xs text-muted-foreground">{selectedProvider.hint}</p></div>
            <div className="space-y-1.5"><label className="text-sm font-medium" htmlFor="ai-model">Model ID</label><Input id="ai-model" value={model} onChange={(event) => setModel(event.target.value)} maxLength={100} autoComplete="off" required /></div>
            <div className="space-y-1.5"><label className="text-sm font-medium" htmlFor="ai-key">API key</label><Input id="ai-key" type="password" value={apiKey} onChange={(event) => setApiKey(event.target.value)} placeholder={status.configured ? 'Enter a new key to replace the saved key' : 'Paste provider API key'} autoComplete="new-password" maxLength={500} required /><p className="text-xs text-muted-foreground">The saved key cannot be revealed. Enter a new key to replace it.</p></div>
            <Button type="submit" disabled={busy || !apiKey.trim()} className="w-full">{busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Check className="mr-2 h-4 w-4" />} Save provider securely</Button>
          </form>
          {status.configured && <Button type="button" variant="outline" className="w-full text-destructive" disabled={busy} onClick={removeConfig}><Trash2 className="mr-2 h-4 w-4" /> Remove saved key</Button>}
          {notice && <p role="status" className="text-sm text-emerald-700 dark:text-emerald-300">{notice}</p>}{statusError && <p role="alert" className="text-sm text-destructive">{statusError}</p>}
          <div className="border-t border-border pt-4 text-xs leading-relaxed text-muted-foreground"><p className="flex items-center gap-2 font-medium text-foreground"><TriangleAlert className="h-4 w-4 text-amber-600" /> Initial release limitations</p><ul className="mt-2 list-disc space-y-1 pl-5"><li>Admin-only access; up to 30 requests per hour per user.</li><li>Only aggregate student counts, attendance status counts and subject mark summaries are provided to the model.</li><li>Student import, attendance writes, mark edits, parent queries and message sending are not enabled.</li><li>Operational data still stored in browser storage is unavailable to this service.</li></ul></div>
        </CardContent>
      </Card>
      <Card className="flex min-w-0 flex-col overflow-hidden">
        <CardHeader className="border-b border-border"><CardTitle className="flex items-center gap-2"><Bot className="h-5 w-5 text-primary" /> School analytics chat</CardTitle><p className="text-sm text-muted-foreground">Ask questions about aggregate records in Supabase or general school administration.</p></CardHeader>
        <CardContent className="flex min-h-[560px] flex-1 flex-col p-0">
          <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5" aria-live="polite">
            {messages.length === 0 && <div className="flex min-h-[430px] flex-col items-center justify-center text-center"><div className="mb-4 rounded-2xl bg-primary/10 p-4"><WandSparkles className="h-8 w-8 text-primary" /></div><h3 className="font-semibold">What would you like to know?</h3><p className="mt-2 max-w-md text-sm text-muted-foreground">Start with aggregate questions. Answers depend on the data actually stored in Supabase.</p><div className="mt-5 grid w-full max-w-lg gap-2 sm:grid-cols-2">{['How many student records are stored?', 'Summarize recorded attendance statuses', 'What are the average recorded marks by subject?', 'What data is missing for school analytics?'].map((example) => <button key={example} type="button" disabled={!status.configured || busy} onClick={() => setQuestion(example)} className="rounded-xl border border-border p-3 text-left text-sm transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50">{example}</button>)}</div></div>}
            {messages.map((message, index) => <div key={`${index}-${message.role}`} className={`flex gap-3 ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}><div className={`max-w-[92%] whitespace-pre-wrap break-words rounded-2xl px-4 py-3 text-sm leading-relaxed ${message.role === 'user' ? 'bg-primary text-primary-foreground' : 'border border-border bg-muted/50 text-foreground'}`}>{message.content}{message.provider && <p className="mt-2 border-t border-border/60 pt-2 text-[10px] text-muted-foreground">{message.provider} · {message.model} · Aggregate data only</p>}</div></div>)}
            {busy && <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Processing securely…</div>}
          </div>
          <form onSubmit={sendQuestion} className="flex gap-2 border-t border-border p-3 sm:p-4"><Input value={question} onChange={(event) => setQuestion(event.target.value)} placeholder={status.configured ? 'Ask about school aggregates…' : 'Configure an AI provider first'} maxLength={3000} disabled={!status.configured || busy} aria-label="Question for AI assistant" /><Button type="submit" disabled={!status.configured || busy || !question.trim()} aria-label="Send question"><Send className="h-4 w-4" /></Button></form>
          <div className="px-4 pb-3 text-[11px] text-muted-foreground">AI can make mistakes. Verify important findings in the ERP. Do not paste personal student data into prompts.</div>
        </CardContent>
      </Card>
    </div>
  </div>;
}
