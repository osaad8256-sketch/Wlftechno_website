"use client";

import { Download, FileText, Image as ImageIcon, ExternalLink } from "lucide-react";
import Image from "next/image";

interface FilePreviewProps {
  fileUrl: string;
  fileType: string | null;
}

export default function FilePreview({ fileUrl, fileType }: FilePreviewProps) {
  if (!fileUrl) return null;

  const isImage = fileType?.startsWith("image/");
  const isPdf = fileType === "application/pdf";

  return (
    <div className="mt-2 rounded-xl border border-[#c7d2fe] flex items-center gap-3 group transition-all duration-200 ">
      {isImage ? (
        <div className="relative w-16 h-16 rounded-lg overflow-hidden border border-[#c7d2fe]">
          <Image src={fileUrl} alt="file preview" layout="fill" objectFit="cover" />
          <a 
            href={fileUrl} 
            target="_blank" 
            rel="noopener noreferrer" 
            className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity"
          >
            <ExternalLink className="w-4 h-4 text-white" />
          </a>
        </div>
      ) : (
        <div className="w-10 h-10 rounded-lg bg-[#dbeafe] flex items-center justify-center text-[#1d4ed8]">
          {isPdf ? <FileText className="w-5 h-5" /> : <Download className="w-5 h-5" />}
        </div>
      )}
      {!isImage && (
        <div className="flex flex-col flex-1 min-w-0">
          <a 
            href={fileUrl} 
            target="_blank" 
            rel="noopener noreferrer" 
            className="text-[12px] font-bold text-[#1e1b4b] truncate hover:text-[#3730a3]"
          >
            {isPdf ? "View PDF Document" : "Download Attachment"}
          </a>
          <span className="text-[10px] text-[#4c1d95] font-medium">
            {isPdf ? "PDF File" : "Attachment"}
          </span>
        </div>
      )}
    </div>
  );
}
