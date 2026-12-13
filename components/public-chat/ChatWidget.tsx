"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import ChatButton from "./ChatButton";
import ChatWindow from "./ChatWindow";
import { supabase } from "@/app/[locale]/supabase-client";
import { Message, Conversation, MessageAttachment } from "@/app/[locale]/types/chat";
import { toast } from "sonner";

// Custom hook for real-time chat logic
function usePublicChatRealtime() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [username, setUsername] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [hasMore, setHasMore] = useState(true);
  const [oldestMessageCreatedAt, setOldestMessageCreatedAt] = useState<string | null>(null);
  const pageSize = 50;

  const sortAndDedupeMessages = useCallback((items: Message[]) => {
    const map = new Map<string, Message>();
    for (const item of items) {
      map.set(item.id, item);
    }
    return Array.from(map.values()).sort(
      (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
    );
  }, []);

  const fetchMessages = useCallback(async (conversationId: string) => {
    const { data, error } = await supabase
      .from("messages")
      .select(`
        *,
        users(*),
          conversations (*)    
      `)
      .eq("conversation_id", conversationId)
      .order("created_at", { ascending: false })
      .limit(pageSize);

    if (error) {
      console.error("Error fetching messages:", error);
      toast.error("Failed to load chat messages.");
    } else {
      const list = (data || []).reverse();
      setMessages(list);
      setHasMore((data || []).length === pageSize);
      setOldestMessageCreatedAt(list[0]?.created_at || null);
    }
  }, []);

  const loadOlderMessages = useCallback(async () => {
    if (!conversation || !oldestMessageCreatedAt || !hasMore) return;
    const { data, error } = await supabase
      .from("messages")
      .select(`
        *      `)
      .eq("conversation_id", conversation.id)
      .lt("created_at", oldestMessageCreatedAt)
      .order("created_at", { ascending: false })
      .limit(pageSize);

    if (error) {
      console.error("Error loading older messages:", error);
      return;
    }

    const older = (data || []).reverse();
    setMessages((current) => sortAndDedupeMessages([...older, ...current]));
    setHasMore((data || []).length === pageSize);
    if (older.length > 0) {
      setOldestMessageCreatedAt(older[0].created_at);
    }
  }, [conversation, oldestMessageCreatedAt, hasMore, sortAndDedupeMessages]);

  const setupUserAndConversation = useCallback(async () => {
    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      let currentUserId: string;
      let currentUsername: string;

      if (user) {
        currentUserId = user.id;
        const { data: profile } = await supabase
          .from("users")
          .select("username")
          .eq("id", user.id)
          .single();
        currentUsername = profile?.username || user.email || "User";
      } else {
        let storedGuestId = localStorage.getItem("guest_id");
        if (!storedGuestId) {
          storedGuestId = crypto.randomUUID();
          localStorage.setItem("guest_id", storedGuestId);
        }
        currentUserId = storedGuestId;
        currentUsername = "Guest";
      }

      setUserId(currentUserId);
      setUsername(currentUsername);

      // Fetch or create conversation
      let { data: conv, error: convError } = await supabase
        .from("conversations")
        .select("*")
        .eq("user_id", currentUserId)
        .eq("status", "active")
        .single();

      if (convError && convError.code !== "PGRST116") {
        console.error("Error fetching conversation:", convError);
      }

      if (!conv) {
        const { data: newConv, error: createError } = await supabase
          .from("conversations")
          .upsert({
            user_id: currentUserId,
            status: "active"
          })
          .select("*")
          .single();

        if (createError) {
          console.error("Error creating conversation:", createError);
          toast.error("Failed to start conversation.");
        } else {
          conv = newConv;
        }
      }

      if (conv) {
        setConversation(conv);
        await fetchMessages(conv.id);
      }
    } catch (err) {
      console.error("Setup error:", err);
    } finally {
      setLoading(false);
    }
  }, [fetchMessages]);

  useEffect(() => {
    setupUserAndConversation();
  }, [setupUserAndConversation]);

  useEffect(() => {
    if (!conversation) return;

    const channel = supabase
      .channel(`chat:${conversation.id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `conversation_id=eq.${conversation.id}`
        },
        async (payload) => {
          const newMessage = payload.new as Message;
          setMessages((current) => {
            if (current.some((msg) => msg.id === newMessage.id)) return current;
            return sortAndDedupeMessages([...current, { ...newMessage, attachments: [] }]);
          });
        }
      )
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "message_attachments",
        },
        (payload) => {
          const newAttachment = payload.new as MessageAttachment;
          setMessages((current) =>
            current.map((msg) =>
              msg.id === newAttachment.message_id
                ? {
                  ...msg,
                  attachments: [
                    ...(msg.attachments || []).filter((item) => item.id !== newAttachment.id),
                    newAttachment,
                  ],
                }
                : msg,
            ),
          );
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [conversation, sortAndDedupeMessages]);

  const sendMessage = useCallback(async (text: string, files?: File[]) => {
    if ((!text && (!files || files.length === 0)) || !conversation || !userId) return;

    const messageId = crypto.randomUUID();
    const optimisticMessage: any = {
      id: messageId,
      conversation_id: conversation.id,
      sender_id: userId,
      message: text,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      attachments: []
    };

    // Optimistic update
    setMessages((current) => sortAndDedupeMessages([...current, optimisticMessage]));

    try {
      // 1. Insert message
      const { error: msgError } = await supabase.from("messages").insert({
        id: messageId,
        conversation_id: conversation.id,
        sender_id: userId,
        message: text
      });

      if (msgError) throw msgError;

      // 2. Upload and insert attachments if any
      if (files && files.length > 0) {
        for (const file of files) {
          const fileExt = file.name.split('.').pop();
          const fileName = `${crypto.randomUUID()}.${fileExt}`;
          const filePath = `${userId}/${fileName}`;

          const { error: uploadError } = await supabase.storage
            .from("chat-files")
            .upload(filePath, file);

          if (uploadError) throw uploadError;

          const { data: { publicUrl } } = supabase.storage
            .from("chat-files")
            .getPublicUrl(filePath);

          await supabase.from("message_attachments").insert({
            message_id: messageId,
            file_url: publicUrl,
            file_type: file.type,
            file_name: file.name,
            file_size: file.size
          });
        }
      }
      await supabase
        .from("conversations")
        .update({ updated_at: new Date().toISOString() })
        .eq("id", conversation.id);

      setMessages((current) =>
        current.map((msg) => (msg.id === messageId ? { ...msg, optimistic: false } : msg)),
      );
    } catch (error) {
      console.error("Error sending message:", error);
      toast.error("Failed to send message.");
      setMessages((current) => current.filter((msg) => msg.id !== messageId));
    }
  }, [conversation, userId, sortAndDedupeMessages]);

  return { messages, sendMessage, userId, loading, username, loadOlderMessages, hasMore };
}

export default function ChatWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const { messages, sendMessage, userId, username, loadOlderMessages, hasMore } = usePublicChatRealtime();
  const chatWindowRef = useRef<HTMLDivElement>(null);

  const toggleChat = () => {
    setIsOpen(!isOpen);
  };

  useEffect(() => {
    if (isOpen && chatWindowRef.current) {
      chatWindowRef.current.scrollTop = chatWindowRef.current.scrollHeight;
    }
  }, [messages, isOpen]);

  return (
    <div className="fixed bottom-6 bg-red-500  min-h-screen z-48">
      <ChatButton isOpen={isOpen} onClick={toggleChat} />
      <AnimatePresence>
        {isOpen && (
          <ChatWindow
            onClose={toggleChat}
            messages={messages}
            onSendMessage={sendMessage}
            currentUserId={userId}
            chatWindowRef={chatWindowRef}
            username={username}
            onLoadOlderMessages={() => void loadOlderMessages()}
            hasMore={hasMore}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
