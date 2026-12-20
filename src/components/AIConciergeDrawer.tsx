import { MessageSquare, Mic, Plus, Send, X } from 'lucide-react';
import { useState } from 'react';
import { useStore } from '../context/StoreContext';
import { formatINR } from '../lib/format';

interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
  productIds?: string[];
}

const QUICK_PROMPTS_EN = [
  'Ingredients for Sunday mutton biryani',
  'Healthy South Indian breakfast basket',
  'Festival gift box with dates & saffron',
];

const QUICK_PROMPTS_TA = [
  'பொங்கல் செய்ய தேவையான பொருட்கள்',
  'பிரியாணி சமைக்க சிறந்த அரிசி மற்றும் மசாலா',
  'ஆரோக்கியமான காலை உணவு பொருட்கள்',
];

export function AIConciergeDrawer() {
  const { language, products, conciergeOpen, setConciergeOpen, addToCart } = useStore();
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'assistant',
      text:
        language === 'ta'
          ? 'வணக்கம்! ஆசிம் சூப்பர் மார்க்கெட்டின் தனிப்பட்ட உதவியாளர் நான். நீங்கள் சமைக்க விரும்பும் உணவை கூறுங்கள் — உடனடியாக பொருட்களை பரிந்துரைக்கிறேன்.'
          : 'Welcome to Aasim Super Market. Ask for recipe ingredients, gifting ideas, or weekly staples in English or Tamil.',
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);

  if (!conciergeOpen) return null;

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || loading) return;

    const nextHistory: ChatMessage[] = [...messages, { role: 'user', text: trimmed }];
    setMessages(nextHistory);
    setInput('');
    setLoading(true);

    try {
      const res = await fetch('/api/ai/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          language,
          history: nextHistory.slice(-6).map((m) => ({ role: m.role, text: m.text })),
          catalog: products.map((p) => ({
            id: p.id,
            name: p.name,
            nameTa: p.nameTa,
            categoryId: p.categoryId,
            brand: p.brand,
            price: p.price,
            unit: p.unit,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessages((prev) => [
          ...prev,
          { role: 'assistant', text: data.error || 'Unable to reach the shopping assistant right now.' },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            text: data.reply,
            productIds: Array.isArray(data.recommendedProductIds) ? data.recommendedProductIds : [],
          },
        ]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: 'Connection error while contacting the concierge. Please try again.' },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleVoice = () => {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => any; webkitSpeechRecognition?: new () => any })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => any }).webkitSpeechRecognition;
    if (!SpeechRec) return;
    const rec = new SpeechRec();
    rec.lang = language === 'ta' ? 'ta-IN' : 'en-IN';
    rec.interimResults = false;
    setListening(true);
    rec.onresult = (event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => {
      const transcript = event.results?.[0]?.[0]?.transcript || '';
      setInput(transcript);
      setListening(false);
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    rec.start();
  };

  const prompts = language === 'ta' ? QUICK_PROMPTS_TA : QUICK_PROMPTS_EN;

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="AI Shopping Concierge">
      <div className="fixed inset-0 bg-[#061D16]/45" onClick={() => setConciergeOpen(false)} />
      <aside className="relative w-full max-w-md bg-[#FAF8F3] border-l border-[#E4DFD2] h-full flex flex-col shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 bg-[#063729] text-[#FAF8F3]">
          <div className="flex items-center gap-2.5">
            <MessageSquare className="w-5 h-5 text-[#C6A25E]" strokeWidth={1.75} />
            <div>
              <h2 className="font-display text-base font-semibold leading-tight">
                {language === 'ta' ? 'ஆசிம் உதவியாளர்' : 'Aasim Concierge'}
              </h2>
              <p className="text-[11px] text-[#D9CFB7]">
                {language === 'ta' ? 'தமிழ் & ஆங்கிலம்' : 'Bilingual Shopping Guide'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setConciergeOpen(false)}
            aria-label="Close concierge"
            className="p-2 rounded-lg text-[#FAF8F3] hover:bg-white/10 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {messages.map((m, idx) => (
            <div
              key={idx}
              className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-[88%] rounded-xl px-4 py-3 text-sm leading-relaxed ${
                  m.role === 'user'
                    ? 'bg-[#063729] text-[#FAF8F3]'
                    : 'bg-white border border-[#E4DFD2] text-[#161918]'
                }`}
              >
                {m.text}
              </div>
              {m.productIds && m.productIds.length > 0 && (
                <div className="mt-2 w-full space-y-2">
                  {m.productIds.map((pid) => {
                    const p = products.find((item) => item.id === pid);
                    if (!p) return null;
                    return (
                      <div
                        key={p.id}
                        className="flex items-center justify-between gap-3 bg-white border border-[#E4DFD2] rounded-lg px-3 py-2"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#161918] truncate">
                            {language === 'ta' ? p.nameTa : p.name}
                          </p>
                          <p className="text-[11px] text-[#666E6A] tabular-nums">
                            {p.unit} · {formatINR(p.price)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => addToCart(p)}
                          disabled={p.stock === 0}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium bg-[#063729] text-white rounded-md hover:bg-[#0B4F3B] shrink-0 cursor-pointer disabled:opacity-40"
                        >
                          <Plus className="w-3 h-3" /> Add
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ))}
          {loading && (
            <div className="text-xs text-[#666E6A] px-1">Preparing recommendations...</div>
          )}
        </div>

        <div className="px-5 py-3 border-t border-[#E4DFD2] bg-white space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {prompts.map((pr) => (
              <button
                key={pr}
                type="button"
                onClick={() => sendMessage(pr)}
                className="text-[11px] text-[#063729] bg-[#F2EEE4] hover:bg-[#E7E1D2] px-2.5 py-1 rounded-md transition-colors cursor-pointer text-left"
              >
                {pr}
              </button>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(input);
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={language === 'ta' ? 'சமையல் அல்லது பொருளை கேளுங்கள்...' : 'Ask for a recipe or ingredient...'}
              className="flex-1 px-3 py-2 text-sm bg-[#FAF8F3] border border-[#D8D1C2] rounded-lg focus:outline-none focus:border-[#063729]"
            />
            <button
              type="button"
              onClick={handleVoice}
              aria-label="Voice input"
              className={`p-2 rounded-lg border transition-colors cursor-pointer ${
                listening
                  ? 'bg-[#C6A25E] border-[#C6A25E] text-[#063729]'
                  : 'border-[#D8D1C2] text-[#063729] hover:bg-[#F2EEE4]'
              }`}
            >
              <Mic className="w-4 h-4" />
            </button>
            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label="Send message"
              className="p-2 rounded-lg bg-[#063729] text-white hover:bg-[#0B4F3B] disabled:opacity-40 cursor-pointer"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      </aside>
    </div>
  );
}
