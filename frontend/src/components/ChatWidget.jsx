import React, { useState, useEffect, useRef } from 'react';
import { ArrowUp, MessageCircle, Sparkles, X } from 'lucide-react';
import axios from 'axios';
import { Button } from './ui/button';
import { cn } from '@/lib/utils';

const SUGGESTIONS = [
  'How does ATS scoring work?',
  'What can the optimizer do?',
  'What is the tech stack of this app?',
  'Give me a professional resume tip.',
];

const ChatWidget = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [messages, setMessages] = useState([
    {
      sender: 'bot',
      text: "Hi! I'm your Resume AI assistant. Ask me how the app works, how to use the optimizer, or for general ATS tips.",
    },
  ]);
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen]);

  useEffect(() => {
    if (isOpen) inputRef.current?.focus();
    const onKey = (e) => e.key === 'Escape' && setIsOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen]);

  const handleSend = async (textToSend) => {
    const text = textToSend || message;
    if (!text.trim()) return;

    setMessages((prev) => [...prev, { sender: 'user', text }]);
    setMessage('');
    setIsLoading(true);

    try {
      const response = await axios.post('/api/chat', {
        message: text,
        history: messages.slice(1), // exclude welcome message
      });
      setMessages((prev) => [...prev, { sender: 'bot', text: response.data.text }]);
    } catch (err) {
      console.error(err);
      setMessages((prev) => [
        ...prev,
        { sender: 'bot', text: "Sorry — I couldn't reach the assistant right now. Please try again in a moment." },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed right-4 bottom-4 z-40 flex flex-col items-end gap-3 sm:right-6 sm:bottom-6">
      {isOpen && (
        <section
          aria-label="Resume AI assistant"
          className="flex h-[min(560px,calc(100dvh-7rem))] w-[calc(100vw-2rem)] origin-bottom-right animate-pop-in flex-col overflow-hidden rounded-2xl border bg-popover text-popover-foreground shadow-2xl shadow-black/15 sm:w-[380px]"
        >
          <header className="flex items-center gap-3 border-b px-4 py-3">
            <div className="flex size-8 items-center justify-center rounded-lg bg-linear-to-br from-brand/80 to-brand text-white">
              <Sparkles className="size-4" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold">Resume AI assistant</div>
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <span className="size-1.5 rounded-full bg-success" /> Online
              </div>
            </div>
            <Button variant="muted" size="icon-sm" onClick={() => setIsOpen(false)} aria-label="Close assistant">
              <X />
            </Button>
          </header>

          <div className="scrollbar-thin flex flex-1 flex-col gap-3 overflow-y-auto px-4 py-4" aria-live="polite">
            {messages.map((msg, idx) => (
              <div key={idx} className={cn('flex', msg.sender === 'user' ? 'justify-end' : 'justify-start')}>
                <div
                  className={cn(
                    'max-w-[85%] rounded-2xl px-3.5 py-2 text-[13.5px] leading-relaxed whitespace-pre-wrap',
                    msg.sender === 'user'
                      ? 'rounded-br-md bg-primary text-primary-foreground'
                      : 'rounded-bl-md bg-muted text-foreground'
                  )}
                >
                  {msg.text}
                </div>
              </div>
            ))}

            {isLoading && (
              <div className="flex">
                <div className="flex items-center gap-1 rounded-2xl rounded-bl-md bg-muted px-3.5 py-3">
                  {[0, 0.15, 0.3].map((d) => (
                    <span
                      key={d}
                      className="size-1.5 animate-typing rounded-full bg-muted-foreground"
                      style={{ animationDelay: `${d}s` }}
                    />
                  ))}
                </div>
              </div>
            )}

            {messages.length === 1 && !isLoading && (
              <div className="mt-2 grid gap-1.5">
                <div className="text-xs font-medium text-muted-foreground">Try asking</div>
                {SUGGESTIONS.map((sug) => (
                  <button
                    key={sug}
                    type="button"
                    onClick={() => handleSend(sug)}
                    className="w-fit cursor-pointer rounded-full border bg-card px-3 py-1.5 text-left text-xs transition-colors outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/30"
                  >
                    {sug}
                  </button>
                ))}
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          <form
            onSubmit={(e) => { e.preventDefault(); handleSend(); }}
            className="border-t p-3"
          >
            <div className="flex items-center gap-2 rounded-xl border bg-card px-3 py-1.5 transition-shadow focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/20 dark:bg-white/[0.025]">
              <input
                ref={inputRef}
                type="text"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Ask a question…"
                aria-label="Message"
                disabled={isLoading}
                className="h-8 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground/70"
              />
              <Button
                type="submit"
                size="icon-sm"
                className="size-7 rounded-lg"
                disabled={!message.trim() || isLoading}
                aria-label="Send"
              >
                <ArrowUp />
              </Button>
            </div>
          </form>
        </section>
      )}

      <button
        type="button"
        onClick={() => setIsOpen((o) => !o)}
        aria-label={isOpen ? 'Close assistant' : 'Open assistant'}
        aria-expanded={isOpen}
        className="flex size-12 cursor-pointer items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg shadow-black/20 ring-1 ring-black/5 transition-transform outline-none hover:scale-105 focus-visible:ring-[3px] focus-visible:ring-ring/50 active:scale-95"
      >
        {isOpen ? <X className="size-5" /> : <MessageCircle className="size-5" />}
      </button>
    </div>
  );
};

export default ChatWidget;
