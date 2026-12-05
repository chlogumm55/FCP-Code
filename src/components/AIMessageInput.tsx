
import {
  useRef,
  useState,
  useEffect
} from "react";

import {
  analyzeSchedulingUpdate,
  AI_PROVIDER
} from "../services/aiService";

import type {
  AIRecommendation,
  GameInfo,
  Referee
} from "../types/ai";

// ==========================================
// COMPONENT PROPERTIES
// ==========================================

type Props = {
  games: GameInfo[];

  referees: Referee[];

  onRecommendation: (
    value: AIRecommendation
  ) => void;

  onAnalysisStart: () => void;

  onAnalysisError: (
    message: string
  ) => void;

  disabled?: boolean;
};

// ==========================================
// EXAMPLE SCHEDULING MESSAGES
// ==========================================

const exampleMessages = [
  {
    label: "Referee Call-Out",
    message: "Michael Smith called out for Game 703. We need another referee."
  },
  {
    label: "Court Delay",
    message: "Court 5 is running 30 minutes behind."
  },
  {
    label: "Coach Request",
    message: "Can we get a Level 6 referee for Game 703?"
  },
  {
    label: "Specific Referee",
    message: "Can we have David Jones referee Game 703?"
  },
  {
    label: "Certification Exception",
    message: "Assign Rob Young to Game 703 even though he is only Level 4."
  },
  {
    label: "Fairness Concern",
    message: "We don't want a female referee for Game 703."
  },
  {
    label: "Missing Information",
    message: "Court 5 is delayed."
  },
  {
    label: "Experience Request",
    message: "We need a more experienced referee for Game 703."
  }
];

const MAX_MESSAGE_LENGTH = 2000;

type SpeechResultEvent = {
  resultIndex: number;
  results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>;
};
interface BrowserRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onresult: ((event: SpeechResultEvent) => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type SpeechWindow = Window & {
  SpeechRecognition?: new () => BrowserRecognition;
  webkitSpeechRecognition?: new () => BrowserRecognition;
};

// ==========================================
// AI MESSAGE INPUT
// ==========================================

export default function AIMessageInput({
  games,
  referees,
  onRecommendation,
  onAnalysisStart,
  onAnalysisError,
  disabled = false
}: Props) {
  // ========================================
  // COMPONENT STATE
  // ========================================

  const [message, setMessage] =
    useState("");

  const [loading, setLoading] =
    useState(false);

  const [error, setError] =
    useState("");

  const [voiceState, setVoiceState] = useState<"idle" | "starting" | "listening" | "stopping">("idle");
  const [voiceError, setVoiceError] = useState("");
  const recognitionRef = useRef<BrowserRecognition | null>(null);
  const voiceBusy = voiceState !== "idle";
  const speechWindow = window as SpeechWindow;
  const Recognition = speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition;

  function cancelDictation() {
    const recognition = recognitionRef.current;
    recognitionRef.current = null;
    if (recognition) {
      recognition.onstart = recognition.onend = recognition.onerror = recognition.onresult = null;
      try { recognition.abort(); } catch { /* Already stopped. */ }
    }
  }

  useEffect(() => {
    if (disabled) {
      cancelDictation();
      setVoiceState("idle");
    }
  }, [disabled]);

  function startDictation() {
    if (!Recognition || disabled || loading || requestActive.current || recognitionRef.current) return;
    setVoiceError("");
    const recognition = new Recognition();
    recognitionRef.current = recognition;
    recognition.lang = "en-US";
    recognition.continuous = true;
    recognition.interimResults = false;
    setVoiceState("starting");
    recognition.onstart = () => {
      if (recognitionRef.current === recognition) setVoiceState("listening");
    };
    recognition.onresult = event => {
      if (recognitionRef.current !== recognition) return;
      const parts: string[] = [];
      for (let i = event.resultIndex; i < event.results.length; i++) {
        if (event.results[i].isFinal) parts.push(event.results[i][0].transcript.trim());
      }
      const text = parts.filter(Boolean).join(" ");
      if (text) setMessage(previous => (previous.trimEnd() + (previous.trim() ? " " : "") + text).slice(0, MAX_MESSAGE_LENGTH));
    };
    recognition.onerror = event => {
      if (recognitionRef.current !== recognition) return;
      setVoiceError(event.error === "not-allowed" || event.error === "service-not-allowed"
        ? "Microphone permission or speech service access was denied. You can still type your update."
        : `Dictation could not continue (${event.error}). Review your text or try again.`);
      cancelDictation();
      setVoiceState("idle");
    };
    recognition.onend = () => {
      if (recognitionRef.current !== recognition) return;
      recognitionRef.current = null;
      setVoiceState("idle");
    };
    try { recognition.start(); } catch {
      cancelDictation();
      setVoiceState("idle");
      setVoiceError("Unable to start dictation. You can still type your update.");
    }
  }

  function stopDictation() {
    const recognition = recognitionRef.current;
    if (!recognition) return;
    if (voiceState === "starting" || voiceState === "stopping") {
      cancelDictation();
      setVoiceState("idle");
      return;
    }
    setVoiceState("stopping");
    try { recognition.stop(); } catch {
      cancelDictation();
      setVoiceState("idle");
    }
  }

  // Prevent duplicate analysis requests.

  const requestActive = useRef(false);

  // Prevent updates after the component
  // has been removed from the dashboard.

  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;
      cancelDictation();
    };
  }, []);

  // ========================================
  // LOAD EXAMPLE MESSAGE
  // ========================================

  function loadExample(
    example: string
  ) {
    if (
      disabled ||
      recognitionRef.current !== null ||
      loading ||
      requestActive.current
    ) {
      return;
    }

    setMessage(example);

    setError("");
  }

  // ========================================
  // CLEAR MESSAGE
  // ========================================

  function clearMessage() {
    if (
      disabled ||
      recognitionRef.current !== null ||
      loading ||
      requestActive.current
    ) {
      return;
    }

    setMessage("");

    setError("");
  }

  // ========================================
  // ANALYZE INCOMING MESSAGE
  // ========================================

  async function analyze() {
    const trimmedMessage =
      message.trim();

    if (
      !trimmedMessage ||
      recognitionRef.current !== null ||
      disabled ||
      requestActive.current
    ) {
      return;
    }

    // Validate message length.

    if (
      trimmedMessage.length >
      MAX_MESSAGE_LENGTH
    ) {
      setError(
        "The scheduling update is too long."
      );

      return;
    }

    // Prevent duplicate requests.

    requestActive.current = true;

    setLoading(true);

    setError("");

    try {
      // Notify the parent application
      // that a new analysis has started.
      //
      // Previous recommendations must
      // no longer be available for approval.

      onAnalysisStart();

      // ====================================
      // SEND MESSAGE TO BACKEND
      // ====================================

      const result =
        await analyzeSchedulingUpdate({
          message: trimmedMessage,

          games,

          referees
        });

      // Ignore responses after unmounting.

      if (!mountedRef.current) {
        return;
      }

      // ====================================
      // VALIDATE RESPONSE
      // ====================================

      if (!result?.recommendation) {
        throw new Error(
          "The server did not return a recommendation."
        );
      }

      if (
        result.recommendation
          .requiresApproval !== true
      ) {
        throw new Error(
          "Invalid recommendation: " +
          "human approval is required."
        );
      }

      // ====================================
      // RETURN RECOMMENDATION TO APP
      // ====================================

      // The parent application determines
      // whether the recommendation is current,
      // outdated, proposed, or halted.
      //
      // This component never changes the
      // schedule or assigns referees directly.

      onRecommendation(
        result.recommendation
      );

    } catch (err) {
      if (!mountedRef.current) {
        return;
      }

      const errorMessage =
        err instanceof Error
          ? err.message
          : "Unable to analyze the message.";

      setError(errorMessage);

      onAnalysisError(errorMessage);

    } finally {
      requestActive.current = false;

      if (mountedRef.current) {
        setLoading(false);
      }
    }
  }

  // ========================================
  // COMPONENT INTERFACE
  // ========================================

  return (
    <section
      className="panel"
      aria-busy={loading}
    >

      <h2>AI MESSAGE ANALYSIS</h2>

      <p className="muted-copy">

        Type, paste, or dictate a referee call-out,
        court delay, or coach request.

      </p>

      <p className="muted-copy">

        Previous referee availability
        updates are remembered throughout
        the current session.

      </p>

      {/* ==================================
          QUICK TEST EXAMPLES
      ================================== */}

      <div
        style={{
          marginBottom: "15px"
        }}
      >

        <strong
          style={{
            display: "block",

            color: "var(--primary)",

            fontSize: "0.75rem",

            marginBottom: "8px"
          }}
        >

          QUICK TEST EXAMPLES

        </strong>

        <div
          style={{
            display: "flex",

            flexWrap: "wrap",

            gap: "8px"
          }}
        >

          {exampleMessages.map(example => (

            <button
              key={example.label}

              type="button"

              className="nav-btn"

              disabled={
                disabled || loading || voiceBusy
              }

              onClick={() =>
                loadExample(
                  example.message
                )
              }
            >

              {example.label}

            </button>

          ))}

        </div>

      </div>

      {/* ==================================
          SCHEDULING MESSAGE INPUT
      ================================== */}

      <div style={{ border: "1px solid #e2e8f0", borderRadius: "6px", padding: "12px", marginBottom: "12px" }}>
        <strong style={{ color: "var(--primary)", fontSize: "0.75rem" }}>VOICE INPUT</strong>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", marginTop: "8px" }}>
          <button type="button" className="nav-btn" onClick={startDictation}
            disabled={!Recognition || disabled || loading || voiceBusy}>Start Dictation</button>
          <button type="button" className="nav-btn" onClick={stopDictation}
            disabled={!voiceBusy}>{voiceState === "stopping" ? "Cancel remaining dictation" : "Stop Dictation"}</button>
        </div>
        <p role="status" aria-live="polite" className="muted-copy">
          {!Recognition ? "Speech recognition is unavailable in this browser. Type or paste your update instead."
            : voiceState === "listening" ? "Listening... microphone active."
            : voiceState === "starting" ? "Starting microphone..."
            : voiceState === "stopping" ? "Finishing dictation..."
            : "Microphone inactive. Review and edit the transcript before analysis."}
        </p>
        {voiceError && <p role="alert" style={{ color: "#c53030" }}>{voiceError}</p>}
        <small>Dictation may send audio to your browser provider's speech service. Use sample scheduling data only. Text is appended to the message (up to 2,000 characters). Nothing is submitted for analysis automatically.</small>
      </div>
      <textarea
        aria-label="Scheduling update"

        value={message}

        onChange={event =>
          setMessage(event.target.value)
        }

        placeholder={
          "Enter or paste an incoming scheduling " +
          "update. For example: Court 5 is running " +
          "30 minutes behind."
        }

        disabled={disabled || loading || voiceBusy}

        maxLength={MAX_MESSAGE_LENGTH}

        rows={4}

        style={{
          width: "100%",

          padding: "12px",

          border:
            "1px solid #e2e8f0",

          borderRadius: "6px",

          resize: "vertical",

          font: "inherit"
        }}
      />

      {/* ==================================
          CHARACTER COUNTER AND CLEAR BUTTON
      ================================== */}

      <div
        style={{
          display: "flex",

          justifyContent:
            "space-between",

          alignItems: "center",

          flexWrap: "wrap",

          gap: "8px",

          marginTop: "8px"
        }}
      >

        <small
          style={{
            color: "var(--text-muted)",

            fontSize: "0.75rem"
          }}
        >

          {message.length}
          {" / "}
          {MAX_MESSAGE_LENGTH}
          {" characters"}

        </small>

        <button
          type="button"

          className="text-btn"

          onClick={clearMessage}

          disabled={
            disabled ||
            loading ||
            voiceBusy ||
            !message
          }
        >

          Clear

        </button>

      </div>

      {/* ==================================
          ANALYZE UPDATE BUTTON
      ================================== */}

      <button
        type="button"

        className="btn-approve wide"

        onClick={analyze}

        disabled={
          disabled ||
          loading ||
          voiceBusy ||
          !message.trim()
        }
      >

        {loading
          ? "ANALYZING..."
          : "ANALYZE UPDATE"}

      </button>

      {/* ==================================
          ACTIVE ANALYSIS STATUS
      ================================== */}

      {loading && (

        <div
          role="status"

          style={{
            background: "#ebf8ff",

            border:
              "1px solid #bee3f8",

            borderRadius: "6px",

            padding: "12px",

            marginTop: "12px",

            color: "#2c5282"
          }}
        >

          <strong
            style={{
              fontSize: "0.8rem"
            }}
          >

            ANALYZING SCHEDULING UPDATE

          </strong>

          <p
            style={{
              fontSize: "0.8rem",

              margin: "8px 0 0"
            }}
          >

            {AI_PROVIDER} is interpreting the
            incoming message. The scheduling
            engine will check the relevant
            game, referee, court, and
            availability records.

          </p>

          <p
            style={{
              fontSize: "0.78rem",

              margin: "8px 0 0"
            }}
          >

            Previous recommendations cannot
            be approved during analysis.

          </p>

        </div>

      )}

      {/* ==================================
          ERROR MESSAGE
      ================================== */}

      {error && (

        <p
          role="alert"

          style={{
            color: "#c53030"
          }}
        >

          {error}

        </p>

      )}

      {/* ==================================
          HUMAN CONTROL DISCLOSURE
      ================================== */}

      <div
        style={{
          background: "#f8fafc",

          border:
            "1px solid #e2e8f0",

          borderRadius: "6px",

          padding: "12px",

          marginTop: "15px"
        }}
      >

        <strong
          style={{
            color: "var(--primary)",

            fontSize: "0.75rem"
          }}
        >

          HUMAN APPROVAL REQUIRED

        </strong>

        <p
          style={{
            color: "var(--text-muted)",

            fontSize: "0.78rem",

            margin: "6px 0 0",

            lineHeight: "1.5"
          }}
        >

          Analysis only. All referee
          assignments and schedule changes
          require human approval. The AI
          cannot automatically confirm
          assignments or broadcast messages.
          Coach preferences cannot override mandatory
          league requirements.

        </p>

      </div>

    </section>
  );
}
