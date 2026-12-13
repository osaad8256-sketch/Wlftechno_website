// components/verification/FaceVerification.tsx
"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { useTranslations, useLocale } from "next-intl";
import { Button } from "@/components/ui/button";
import { Loader2, Camera, Video, X, CheckCircle, AlertCircle, Eye, RefreshCw, UserCheck, UserX } from "lucide-react";
import { v4 as uuidv4 } from "uuid";
import { supabase } from "@/app/[locale]/supabase-client";
import { toast } from "sonner";

// --- CONFIGURATION ---
// These should ideally be in your .env file
const YOLO_API_URL = process.env.NEXT_PUBLIC_YOLO_API_URL || "https://api.yolo-example.com/detect"; 
const YOLO_API_TOKEN = process.env.NEXT_PUBLIC_YOLO_API_TOKEN || "YOUR_BEARER_TOKEN_HERE";
const DETECTION_INTERVAL_MS = 2000; // 2 seconds
const MIN_CONFIDENCE = 0.6;
const VIDEO_RECORD_DURATION_MS = 7000; // 7 seconds (within 5-10s range)

interface FaceVerificationProps {
  onComplete: (videoUrl: string, verificationData?: any) => void;
  initialVideo?: string | null;
  verificationId?: string;
}

export function FaceVerification({ onComplete, initialVideo, verificationId }: FaceVerificationProps) {
  const t = useTranslations("verification");
  const locale = useLocale();
  
  // UI States
  const [loading, setLoading] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [verificationStatus, setVerificationStatus] = useState<"idle" | "detecting" | "verified" | "not_detected" | "error">("idle");
  const [recording, setRecording] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [videoPreview, setVideoPreview] = useState<string | null>(initialVideo || null);
  const [countdown, setCountdown] = useState(0);

  // Refs for persistent values without re-renders
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const detectionIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const isVerifiedRef = useRef(false);

  /**
   * Stop all camera tracks and clear intervals
   */
  const stopAll = useCallback(() => {
    if (videoRef.current?.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach(track => track.stop());
      videoRef.current.srcObject = null;
    }
    if (detectionIntervalRef.current) {
      clearInterval(detectionIntervalRef.current);
      detectionIntervalRef.current = null;
    }
    setCameraActive(false);
  }, []);

  /**
   * Start recording the verification video
   */
  const startRecording = useCallback(async () => {
    if (!videoRef.current?.srcObject) return;

    try {
      setRecording(true);
      chunksRef.current = [];
      const stream = videoRef.current.srcObject as MediaStream;
      
      // Determine supported mime type
      const mimeType = MediaRecorder.isTypeSupported("video/webm") ? "video/webm" : "video/mp4";
      const mediaRecorder = new MediaRecorder(stream, { mimeType });
      mediaRecorderRef.current = mediaRecorder;

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      mediaRecorder.onstop = async () => {
        const videoBlob = new Blob(chunksRef.current, { type: mimeType });
        const videoUrl = URL.createObjectURL(videoBlob);
        setVideoPreview(videoUrl);
        handleUpload(videoBlob, mimeType);
      };

      mediaRecorder.start();
      setCountdown(Math.floor(VIDEO_RECORD_DURATION_MS / 1000));

      const timer = setInterval(() => {
        setCountdown((prev) => {
          if (prev <= 1) {
            clearInterval(timer);
            if (mediaRecorder.state === "recording") {
              mediaRecorder.stop();
              stopAll();
            }
            setRecording(false);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);

    } catch (err: any) {
      console.error("Recording error:", err);
      setError(`Recording failed: ${err.message}`);
      setRecording(false);
    }
  }, [stopAll]);

  /**
   * Upload video and save metadata to Supabase
   */
  const handleUpload = async (videoBlob: Blob, mimeType: string) => {
    try {
      setUploading(true);
      setError(null);

      const { data: userData, error: userError } = await supabase.auth.getUser();
      if (userError || !userData.user) throw new Error("Authentication required");
      
      const userId = userData.user.id;
      const vidId = uuidv4();
      const extension = mimeType.includes("mp4") ? "mp4" : "webm";
      const fileName = `verifications/${userId}/${vidId}.${extension}`;

      // 1. Upload to Supabase Storage
      const { error: uploadError } = await supabase.storage
        .from("installmentData")
        .upload(fileName, videoBlob, { contentType: mimeType, upsert: true });

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from("installmentData")
        .getPublicUrl(fileName);

      // 2. Save metadata to Supabase Database
      const { error: dbError } = await supabase
        .from("verification_videos")
        .insert({
          video_id: vidId,
          user_id: userId,
          verification_id: verificationId || null,
          video_url: publicUrl,
          status: "verified",
          created_at: new Date().toISOString()
        });

      if (dbError) console.error("Database insert error:", dbError);

      setUploading(false);
      onComplete(publicUrl, { video_id: vidId, status: "verified" });
      toast.success("Identity verified and video uploaded!");

    } catch (err: any) {
      console.error("Upload error:", err);
      setError(`Upload failed: ${err.message}`);
      setUploading(false);
    }
  };

  /**
   * Capture frame and send to YOLO API
   */
  const performDetection = useCallback(async () => {
    if (!videoRef.current || !canvasRef.current || isVerifiedRef.current) return;

    const video = videoRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");

    if (!ctx || video.readyState < 2) return;

    // Capture frame
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    try {
      setVerificationStatus("detecting");
      
      const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.8));
      if (!blob) return;

      const formData = new FormData();
      formData.append("file", blob, "frame.jpg");
      formData.append("conf", "0.25");
      formData.append("iou", "0.7");
      formData.append("imgsz", "640");

      const response = await fetch(YOLO_API_URL, {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${YOLO_API_TOKEN}`
        },
        body: formData
      });

      if (!response.ok) throw new Error(`API error: ${response.status}`);

      const data = await response.json();
      const results = data.results || [];

      // Check for human detection
      const humanFound = results.some((res: any) => 
        res.name === "person" && res.confidence >= MIN_CONFIDENCE
      );

      if (humanFound) {
        isVerifiedRef.current = true;
        setVerificationStatus("verified");
        toast.success("Human detected! Starting recording...");
        
        // Stop ONLY the detection loop, keep camera for recording
        if (detectionIntervalRef.current) {
          clearInterval(detectionIntervalRef.current);
          detectionIntervalRef.current = null;
        }

        // Start recording after a short delay for UI to update
        setTimeout(startRecording, 500);
      } else {
        setVerificationStatus("not_detected");
      }

    } catch (err: any) {
      console.error("Detection error:", err);
      setVerificationStatus("error");
      // Don't set global error yet to allow retries
    }
  }, [startRecording]);

  /**
   * Start camera and detection loop
   */
  const startCamera = async () => {
    try {
      setLoading(true);
      setError(null);
      isVerifiedRef.current = false;
      setVerificationStatus("idle");

      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } } 
      });
      
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        setCameraActive(true);
        
        // Start detection loop
        detectionIntervalRef.current = setInterval(performDetection, DETECTION_INTERVAL_MS);
      }
    } catch (err: any) {
      console.error("Camera error:", err);
      setError("Camera access denied. Please enable it in your browser settings.");
      setVerificationStatus("error");
    } finally {
      setLoading(false);
    }
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => stopAll();
  }, [stopAll]);

  const reset = () => {
    setVideoPreview(null);
    setError(null);
    startCamera();
  };

  return (
    <div className="space-y-6">
      <div className="relative aspect-[4/3] rounded-2xl overflow-hidden bg-black border-2 border-primary/20 shadow-xl">
        {!videoPreview ? (
          <>
            <video
              ref={videoRef}
              autoPlay
              muted
              playsInline
              className="w-full h-full object-cover"
            />
            <canvas ref={canvasRef} className="hidden" />
            
            {/* UI Overlays */}
            {cameraActive && (
              <div className="absolute top-4 left-4 right-4 flex justify-between items-start pointer-events-none">
                {/* Status Indicator */}
                <div className={`px-4 py-2 rounded-full text-xs font-bold flex items-center gap-2 backdrop-blur-md transition-all duration-300 ${
                  verificationStatus === "verified" ? "bg-emerald-500/90 text-white" :
                  verificationStatus === "detecting" ? "bg-blue-500/90 text-white" :
                  verificationStatus === "not_detected" ? "bg-amber-500/90 text-white" :
                  "bg-gray-800/80 text-white"
                }`}>
                  {verificationStatus === "detecting" && <Loader2 className="w-3 h-3 animate-spin" />}
                  {verificationStatus === "verified" && <UserCheck className="w-3 h-3" />}
                  {verificationStatus === "not_detected" && <UserX className="w-3 h-3" />}
                  
                  <span className="uppercase tracking-wider">
                    {verificationStatus === "verified" ? "Human detected ✔" :
                     verificationStatus === "detecting" ? "Detecting..." :
                     verificationStatus === "not_detected" ? "Not detected ❌" :
                     "Waiting..."}
                  </span>
                </div>
                
                {/* Recording Indicator */}
                {recording && (
                  <div className="bg-rose-600 text-white px-4 py-2 rounded-full text-sm font-black animate-pulse flex items-center gap-2 shadow-lg">
                    <div className="w-3 h-3 bg-white rounded-full" />
                    RECORDING {countdown}s
                  </div>
                )}
              </div>
            )}

            {!cameraActive && !loading && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-primary/5 text-center p-6">
                <Camera className="w-16 h-16 text-primary/30 mb-4" />
                <h3 className="text-xl font-bold text-white mb-2">Identity Verification</h3>
                <p className="text-white/60 text-sm mb-6 max-w-xs">
                  We'll detect if you're a real person and record a short video for verification.
                </p>
                <Button onClick={startCamera} className="px-10 py-6 text-lg rounded-xl shadow-xl">
                  Start Verification
                </Button>
              </div>
            )}

            {loading && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/40 backdrop-blur-sm">
                <Loader2 className="w-12 h-12 animate-spin text-primary" />
                <p className="text-white mt-4 font-medium">Initializing Camera...</p>
              </div>
            )}
          </>
        ) : (
          <div className="relative w-full h-full">
            <video src={videoPreview} controls className="w-full h-full object-cover" />
            <div className="absolute top-4 right-4">
              <button onClick={reset} className="bg-rose-500 text-white p-2 rounded-full hover:bg-rose-600 shadow-lg transition-transform hover:rotate-180 duration-500">
                <RefreshCw className="w-5 h-5" />
              </button>
            </div>
            {uploading && (
              <div className="absolute inset-0 bg-black/70 backdrop-blur-md flex flex-col items-center justify-center text-white p-6 text-center">
                <Loader2 className="w-16 h-16 animate-spin mb-6 text-primary" />
                <p className="font-black text-2xl mb-2">Saving Verification</p>
                <p className="text-white/60 text-sm">Please don't close this window...</p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Manual Stop Button (Optional) */}
      {!videoPreview && cameraActive && !recording && (
        <Button variant="outline" onClick={stopAll} className="w-full py-4 border-rose-500/30 text-rose-500 hover:bg-rose-50">
          Cancel Verification
        </Button>
      )}

      {/* Error Display */}
      {error && (
        <div className="bg-rose-50 rounded-2xl p-4 border border-rose-200 flex items-start gap-4 animate-in fade-in slide-in-from-top-2">
          <AlertCircle className="w-6 h-6 text-rose-500 flex-shrink-0" />
          <div className="flex-1">
            <p className="text-sm font-bold text-rose-800">Something went wrong</p>
            <p className="text-xs text-rose-700 mt-1">{error}</p>
            <Button variant="link" onClick={startCamera} className="p-0 h-auto text-rose-800 font-black mt-2 underline decoration-2">
              Try Again
            </Button>
          </div>
        </div>
      )}

      {/* Instructions */}
      <div className="bg-primary/5 rounded-2xl p-6 border border-primary/10">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
            <Eye className="w-5 h-5 text-primary" />
          </div>
          <h4 className="font-bold text-primary">How it works</h4>
        </div>
        <ul className="space-y-3 text-sm text-foreground/70">
          <li className="flex items-start gap-3">
            <div className="w-5 h-5 rounded-full bg-emerald-500/10 text-emerald-600 flex items-center justify-center text-[10px] font-bold mt-0.5">1</div>
            Look at the camera until you are detected as a person.
          </li>
          <li className="flex items-start gap-3">
            <div className="w-5 h-5 rounded-full bg-emerald-500/10 text-emerald-600 flex items-center justify-center text-[10px] font-bold mt-0.5">2</div>
            A 7-second verification video will be recorded automatically.
          </li>
          <li className="flex items-start gap-3">
            <div className="w-5 h-5 rounded-full bg-emerald-500/10 text-emerald-600 flex items-center justify-center text-[10px] font-bold mt-0.5">3</div>
            Your identity will be securely saved and you can proceed.
          </li>
        </ul>
      </div>
    </div>
  );
}
