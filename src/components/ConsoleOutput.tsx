import { useEffect, useRef } from 'react';
import { Terminal, X, ChevronDown } from 'lucide-react';
import type { ConsoleMessage } from '../types';

interface ConsoleOutputProps {
  messages: ConsoleMessage[];
  isExpanded: boolean;
  onToggle: () => void;
  onClear: () => void;
}

export function ConsoleOutput({
  messages,
  isExpanded,
  onToggle,
  onClear,
}: ConsoleOutputProps) {
  const bottomRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    if (isExpanded && bottomRef.current) {
      bottomRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isExpanded]);

  const getMessageColor = (type: ConsoleMessage['type']) => {
    switch (type) {
      case 'success':
        return 'text-green-400';
      case 'error':
        return 'text-red-400';
      case 'warning':
        return 'text-yellow-400';
      default:
        return 'text-text-secondary';
    }
  };

  const getMessagePrefix = (type: ConsoleMessage['type']) => {
    switch (type) {
      case 'success':
        return '[OK]';
      case 'error':
        return '[ERR]';
      case 'warning':
        return '[WARN]';
      default:
        return '>';
    }
  };

  return (
    <div className={`fixed bottom-0 left-0 right-0 bg-bg-secondary border-t border-accent/30 transition-all duration-300 ${
      isExpanded ? 'h-64' : 'h-12'
    }`}>
      {/* Header */}
      <div
        className="flex items-center justify-between px-4 h-12 cursor-pointer hover:bg-accent/5 transition-colors"
        onClick={onToggle}
      >
        <div className="flex items-center gap-2">
          <Terminal className="w-4 h-4 text-accent" />
          <span className="text-sm font-medium text-text-primary">Console Output</span>
          {messages.length > 0 && (
            <span className="px-2 py-0.5 text-xs bg-accent/20 text-accent rounded-full">
              {messages.length}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {isExpanded && messages.length > 0 && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onClear();
              }}
              className="p-1 hover:bg-accent/20 rounded transition-colors"
              title="Clear console"
            >
              <X className="w-4 h-4 text-text-secondary" />
            </button>
          )}
          <ChevronDown className={`w-4 h-4 text-text-secondary transition-transform ${
            isExpanded ? 'rotate-180' : ''
          }`} />
        </div>
      </div>

      {/* Content */}
      {isExpanded && (
        <div className="h-52 overflow-y-auto px-4 py-2 font-mono text-sm">
          {messages.length === 0 ? (
            <div className="text-text-secondary/50 italic">
              Console output will appear here...
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`py-0.5 ${getMessageColor(msg.type)}`}
              >
                <span className="text-text-secondary/50">
                  [{msg.timestamp.toLocaleTimeString()}]
                </span>{' '}
                <span className="font-semibold">{getMessagePrefix(msg.type)}</span>{' '}
                {msg.message}
              </div>
            ))
          )}
          <div ref={bottomRef} />
        </div>
      )}
    </div>
  );
}

export default ConsoleOutput;
