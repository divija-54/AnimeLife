
import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import "./AnimeStudio.css";
import { putProject } from "../projectStore";
const API = import.meta.env.VITE_API_URL || "http://localhost:5000";

function AnimeStudio() {
  const location = useLocation();
  const navigate = useNavigate();

  const project = location.state || {};

  const [saveMessage, setSaveMessage] = useState("");
  const [isSaved, setIsSaved] = useState(false);
  const [projectId] = useState(() => project.id || Date.now());

  // Complete movie states
  const [isGeneratingMovie, setIsGeneratingMovie] = useState(false);
  const [movieUrl, setMovieUrl] = useState(project.movieUrl || "");
  const [movieError, setMovieError] = useState("");
  const [movieMessage, setMovieMessage] = useState("");

  const characters = project.characters || [];
  const scenes = project.scenes || [];

  const currentProject = { ...project, id: projectId, movieUrl };
  // Save project, including the final movie URL
    function storeProject(movieUrlValue = movieUrl) {
    return putProject({
      ...project,
      id: projectId,
      movieUrl: movieUrlValue,
      savedAt: new Date().toISOString(),
    });
  }

  async function saveProject() {
    try {
      await storeProject();

      setIsSaved(true);
      setSaveMessage("Project saved successfully!");
    } catch (error) {
      console.error("Error saving project:", error);
      setSaveMessage("Unable to save project. Please try again.");
    }
  }

  // Generate one complete anime movie from all scene videos
  async function generateCompleteAnime() {
    try {
      setMovieError("");
      setMovieMessage("");

      const sceneVideos = scenes
        .filter((scene) => scene.videoUrl)
        .map((scene) => scene.videoUrl);

      if (sceneVideos.length === 0) {
        setMovieError(
          "No scene videos found. Generate or upload scene videos first."
        );
        return;
      }

      if (sceneVideos.length > 20) {
        setMovieError(
          "A maximum of 20 scene videos can be combined at once."
        );
        return;
      }

      setIsGeneratingMovie(true);
      setMovieMessage(
        `Combining ${sceneVideos.length} scene videos into your anime movie. Please wait...`
      );

      const response = await fetch(
       `${API}/generate-complete-anime`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
                    body: JSON.stringify({
            sceneVideos,
            dialogues: scenes
              .filter((scene) => scene.videoUrl)
              .map((scene) => scene.dialogue),
          }),
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.error || "Unable to generate your complete anime."
        );
      }

      setMovieUrl(data.videoUrl);
      setMovieMessage(
        "Your complete anime movie has been generated successfully!"
      );

      // Save the generated movie URL with the project
      await storeProject(data.videoUrl);
      setIsSaved(true);
      setSaveMessage("Project and complete anime movie saved!");

    } catch (error) {
      console.error("Complete anime generation error:", error);
      setMovieError(
        error.message || "Something went wrong while generating your anime."
      );
      setMovieMessage("");
    } finally {
      setIsGeneratingMovie(false);
    }
  }

    function editStory() {
    navigate("/story", { state: currentProject });
  }

  function editCharacters() {
    navigate("/characters", { state: currentProject });
  }

  function editScenes() {
    navigate("/scenes", { state: currentProject });
  }

  return (
    <div className="studio-page">
      <nav className="studio-navbar">
        <div
          className="studio-logo"
          onClick={() => navigate("/")}
          style={{ cursor: "pointer" }}
        >
          ✦ AnimeLife
        </div>

        <span>Anime Studio</span>
      </nav>

      <main className="studio-container">
        <header className="studio-heading">
          <p className="studio-eyebrow">
            YOUR CREATIVE WORKSPACE
          </p>

          <h1>
            Welcome to your
            <span> Anime Studio</span>
          </h1>

          <p>
            Your story, characters, and scenes are ready
            to review in one place.
          </p>
        </header>

        {/* Project Details */}
        <section className="studio-project-card">
          <p className="studio-label">YOUR ANIME</p>

          <h2>{project.title || "Untitled Anime"}</h2>

          {project.coverImage && (
            <div className="studio-cover">
              <img
                src={project.coverImage}
                alt="Anime Cover"
              />
            </div>
          )}

          <button
            type="button"
            onClick={saveProject}
            className="studio-save-btn"
          >
            {isSaved ? "✓ Saved" : "Save"}
          </button>

          {saveMessage && (
            <p role="status">{saveMessage}</p>
          )}

          <p>
            <strong>Story type:</strong>{" "}
            {project.storyType || "Not selected"}
          </p>

          <p>
            <strong>Language:</strong>{" "}
            {project.language || "English"}
          </p>

          <div className="studio-story">
            <div className="studio-section-heading">
              <h3>Your Story</h3>

              <button
                type="button"
                className="studio-edit-btn"
                onClick={editStory}
              >
                ✏️ Edit Story
              </button>
            </div>

            <p>
              {project.story || "No story has been added yet."}
            </p>
          </div>
        </section>

        {/* Characters */}
        <section className="studio-section">
          <div className="studio-section-heading">
            <h2>Your Characters</h2>

            <button
              type="button"
              className="studio-edit-btn"
              onClick={editCharacters}
            >
              ✏️ Edit Characters
            </button>
          </div>

          {characters.length > 0 ? (
            <div className="studio-grid">
              {characters.map((character, index) => (
                <article
                  className="studio-card"
                  key={character.id ?? index}
                >
                  <div className="studio-avatar">
                    {character.name
                      ? character.name.charAt(0).toUpperCase()
                      : "?"}
                  </div>

                  <h3>
                    {character.name || "Unnamed Character"}
                  </h3>

                  <p>{character.role || "Character"}</p>

                  <p>
                    <strong>Age:</strong>{" "}
                    {character.age || "Not specified"}
                  </p>

                  <p>
                    <strong>Appearance:</strong>{" "}
                    {character.appearance || "Not specified"}
                  </p>

                  <p>
                    <strong>Personality:</strong>{" "}
                    {character.personality || "Not specified"}
                  </p>
                </article>
              ))}
            </div>
          ) : (
            <p className="studio-empty">
              No characters have been added yet.
            </p>
          )}
        </section>

        {/* Scenes */}
        <section className="studio-section">
          <div className="studio-section-heading">
            <h2>Your Scenes</h2>

            <button
              type="button"
              className="studio-edit-btn"
              onClick={editScenes}
            >
              ✏️ Edit Scenes
            </button>
          </div>

          {scenes.length > 0 ? (
            <div className="studio-grid">
              {scenes.map((scene, index) => (
                <article
                  className="studio-card"
                  key={scene.id ?? index}
                >
                  <span className="studio-scene-number">
                    SCENE {index + 1}
                  </span>

                  <h3>
                    {scene.title || "Untitled Scene"}
                  </h3>

                  {scene.image && (
                    <div className="studio-scene-image">
                      <img
                        src={scene.image}
                        alt={scene.title || `Scene ${index + 1}`}
                      />
                    </div>
                  )}

                  {/* Uploaded Scene Video */}
                  {scene.videoUrl && (
                    <div className="studio-scene-video">
                      <h4>🎬 Scene Animation</h4>

                      <video
                        src={scene.videoUrl}
                        controls
                        playsInline
                        preload="metadata"
                        className="studio-video-player"
                      >
                        Your browser does not support video playback.
                      </video>
                    </div>
                  )}

                  <p>
                    <strong>Location:</strong>{" "}
                    {scene.location || "Not specified"}
                  </p>

                  <p>
                    <strong>Mood:</strong>{" "}
                    {scene.mood || "Not specified"}
                  </p>

                  <p>
                    <strong>Time:</strong>{" "}
                    {scene.time || "Not specified"}
                  </p>

                  <p>
                    {scene.description || "No description added."}
                  </p>

                  <p>
                    <strong>Characters:</strong>{" "}
                    {(scene.characters || []).join(", ") ||
                      "None selected"}
                  </p>

                  <p>
                    <strong>Dialogue:</strong>{" "}
                    {scene.dialogue || "No dialogue added."}
                  </p>
                </article>
              ))}
            </div>
          ) : (
            <p className="studio-empty">
              No scenes have been added yet.
            </p>
          )}
        </section>

        {/* Complete Anime Movie Generation */}
        <section className="studio-movie-section">
          <h2>🎬 Create Your Complete Anime Movie</h2>

          <p>
            Combine all your scene animations into one
            continuous movie.
          </p>

          <p>
            Scene videos available:{" "}
            <strong>
              {scenes.filter((scene) => scene.videoUrl).length}
            </strong>
          </p>

          <button
            type="button"
            className="studio-generate-movie-btn"
            onClick={generateCompleteAnime}
            disabled={isGeneratingMovie}
          >
            {isGeneratingMovie
              ? "⏳ Generating Your Anime..."
              : movieUrl
              ? "🔄 Generate Movie Again"
              : "🎬 Generate Complete Anime"}
          </button>

          {movieMessage && (
            <p className="studio-movie-success" role="status">
              {movieMessage}
            </p>
          )}

          {movieError && (
            <p className="studio-movie-error" role="alert">
              {movieError}
            </p>
          )}

          {movieUrl && (
            <div className="studio-final-movie">
              <h3>Your Complete Anime Movie</h3>

              <video
                src={movieUrl}
                controls
                playsInline
                preload="metadata"
                className="studio-final-video"
              >
                Your browser does not support video playback.
              </video>

              <a
                href={movieUrl}
                download="AnimeLife-Complete-Anime.mp4"
                className="studio-download-btn"
              >
                ⬇️ Download Complete Anime
              </a>
            </div>
          )}
        </section>

        {/* Next Step */}
        <section className="studio-next-step">
          <h2>Your anime project is taking shape!</h2>

          <p>
            Review your story, characters, and scenes.
            When you're ready, watch your anime.
          </p>

                    <div className="studio-actions">
            <button
              type="button"
              className="studio-back"
              onClick={editScenes}
            >
              ← Back to Scenes
            </button>

                      </div>
        </section>
      </main>
    </div>
  );
}

export default AnimeStudio;
