import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import "./AnimeViewer.css";

function AnimeViewer() {
  const location = useLocation();
  const navigate = useNavigate();

  const project = location.state || {};
  const scenes = project.scenes || [];

  const [showOpening, setShowOpening] = useState(true);
  const [currentScene, setCurrentScene] = useState(0);
  const [currentDialogue, setCurrentDialogue] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isFinished, setIsFinished] = useState(false);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const videoRef = useRef(null);

  /*
    Lock page scrolling ONLY while Anime Viewer is open.

    This is important because AnimeViewer.css should
    NOT globally disable scrolling for the entire app.
  */
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;

    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  const scene = scenes[currentScene];
  // Control uploaded scene video playback
useEffect(() => {
  const video = videoRef.current;

  if (
    !video ||
    !scene?.videoUrl ||
    showOpening ||
    isFinished
  ) {
    return;
  }

  if (isPlaying) {
    video.play().catch((error) => {
      console.warn("Video playback requires user interaction:", error);
      setIsPlaying(false);
    });
  } else {
    video.pause();
  }
}, [
  scene?.videoUrl,
  currentScene,
  isPlaying,
  showOpening,
  isFinished,
]);

  /*
    Convert dialogue text into separate conversation lines.

    Example:

    Haruto: Look at that star.
    Miyu: It is beautiful.

    becomes:

    [
      {
        speaker: "Haruto",
        text: "Look at that star."
      },
      {
        speaker: "Miyu",
        text: "It is beautiful."
      }
    ]
  */
  const dialogueLines = useMemo(() => {
    if (!scene?.dialogue) {
      return [];
    }

    return scene.dialogue
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const separatorIndex = line.indexOf(":");

        if (separatorIndex === -1) {
          return {
            speaker: "",
            text: line,
          };
        }

        return {
          speaker: line.slice(0, separatorIndex).trim(),
          text: line.slice(separatorIndex + 1).trim(),
        };
      });
  }, [scene]);
  // Calculate dialogue weights based on sentence length.
const dialogueWeights = useMemo(() => {
  return dialogueLines.map((line) => {
    const wordCount = line.text
      .trim()
      .split(/\s+/)
      .filter(Boolean).length;

    // Longer sentences receive more screen time.
    return Math.max(wordCount, 3);
  });
}, [dialogueLines]);

const totalDialogueWeight = useMemo(() => {
  return dialogueWeights.reduce(
    (total, weight) => total + weight,
    0
  );
}, [dialogueWeights]);

  /// Synchronize dialogue according to sentence length
// and the current video playback position.
function handleVideoTimeUpdate() {
  const video = videoRef.current;

  if (
    !video ||
    !Number.isFinite(video.duration) ||
    video.duration <= 0 ||
    dialogueLines.length === 0 ||
    totalDialogueWeight <= 0
  ) {
    return;
  }

  const progress = Math.min(
    video.currentTime / video.duration,
    1
  );

  const currentWeight =
    progress * totalDialogueWeight;

  let accumulatedWeight = 0;
  let dialogueIndex = dialogueLines.length - 1;

  for (let i = 0; i < dialogueWeights.length; i++) {
    accumulatedWeight += dialogueWeights[i];

    if (currentWeight < accumulatedWeight) {
      dialogueIndex = i;
      break;
    }
  }

  setCurrentDialogue((previous) =>
    previous === dialogueIndex
      ? previous
      : dialogueIndex
  );
}

  /*
    Opening sequence
  */
  useEffect(() => {
    if (!showOpening) {
      return;
    }

    const timer = setTimeout(() => {
      setShowOpening(false);
      setIsPlaying(true);
    }, 3500);

    return () => clearTimeout(timer);
  }, [showOpening]);

  /*
    Reset dialogue whenever the scene changes
  */
  useEffect(() => {
    setCurrentDialogue(0);
  }, [currentScene]);

  /*
    Automatically play dialogue one line at a time.
  */
/*
  Automatically play dialogue.
  Video scenes use video duration.
  Image-only scenes use the existing 3.5-second timing.
*/
useEffect(() => {
  if (
    !isPlaying ||
    showOpening ||
    isFinished ||
    !scene
  ) {
    return;
  }

  // Video scenes are controlled by video time.
  // Do not use the 3.5-second dialogue timer here.
  if (scene.videoUrl) {
    return;
  }

  // Image-only scenes with dialogue.
  if (dialogueLines.length > 0) {
    const timer = setTimeout(() => {
      if (currentDialogue < dialogueLines.length - 1) {
        setCurrentDialogue((previous) => previous + 1);
      } else {
        goToNextScene();
      }
    }, 3500);

    return () => clearTimeout(timer);
  }

  // Image-only scenes without dialogue.
  const timer = setTimeout(() => {
    goToNextScene();
  }, 7000);

  return () => clearTimeout(timer);
}, [
  isPlaying,
  showOpening,
  isFinished,
  scene,
  currentDialogue,
  dialogueLines.length,
]);

/*
  Change scene with a small cinematic fade.
*/
function changeScene(nextScene) {
    if (
      nextScene < 0 ||
      nextScene >= scenes.length ||
      isTransitioning
    ) {
      return;
    }

    setIsTransitioning(true);
    setIsPlaying(false);

    setTimeout(() => {
      setCurrentScene(nextScene);
      setCurrentDialogue(0);
      setIsTransitioning(false);
      setIsPlaying(true);
    }, 450);
  }

  /*
    Go to next scene.
  */
  function goToNextScene() {
    if (currentScene < scenes.length - 1) {
      changeScene(currentScene + 1);
    } else {
      setIsPlaying(false);
      setIsFinished(true);
    }
  }

  /*
    Go to previous scene.
  */
  function goToPreviousScene() {
    if (currentScene > 0) {
      changeScene(currentScene - 1);
    }
  }

  /*
    Play / Pause.
  */
  function togglePlay() {
    setIsPlaying((previous) => !previous);
  }

  /*
    Restart the anime.
  */
  function watchAgain() {
    setCurrentScene(0);
    setCurrentDialogue(0);
    setIsFinished(false);
    setShowOpening(true);
    setIsPlaying(false);
  }

  /*
    No scenes
  */
  if (!scenes.length) {
    return (
      <div className="cinematic-page">
        <div className="cinematic-empty">
          <div className="cinematic-logo">
            ✦ AnimeLife
          </div>

          <h1>No scenes available</h1>

          <p>
            Create at least one scene before watching
            your anime.
          </p>

          <button onClick={() => navigate("/")}>
            🏠 Back to Home
          </button>
        </div>
      </div>
    );
  }

  /*
    Opening sequence
  */
  if (showOpening) {
    return (
      <div className="anime-opening">
        <div className="opening-glow" />

        <div className="opening-content">
          <div className="opening-logo">
            ✦ AnimeLife
          </div>

          <p>AN ORIGINAL STORY</p>

          <h1>
            {project.title || "Untitled Anime"}
          </h1>

          <div className="opening-line" />

          <span>A story begins...</span>
        </div>
      </div>
    );
  }

  /*
    Ending sequence
  */
  if (isFinished) {
    return (
      <div className="anime-ending">
        <div className="ending-content">
          <div className="ending-symbol">
            ✦
          </div>

          <p>THE END</p>

          <h1>
            {project.title || "Untitled Anime"}
          </h1>

          <span>
            Your story has come to life.
          </span>

          <div className="ending-actions">
            <button onClick={watchAgain}>
              ↻ Watch Again
            </button>

            <button onClick={() => navigate("/")}>
              🏠 Home
            </button>
          </div>
        </div>
      </div>
    );
  }

  const activeDialogue =
    dialogueLines[currentDialogue];

  return (
    <div className="cinematic-page">
      <div
        className={`cinematic-scene ${
          isTransitioning ? "scene-fade" : ""
        }`}
      >
        {/* Scene Background: Uploaded Video or Image */}

{scene.videoUrl ? (
 <video
  key={scene.videoUrl}
  ref={videoRef}
  className="scene-video-background"
  src={scene.videoUrl}
  controls
  playsInline
  preload="auto"
  onTimeUpdate={handleVideoTimeUpdate}
  onPlay={() => setIsPlaying(true)}
  onPause={() => setIsPlaying(false)}
  onEnded={goToNextScene}
>
  Your browser does not support video playback.
          </video>
          
          
) : scene.image ? (
  <>
    <img
      className="scene-background-blur"
      src={scene.image}
      alt=""
    />

    <img
      className="scene-background"
      src={scene.image}
      alt=""
    />
  </>
) : (
  <div className="scene-no-image">
    <div>
      <span>✦</span>
      <p>AnimeLife</p>
    </div>
  </div>
)}
        {/* Dark cinematic overlay */}
        <div className="scene-dark-overlay" />

        {/* Vignette */}
        <div className="scene-vignette" />

        {/* Top information */}
        <div className="cinematic-top">
          <div className="cinematic-brand">
            ✦ AnimeLife
          </div>

          <div className="scene-counter">
            {String(currentScene + 1).padStart(2, "0")}
            {" / "}
            {String(scenes.length).padStart(2, "0")}
          </div>
        </div>

        {/* Scene title */}
        <div className="scene-title">
          <span>
            SCENE {currentScene + 1}
          </span>

          <h1>
            {scene.title ||
              `Scene ${currentScene + 1}`}
          </h1>
        </div>

        {/* Dialogue */}
        {activeDialogue ? (
          <div
  key={`${currentScene}-${currentDialogue}`}
  aria-live="polite"
  aria-atomic="true"
  className={`anime-speech-bubble ${
    currentDialogue % 2 === 0
      ? "bubble-left"
      : "bubble-right"
  }`}
>
            {activeDialogue.speaker && (
              <div className="speech-speaker">
                {activeDialogue.speaker}
              </div>
            )}

            <div className="speech-text">
              {activeDialogue.text}
            </div>

            {dialogueLines.length > 1 && (
              <div className="speech-progress">
                {currentDialogue + 1} /{" "}
                {dialogueLines.length}
              </div>
            )}
          </div>
        ) : scene.description ? (
          <div className="anime-narration">
            <p>{scene.description}</p>
          </div>
        ) : null}

        {/* Player controls */}
        <div className="cinematic-controls">
          <button
            type="button"
            className="control-button"
            onClick={goToPreviousScene}
            disabled={currentScene === 0}
            aria-label="Previous scene"
          >
            ◀
          </button>

          <button
            type="button"
            className="play-button"
            onClick={togglePlay}
            aria-label={isPlaying ? "Pause" : "Play"}
          >
            {isPlaying ? "Ⅱ" : "▶"}
          </button>

          <button
            type="button"
            className="control-button"
            onClick={goToNextScene}
            aria-label="Next scene"
          >
            ▶
          </button>
        </div>

        {/* Progress */}
        <div className="cinematic-progress">
          <div
            className="progress-fill"
            style={{
              width: `${
                ((currentScene + 1) /
                  scenes.length) *
                100
              }%`,
            }}
          />
        </div>
      </div>
    </div>
  );
}

export default AnimeViewer;