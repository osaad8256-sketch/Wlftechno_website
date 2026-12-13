export interface Conversation {
  id: string;
  user_id: string;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface Message {
  id: string;
  conversation_id: string;
  sender_id: string;
  message: string;
  user_id:string | null;
  guest_id : string ;
  username:string;
  file_url:string | null;
  file_type:string | null;
  created_at: string;
  updated_at: string;
  attachments?: MessageAttachment[];
  optimistic?: boolean;
}

export interface MessageAttachment {
  id: string;
  message_id: string;
  file_url: string;
  file_type: string;
  guest_id:string;
  file_name: string;
  file_size: number;
  created_at: string;
}

export interface SendMessagePayload {
  message: string;
  files?: File[];
}

export type MessageSide = 'user' | 'other';
