"use client"
import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '@/app/[locale]/supabase-client';
import type {  SendMessagePayload } from '@/app/[locale]/types/chat';
import { formatDistanceToNow } from 'date-fns';

export function usePublicChat() {
  const [messages, setMessages] = useState<any[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [inputValue, setInputValue] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [guestId, setGuestId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const channelRef = useRef<any>(null);

  // Load/store guest ID
  useEffect(() => {
    if (typeof window !== 'undefined') {
      let id = localStorage.getItem('chat_guest_id');
      if (!id) {
        id = crypto.randomUUID();
        localStorage.setItem('chat_guest_id', id);
      }
      setGuestId(id);
    }
  }, []);

  // Fetch initial messages
  useEffect(() => {
    if (!isOpen) return;
    fetchMessages();
  }, [isOpen]);

  // Realtime subscription
  useEffect(() => {
    if (!isOpen || !guestId) return;

    fetchMessages();

    // Subscribe to new messages
    channelRef.current = supabase
      .channel('public-chat-messages')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
        },
        (payload) => {
          const newMessage: any = payload.new;
          setMessages((prev) => {
            // Dedupe
            if (prev.some((m) => m.id === newMessage.id)) return prev;
            return [...prev, newMessage];
          });
        }
      )
      .subscribe();

    return () => {
      if (channelRef.current) {
        supabase.removeChannel(channelRef.current);
      }
    };
  }, [isOpen, guestId]);

  const fetchMessages = useCallback(async () => {
    const { data, error } = await supabase
      .from('messages')
      .select('*')
      .order('created_at', { ascending: true })
      .limit(50);
    if (error) console.error('Error fetching messages:', error);
    else setMessages(data || []);
  }, []);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

const sendMessage = useCallback(async (payload: SendMessagePayload) => {
  if (!payload.message.trim() || isSending || !guestId) return;

  setIsSending(true);

  const tempId = crypto.randomUUID();

  const optimisticMessage: any = {
    id: tempId,
    user_id: null,
    guest_id: guestId,
    username: "You",
    message: payload.message,
    file_url: null,
    file_type: null,
    created_at: new Date().toISOString(),
  };

  setMessages((prev) => [...prev, optimisticMessage]);
  setInputValue("");

  try {
    const { data: { session } } = await supabase.auth.getSession();

    const insertPayload = {
      conversation_id: null, // لو عندك conversation حطه هنا
      user_id: session?.user?.id || null,
      guest_id: session?.user?.id ? null : guestId,
      message: payload.message,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    const { data, error } = await supabase
      .from("messages")
      .insert(insertPayload)
      .select()
      .single();

    if (error) throw error;

    setMessages((prev) =>
      prev.map((m) => (m.id === tempId ? data : m))
    );

  } catch (error) {
    console.error(error);
    setMessages((prev) => prev.filter((m) => m.id !== tempId));
  } finally {
    setIsSending(false);
  }
}, [guestId, isSending]);

  const uploadFile = useCallback(async (file: File): Promise<{url: string, type: string}> => {
    const fileExt = file.name.split('.').pop();
    const fileName = `${crypto.randomUUID()}.${fileExt}`;
    const { data, error } = await supabase.storage
      .from('chat-files')
      .upload(`public/${fileName}`, file, { upsert: true });

    if (error) throw error;

    const { data: { publicUrl } } = supabase.storage
      .from('chat-files')
      .getPublicUrl(`public/${fileName}`);

    return {
      url: publicUrl,
      type: file.type.startsWith('image/') ? 'image' : file.type.startsWith('application/pdf') ? 'pdf' : 'file',
    };
  }, []);

  return {
    messages,
    isOpen,
    setIsOpen,
    inputValue,
    setInputValue,
    isSending,
    sendMessage,
    uploadFile,
    guestId,
    messagesEndRef,
  };
}
