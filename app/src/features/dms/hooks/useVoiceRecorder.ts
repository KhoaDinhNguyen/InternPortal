import { useEffect, useRef, useState } from "react";
import type { DmAttachment } from "../types";
import { blobToDataUrl, MAX_VOICE_SECONDS, newAttachmentId } from "../utils/dmAttachment";

/** Whether this browser can record from the microphone */
export const voiceRecordingSupported = () =>
  typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== "undefined";

/**
 * Records a voice message from the microphone with MediaRecorder.
 * - `start` asks for the microphone (the browser prompts the first time)
 * - `stop` finishes and hands the clip to `onRecorded`; `cancel` throws it away
 * - Recording stops on its own after MAX_VOICE_SECONDS
 * `error` explains a blocked or missing microphone.
 */
export function useVoiceRecorder(onRecorded: (clip: DmAttachment) => void) {
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState("");

  const recorderRef = useRef<MediaRecorder | null>(null);
  const keepRef = useRef(true);
  const timerRef = useRef<number | undefined>(undefined);
  // The latest callback, so a recording started before a re-render still reaches it
  const onRecordedRef = useRef(onRecorded);
  useEffect(() => {
    onRecordedRef.current = onRecorded;
  }, [onRecorded]);

  // Leaving the page (or switching chats) mid-recording drops the clip and frees the microphone
  useEffect(
    () => () => {
      keepRef.current = false;
      if (recorderRef.current?.state === "recording") recorderRef.current.stop();
      window.clearInterval(timerRef.current);
    },
    [],
  );

  async function start() {
    setError("");
    if (!voiceRecordingSupported()) return setError("This browser can't record audio.");

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      return setError("Microphone access was blocked. Allow it in your browser's site settings, then try again.");
    }

    const recorder = new MediaRecorder(stream);
    const chunks: Blob[] = [];
    const startedAt = Date.now();
    keepRef.current = true;

    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };
    recorder.onstop = async () => {
      stream.getTracks().forEach((t) => t.stop());
      window.clearInterval(timerRef.current);
      recorderRef.current = null;
      setRecording(false);
      setElapsed(0);

      const durationSec = Math.max(1, Math.round((Date.now() - startedAt) / 1000));
      if (!keepRef.current || chunks.length === 0) return;

      const blob = new Blob(chunks, { type: recorder.mimeType || "audio/webm" });
      const url = await blobToDataUrl(blob);
      onRecordedRef.current({ id: newAttachmentId(), kind: "audio", url, name: "voice-message.webm", durationSec });
    };

    recorderRef.current = recorder;
    recorder.start();
    setRecording(true);
    setElapsed(0);
    timerRef.current = window.setInterval(() => {
      const seconds = (Date.now() - startedAt) / 1000;
      setElapsed(Math.floor(seconds));
      if (seconds >= MAX_VOICE_SECONDS && recorder.state === "recording") recorder.stop();
    }, 250);
  }

  function finish(keep: boolean) {
    keepRef.current = keep;
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
  }

  return { recording, elapsed, error, start, stop: () => finish(true), cancel: () => finish(false) };
}
